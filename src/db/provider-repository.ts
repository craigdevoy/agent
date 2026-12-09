import type {
  AreaType,
  ContactPreference,
  ExtractedRequest,
  MatchLogEntry,
  ProviderAreaInput,
  ProviderRecord,
  ProviderRepository,
  ProviderSearchCriteria,
  ProviderServiceInput,
  ProviderStatus,
  ProviderUpsertInput,
  RankedProvider,
  ServiceCategory,
  SessionState,
  SqlExecutor,
  UnmatchedDemandRow,
} from '../types.ts';

const AREA_TYPE_TIER: Record<AreaType, number> = {
  postcode: 4,
  suburb: 3,
  city: 2,
  region: 1,
};

const FTS_STOPWORDS = new Set([
  'and',
  'or',
  'not',
  'near',
  'the',
  'for',
  'with',
  'need',
  'help',
  'please',
  'have',
  'from',
  'this',
  'that',
  'into',
  'your',
  'our',
  'can',
  'you',
  'find',
  'someone',
  'asap',
  'today',
  'now',
  'urgent',
  'emergency',
  'broken',
  'issue',
  'problem',
  'fix',
  'repair',
]);

export function normalizeAreaValue(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildAreaCandidates(
  location: string | null,
  extraRegions: string[] = [],
): string[] {
  const candidates = new Set<string>();

  if (location) {
    const full = normalizeAreaValue(location);
    if (full) {
      candidates.add(full);
    }

    // Extract comma-separated segments like "Bondi Beach, Sydney, 2026"
    for (const part of location.split(',')) {
      const normalizedPart = normalizeAreaValue(part);
      if (normalizedPart) {
        candidates.add(normalizedPart);
      }
    }

    // Extract 4-5 digit postcodes and the remainder without the postcode
    const postcodeMatches = full.match(/\b\d{4,5}\b/g) ?? [];
    for (const code of postcodeMatches) {
      candidates.add(code);
    }
    const withoutPostcode = full.replace(/\b\d{4,5}\b/g, '').replace(/\s+/g, ' ').trim();
    if (withoutPostcode) {
      candidates.add(withoutPostcode);
    }
  }

  for (const region of extraRegions) {
    const normalized = normalizeAreaValue(region);
    if (normalized) {
      candidates.add(normalized);
    }
  }

  return Array.from(candidates).slice(0, 10);
}

export function buildFts5Query(keywords: string[]): string | null {
  const tokens = new Set<string>();

  for (const phrase of keywords) {
    const rawTokens = phrase.toLowerCase().match(/[a-z0-9]+/g) ?? [];
    for (const token of rawTokens) {
      if (token.length >= 2 && !FTS_STOPWORDS.has(token)) {
        tokens.add(token);
      }
    }
  }

  if (tokens.size === 0) {
    return null;
  }

  return Array.from(tokens)
    .slice(0, 12)
    .map((token) => `"${token}"`)
    .join(' OR ');
}

interface RawSearchRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  contact_preference: ContactPreference;
  emergency_available: number;
  hours_json: string;
  priority: number;
  best_area_tier: number;
  matched_area_type: AreaType | null;
  matched_area_value: string | null;
  matched_categories: string | null;
  exact_category_match: number;
  best_fts_rank: number | null;
}

interface RawProviderRow {
  id: string;
  name: string;
  status: ProviderStatus;
  phone: string | null;
  email: string | null;
  website: string | null;
  contact_preference: ContactPreference;
  emergency_available: number;
  hours_json: string;
  priority: number;
  notes: string;
  updated_at: string;
}

interface RawSessionRow {
  id: string;
  state_json: string;
  turn_count: number;
  updated_at: string;
  expires_at: string;
}

interface RawUnmatchedRow {
  service_category: string | null;
  location: string | null;
  request_count: number;
  last_seen_at: string;
}

function parseHoursJson(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // Fallback to empty schedule when stored JSON is malformed
  }
  return {};
}

