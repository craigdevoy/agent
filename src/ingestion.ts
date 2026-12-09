import {
  SERVICE_CATEGORIES,
  type AreaType,
  type ContactPreference,
  type ProviderAreaInput,
  type ProviderRepository,
  type ProviderServiceInput,
  type ProviderStatus,
  type ProviderUpsertInput,
  type ServiceCategory,
  type UnmatchedDemandRow,
} from './types.ts';

const VALID_CATEGORIES = new Set<string>(SERVICE_CATEGORIES);
const VALID_STATUSES = new Set<string>(['active', 'paused']);
const VALID_PREFERENCES = new Set<string>(['phone', 'sms', 'email']);
const VALID_AREA_TYPES = new Set<string>(['postcode', 'suburb', 'city', 'region']);

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

/**
 * Expected CSV header columns:
 * id,name,status,phone,email,website,contact_preference,emergency_available,priority,services,areas,notes
 *
 * Where:
 * - services uses semicolon-separated "category:tags" entries (e.g. "plumbing:burst pipe blocked drain;hvac:heating")
 * - areas uses semicolon-separated "areaType:areaValue" entries (e.g. "postcode:2026;suburb:bondi;city:sydney")
 */
export function parseProvidersCsv(csvText: string): ProviderUpsertInput[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const indexOf = (col: string): number => headers.indexOf(col);

  const providers: ProviderUpsertInput[] = [];

  for (let rowIndex = 1; rowIndex < lines.length; rowIndex += 1) {
    const cols = parseCsvLine(lines[rowIndex]);
    const get = (col: string): string => {
      const idx = indexOf(col);
      return idx >= 0 ? (cols[idx] ?? '').trim() : '';
    };

    const id = get('id');
    const name = get('name');
    if (!id || !name) {
      throw new Error(`Row ${rowIndex + 1}: missing required id or name.`);
    }

    const rawStatus = get('status') || 'active';
    if (!VALID_STATUSES.has(rawStatus)) {
      throw new Error(`Row ${rowIndex + 1}: invalid status "${rawStatus}".`);
    }

    const rawPref = get('contact_preference') || 'phone';
    if (!VALID_PREFERENCES.has(rawPref)) {
      throw new Error(`Row ${rowIndex + 1}: invalid contact_preference "${rawPref}".`);
    }

    const rawServices = get('services');
    const services: ProviderServiceInput[] = [];
    for (const part of rawServices.split(';').map((s) => s.trim()).filter(Boolean)) {
      const [rawCategory, ...tagParts] = part.split(':');
      const category = (rawCategory ?? '').trim().toLowerCase();
      if (!VALID_CATEGORIES.has(category)) {
        throw new Error(`Row ${rowIndex + 1}: unknown service category "${category}".`);
      }
      services.push({
        category: category as ServiceCategory,
        tags: tagParts.join(':').trim(),
      });
    }

    const rawAreas = get('areas');
    const areas: ProviderAreaInput[] = [];
    for (const part of rawAreas.split(';').map((s) => s.trim()).filter(Boolean)) {
      const [rawType, ...valueParts] = part.split(':');
      const areaType = (rawType ?? '').trim().toLowerCase();
      const areaValue = valueParts.join(':').trim();
      if (!VALID_AREA_TYPES.has(areaType) || !areaValue) {
        throw new Error(`Row ${rowIndex + 1}: invalid area entry "${part}".`);
      }
      areas.push({
        areaType: areaType as AreaType,
        areaValue,
      });
    }

    const emergencyRaw = get('emergency_available').toLowerCase();
    const emergencyAvailable =
      emergencyRaw === '1' || emergencyRaw === 'true' || emergencyRaw === 'yes';

    const priorityRaw = Number.parseInt(get('priority') || '0', 10);

    providers.push({
      id,
      name,
      status: rawStatus as ProviderStatus,
      phone: get('phone') || null,
      email: get('email') || null,
      website: get('website') || null,
      contactPreference: rawPref as ContactPreference,
      emergencyAvailable,
      priority: Number.isFinite(priorityRaw) ? priorityRaw : 0,
      notes: get('notes'),
      services,
      areas,
    });
  }

  return providers;
}

export async function importProvidersFromCsv(
  repo: ProviderRepository,
  csvText: string,
): Promise<{ importedCount: number; providerIds: string[] }> {
  const providers = parseProvidersCsv(csvText);
  for (const provider of providers) {
    await repo.upsertProvider(provider);
  }
  return {
    importedCount: providers.length,
    providerIds: providers.map((p) => p.id),
  };
}

export function formatUnmatchedDemandReport(rows: UnmatchedDemandRow[]): string {
  if (rows.length === 0) {
    return 'No unmatched demand recorded.';
  }

  return rows
    .map(
      (row) =>
        `- ${row.serviceCategory ?? 'unknown service'} in ${row.location ?? 'unknown area'}: ${row.requestCount} request(s), last seen ${row.lastSeenAt}`,
    )
    .join('\n');
}
