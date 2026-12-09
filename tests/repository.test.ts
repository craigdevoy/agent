import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildAreaCandidates,
  buildFts5Query,
  createProviderRepository,
  normalizeAreaValue,
} from '../src/db/provider-repository.ts';
import { createLocalSqliteDatabase } from '../src/db/sqlite-executor.ts';
import { importProvidersFromCsv } from '../src/ingestion.ts';
import { seedProviders } from '../src/seed-data.ts';

async function setupSeededRepo() {
  const { db, executor } = createLocalSqliteDatabase();
  const repo = createProviderRepository(executor);
  await seedProviders(repo);
  return { db, repo };
}

describe('ProviderRepository (D1 / SQLite + FTS5)', () => {
  it('normalizes areas and extracts postcodes from combined location strings', () => {
    assert.equal(normalizeAreaValue('  Bondi Beach,  NSW! '), 'bondi beach nsw');
    const candidates = buildAreaCandidates('Bondi Beach, 2026');
    assert.ok(candidates.includes('2026'));
    assert.ok(candidates.includes('bondi beach'));
  });

  it('sanitizes FTS5 queries against syntax errors and operator injection', () => {
    const query = buildFts5Query(['leaking "pipe" OR DROP TABLE; *not*']);
    assert.ok(query);
    assert.ok(query.includes('"leaking"'));
    assert.ok(query.includes('"pipe"'));
    assert.ok(!query.includes('"or"'));
    assert.ok(!query.includes('"not"'));
  });

  it('ranks postcode matches above suburb/region matches and excludes paused providers', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      const results = await repo.searchProviders({
        serviceCategory: 'plumbing',
        jobKeywords: ['burst', 'pipe'],
        location: 'Bondi 2026',
        urgency: 'standard',
        limit: 5,
      });

      assert.ok(results.length >= 2);
      // Paused provider prov-plumb-bondi-paused has priority 100 and postcode 2026, must never appear
      assert.equal(
        results.some((p) => p.id === 'prov-plumb-bondi-paused'),
        false,
      );
      // Bondi Rapid Plumbing matches postcode 2026 (tier 4) so ranks above suburb-only provider
      assert.equal(results[0].id, 'prov-plumb-bondi-247');
      assert.equal(results[0].matchedAreaType, 'postcode');
    } finally {
      db.close();
    }
  });

  it('enforces emergency_available=1 when urgency is emergency', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      const results = await repo.searchProviders({
        serviceCategory: 'plumbing',
        jobKeywords: ['blocked', 'drain'],
        location: 'bondi',
        urgency: 'emergency',
        limit: 5,
      });

      assert.equal(results.length, 1);
      assert.equal(results[0].id, 'prov-plumb-bondi-247');
      assert.equal(results[0].emergencyAvailable, true);
    } finally {
      db.close();
    }
  });

  it('matches stemmed job keywords via FTS5 even when serviceCategory is null', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      const results = await repo.searchProviders({
        serviceCategory: null,
        jobKeywords: ['leaking', 'faucet', 'drains'],
        location: 'newtown',
        urgency: 'standard',
      });

      assert.ok(results.length >= 1);
      assert.equal(results[0].id, 'prov-plumb-innerwest');
    } finally {
      db.close();
    }
  });

  it('resists SQL injection strings passed through location and keywords', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      const results = await repo.searchProviders({
        serviceCategory: 'plumbing',
        jobKeywords: ["'; DROP TABLE providers; --"],
        location: "bondi' OR '1'='1",
        urgency: 'standard',
      });

      assert.equal(results.length, 0);
      // Verify table is intact
      const stillThere = await repo.getProviderById('prov-plumb-bondi-247');
      assert.ok(stillThere);
    } finally {
      db.close();
    }
  });

  it('persists and expires sessions using expires_at', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      await repo.saveSession({
        id: 'sess-1',
        state: {
          serviceCategory: 'hvac',
          jobKeywords: ['aircon'],
          location: null,
          urgency: 'standard',
          missingFields: ['location'],
          summary: 'AC not cooling',
        },
        turnCount: 1,
        updatedAt: '2026-12-09T10:00:00.000Z',
        expiresAt: '2026-12-09T10:30:00.000Z',
      });

      const active = await repo.getSession('sess-1', '2026-12-09T10:15:00.000Z');
      assert.ok(active);
      assert.equal(active.turnCount, 1);
      assert.equal(active.state.serviceCategory, 'hvac');

      const expired = await repo.getSession('sess-1', '2026-12-09T10:35:00.000Z');
      assert.equal(expired, null);

      const deleted = await repo.deleteExpiredSessions('2026-12-09T10:35:00.000Z');
      assert.equal(deleted, 1);
    } finally {
      db.close();
    }
  });

  it('aggregates unmatched demand from match_logs', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      const baseEntry = {
        sessionId: 'sess-unmatched',
        rawMessage: 'Need a roofer in Hobart',
        extracted: {
          serviceCategory: 'roofing' as const,
          jobKeywords: ['roof'],
          location: 'hobart',
          urgency: 'standard' as const,
          missingFields: [],
          summary: 'Roofing in Hobart',
        },
        matchedProviderIds: [],
        outcome: 'no_match' as const,
        latencyMs: 5,
      };

      await repo.logMatch({ ...baseEntry, id: 'log-1', createdAt: '2026-12-09T10:00:00.000Z' });
      await repo.logMatch({ ...baseEntry, id: 'log-2', createdAt: '2026-12-09T11:00:00.000Z' });

      const summary = await repo.getUnmatchedDemandSummary(10);
      assert.equal(summary.length, 1);
      assert.equal(summary[0].serviceCategory, 'roofing');
      assert.equal(summary[0].location, 'hobart');
      assert.equal(summary[0].requestCount, 2);
    } finally {
      db.close();
    }
  });

  it('imports providers from CSV and makes them immediately searchable via FTS5', async () => {
    const { db, repo } = await setupSeededRepo();
    try {
      const csv = [
        'id,name,status,phone,email,website,contact_preference,emergency_available,priority,services,areas,notes',
        'prov-hobart-roof,Tasman Slate Roofing,active,+61 3 6200 1111,jobs@tasmanslate.example,https://tasmanslate.example,phone,true,90,roofing:slate tiles skylight leak guttering,postcode:7000;city:hobart,New partner',
      ].join('\n');

      const imported = await importProvidersFromCsv(repo, csv);
      assert.equal(imported.importedCount, 1);

      const matches = await repo.searchProviders({
        serviceCategory: null,
        jobKeywords: ['skylight', 'leaking'],
        location: 'hobart',
        urgency: 'standard',
      });

      assert.equal(matches.length, 1);
      assert.equal(matches[0].id, 'prov-hobart-roof');
    } finally {
      db.close();
    }
  });
});