export function createProviderRepository(db: SqlExecutor): ProviderRepository {
  return {
    async searchProviders(criteria: ProviderSearchCriteria): Promise<RankedProvider[]> {
      const limit = Math.max(1, Math.min(criteria.limit ?? 3, 10));
      const areaCandidates = buildAreaCandidates(
        criteria.location,
        criteria.expandRegionCandidates,
      );

      if (areaCandidates.length === 0) {
        return [];
      }

      const ftsQuery = buildFts5Query(criteria.jobKeywords);
      const useStrictCategory = Boolean(criteria.serviceCategory) && !criteria.relaxCategory;

      if (!useStrictCategory && !ftsQuery) {
        return [];
      }

      const areaPlaceholders = areaCandidates.map(() => '?').join(', ');
      const params: unknown[] = [];

      const ftsCte = ftsQuery
        ? `
          fts_hits AS MATERIALIZED (
            SELECT
              rowid AS service_rowid,
              provider_id,
              bm25(provider_services_fts) AS rank
            FROM provider_services_fts
            WHERE provider_services_fts MATCH ?
          ),`
        : `
          fts_hits AS (
            SELECT
              NULL AS service_rowid,
              NULL AS provider_id,
              NULL AS rank
            WHERE 1 = 0
          ),`;

      if (ftsQuery) {
        params.push(ftsQuery);
      }

      const categoryCondition = useStrictCategory
        ? `ps.category = ?`
        : `fh.service_rowid IS NOT NULL`;

      const exactCategoryExpr = criteria.serviceCategory
        ? `MAX(CASE WHEN ps.category = ? THEN 1 ELSE 0 END)`
        : `0`;

      const areaCteParams = [...areaCandidates];

      const emergencyClause =
        criteria.urgency === 'emergency' && !criteria.relaxUrgency
          ? `AND p.emergency_available = 1`
          : '';

      const sql = `
        WITH
        ${ftsCte}
        matched_areas AS (
          SELECT
            provider_id,
            area_type,
            area_value,
            CASE area_type
              WHEN 'postcode' THEN ${AREA_TYPE_TIER.postcode}
              WHEN 'suburb' THEN ${AREA_TYPE_TIER.suburb}
              WHEN 'city' THEN ${AREA_TYPE_TIER.city}
              WHEN 'region' THEN ${AREA_TYPE_TIER.region}
              ELSE 0
            END AS area_tier
          FROM provider_areas
          WHERE area_value IN (${areaPlaceholders})
        ),
        best_area_per_provider AS (
          SELECT
            provider_id,
            MAX(area_tier) AS best_area_tier
          FROM matched_areas
          GROUP BY provider_id
        ),
        resolved_area AS (
          SELECT
            ma.provider_id,
            ba.best_area_tier,
            MIN(ma.area_type) AS matched_area_type,
            MIN(ma.area_value) AS matched_area_value
          FROM matched_areas ma
          JOIN best_area_per_provider ba
            ON ba.provider_id = ma.provider_id
           AND ba.best_area_tier = ma.area_tier
          GROUP BY ma.provider_id, ba.best_area_tier
        )
        SELECT
          p.id,
          p.name,
          p.phone,
          p.email,
          p.website,
          p.contact_preference,
          p.emergency_available,
          p.hours_json,
          p.priority,
          ra.best_area_tier,
          ra.matched_area_type,
          ra.matched_area_value,
          GROUP_CONCAT(DISTINCT ps.category) AS matched_categories,
          ${exactCategoryExpr} AS exact_category_match,
          MIN(fh.rank) AS best_fts_rank
        FROM providers p
        JOIN resolved_area ra ON ra.provider_id = p.id
        JOIN provider_services ps ON ps.provider_id = p.id
        LEFT JOIN fts_hits fh ON fh.service_rowid = ps.id
        WHERE p.status = 'active'
          AND ${categoryCondition}
          ${emergencyClause}
        GROUP BY p.id
      `;

      params.push(...areaCteParams);
      if (criteria.serviceCategory) {
        params.push(criteria.serviceCategory);
      }
      if (useStrictCategory && criteria.serviceCategory) {
        params.push(criteria.serviceCategory);
      }

      const rows = await db.all<RawSearchRow>(sql, params);

      const ranked: RankedProvider[] = rows.map((row) => {
        const emergencyAvailable = row.emergency_available === 1;
        const areaScore = Number(row.best_area_tier) * 100;
        const categoryScore = row.exact_category_match === 1 ? 50 : 0;
        const emergencyScore =
          criteria.urgency === 'emergency' && emergencyAvailable ? 40 : 0;
        // SQLite bm25 returns negative numbers where more negative means better match
        const ftsScore =
          row.best_fts_rank !== null && Number.isFinite(Number(row.best_fts_rank))
            ? Math.min(30, Math.max(1, Math.abs(Number(row.best_fts_rank)) * 5))
            : 0;
        const priorityScore = Math.min(100, Math.max(0, Number(row.priority))) * 0.25;

        const matchScore = Number(
          (areaScore + categoryScore + emergencyScore + ftsScore + priorityScore).toFixed(2),
        );

        const matchedCategories = (row.matched_categories ?? '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean) as ServiceCategory[];

        return {
          id: row.id,
          name: row.name,
          phone: row.phone,
          email: row.email,
          website: row.website,
          contactPreference: row.contact_preference,
          emergencyAvailable,
          hours: parseHoursJson(row.hours_json),
          matchedAreaType: row.matched_area_type,
          matchedAreaValue: row.matched_area_value,
          matchedCategories,
          priority: Number(row.priority),
          matchScore,
        };
      });

      ranked.sort((a, b) => {
        if (b.matchScore !== a.matchScore) {
          return b.matchScore - a.matchScore;
        }
        if (b.priority !== a.priority) {
          return b.priority - a.priority;
        }
        return a.name.localeCompare(b.name);
      });

      return ranked.slice(0, limit);
    },

    async upsertProvider(provider: ProviderUpsertInput): Promise<void> {
      const updatedAt = provider.updatedAt ?? new Date().toISOString();
      await db.run(
        `
        INSERT INTO providers (
          id, name, status, phone, email, website,
          contact_preference, emergency_available, hours_json,
          priority, notes, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          status = excluded.status,
          phone = excluded.phone,
          email = excluded.email,
          website = excluded.website,
          contact_preference = excluded.contact_preference,
          emergency_available = excluded.emergency_available,
          hours_json = excluded.hours_json,
          priority = excluded.priority,
          notes = excluded.notes,
          updated_at = excluded.updated_at
        `,
        [
          provider.id,
          provider.name,
          provider.status,
          provider.phone ?? null,
          provider.email ?? null,
          provider.website ?? null,
          provider.contactPreference ?? 'phone',
          provider.emergencyAvailable ? 1 : 0,
          JSON.stringify(provider.hours ?? {}),
          provider.priority ?? 0,
          provider.notes ?? '',
          updatedAt,
        ],
      );

      await db.run(`DELETE FROM provider_services WHERE provider_id = ?`, [provider.id]);
      for (const service of provider.services) {
        await db.run(
          `INSERT INTO provider_services (provider_id, category, tags) VALUES (?, ?, ?)`,
          [provider.id, service.category, service.tags.trim()],
        );
      }

      await db.run(`DELETE FROM provider_areas WHERE provider_id = ?`, [provider.id]);
      for (const area of provider.areas) {
        const normalized = normalizeAreaValue(area.areaValue);
        if (!normalized) {
          continue;
        }
        await db.run(
          `INSERT INTO provider_areas (provider_id, area_type, area_value) VALUES (?, ?, ?)`,
          [provider.id, area.areaType, normalized],
        );
      }
    },

    async getProviderById(id: string): Promise<ProviderRecord | null> {
      const row = await db.first<RawProviderRow>(
        `SELECT * FROM providers WHERE id = ?`,
        [id],
      );
      if (!row) {
        return null;
      }

      const services = await db.all<{ category: ServiceCategory; tags: string }>(
        `SELECT category, tags FROM provider_services WHERE provider_id = ?`,
        [id],
      );
      const areas = await db.all<{ area_type: AreaType; area_value: string }>(
        `SELECT area_type, area_value FROM provider_areas WHERE provider_id = ?`,
        [id],
      );

      return {
        id: row.id,
        name: row.name,
        status: row.status,
        phone: row.phone,
        email: row.email,
        website: row.website,
        contactPreference: row.contact_preference,
        emergencyAvailable: row.emergency_available === 1,
        hours: parseHoursJson(row.hours_json),
        priority: Number(row.priority),
        notes: row.notes,
        updatedAt: row.updated_at,
        services: services.map<ProviderServiceInput>((s) => ({
          category: s.category,
          tags: s.tags,
        })),
        areas: areas.map<ProviderAreaInput>((a) => ({
          areaType: a.area_type,
          areaValue: a.area_value,
        })),
      };
    },

    async getSession(sessionId: string, nowIso: string): Promise<SessionState | null> {
      const row = await db.first<RawSessionRow>(
        `SELECT id, state_json, turn_count, updated_at, expires_at
         FROM sessions
         WHERE id = ? AND expires_at > ?`,
        [sessionId, nowIso],
      );
      if (!row) {
        return null;
      }

      try {
        return {
          id: row.id,
          state: JSON.parse(row.state_json) as ExtractedRequest,
          turnCount: Number(row.turn_count),
          updatedAt: row.updated_at,
          expiresAt: row.expires_at,
        };
      } catch {
        return null;
      }
    },

    async saveSession(session: SessionState): Promise<void> {
      await db.run(
        `
        INSERT INTO sessions (id, state_json, turn_count, updated_at, expires_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          state_json = excluded.state_json,
          turn_count = excluded.turn_count,
          updated_at = excluded.updated_at,
          expires_at = excluded.expires_at
        `,
        [
          session.id,
          JSON.stringify(session.state),
          session.turnCount,
          session.updatedAt,
          session.expiresAt,
        ],
      );
    },

    async deleteExpiredSessions(nowIso: string): Promise<number> {
      const result = await db.run(`DELETE FROM sessions WHERE expires_at <= ?`, [nowIso]);
      return result.changes;
    },

    async logMatch(entry: MatchLogEntry): Promise<void> {
      await db.run(
        `
        INSERT INTO match_logs (
          id, session_id, raw_message, extracted_json,
          matched_provider_ids_json, outcome, latency_ms, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          entry.id,
          entry.sessionId,
          entry.rawMessage,
          JSON.stringify(entry.extracted),
          JSON.stringify(entry.matchedProviderIds),
          entry.outcome,
          Math.max(0, Math.round(entry.latencyMs)),
          entry.createdAt,
        ],
      );
    },

    async getUnmatchedDemandSummary(limit = 20): Promise<UnmatchedDemandRow[]> {
      const rows = await db.all<RawUnmatchedRow>(
        `
        SELECT
          json_extract(extracted_json, '$.serviceCategory') AS service_category,
          json_extract(extracted_json, '$.location') AS location,
          COUNT(*) AS request_count,
          MAX(created_at) AS last_seen_at
        FROM match_logs
        WHERE outcome = 'no_match'
        GROUP BY service_category, location
        ORDER BY request_count DESC, last_seen_at DESC
        LIMIT ?
        `,
        [Math.max(1, Math.min(limit, 100))],
      );

      return rows.map((row) => ({
        serviceCategory: row.service_category,
        location: row.location,
        requestCount: Number(row.request_count),
        lastSeenAt: row.last_seen_at,
      }));
    },
  };
}
