import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeAreaValue } from '../src/db/provider-repository.ts';
import { SEED_PROVIDERS } from '../src/seed-data.ts';

function sqlString(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }
  return `'${value.replace(/'/g, "''")}'`;
}

export function buildSeedSql(): string {
  const lines: string[] = [
    '-- Auto-generated seed data for Cloudflare D1 from src/seed-data.ts',
    '',
  ];

  for (const p of SEED_PROVIDERS) {
    const updatedAt = p.updatedAt ?? '2026-12-01T00:00:00.000Z';
    lines.push(
      `INSERT OR REPLACE INTO providers (id, name, status, phone, email, website, contact_preference, emergency_available, hours_json, priority, notes, updated_at) VALUES (${sqlString(p.id)}, ${sqlString(p.name)}, ${sqlString(p.status)}, ${sqlString(p.phone)}, ${sqlString(p.email)}, ${sqlString(p.website)}, ${sqlString(p.contactPreference ?? 'phone')}, ${p.emergencyAvailable ? 1 : 0}, ${sqlString(JSON.stringify(p.hours ?? {}))}, ${p.priority ?? 0}, ${sqlString(p.notes ?? '')}, ${sqlString(updatedAt)});`,
    );
    lines.push(`DELETE FROM provider_services WHERE provider_id = ${sqlString(p.id)};`);
    for (const s of p.services) {
      lines.push(
        `INSERT INTO provider_services (provider_id, category, tags) VALUES (${sqlString(p.id)}, ${sqlString(s.category)}, ${sqlString(s.tags)});`,
      );
    }
    lines.push(`DELETE FROM provider_areas WHERE provider_id = ${sqlString(p.id)};`);
    for (const a of p.areas) {
      lines.push(
        `INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES (${sqlString(p.id)}, ${sqlString(a.areaType)}, ${sqlString(normalizeAreaValue(a.areaValue))});`,
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

const currentDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(currentDir, '../migrations/seed.sql');
writeFileSync(outputPath, buildSeedSql(), 'utf8');
console.log(`Wrote ${SEED_PROVIDERS.length} providers to ${outputPath}`);
