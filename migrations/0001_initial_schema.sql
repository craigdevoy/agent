-- Customer-to-provider matching agent schema for Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'paused')),
  phone TEXT,
  email TEXT,
  website TEXT,
  contact_preference TEXT NOT NULL DEFAULT 'phone' CHECK (contact_preference IN ('phone', 'sms', 'email')),
  emergency_available INTEGER NOT NULL DEFAULT 0 CHECK (emergency_available IN (0, 1)),
  hours_json TEXT NOT NULL DEFAULT '{}',
  priority INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_providers_status_emergency
  ON providers (status, emergency_available, priority DESC);

CREATE TABLE IF NOT EXISTS provider_services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_provider_services_provider
  ON provider_services (provider_id);

CREATE INDEX IF NOT EXISTS idx_provider_services_category
  ON provider_services (category);

CREATE VIRTUAL TABLE IF NOT EXISTS provider_services_fts USING fts5(
  provider_id UNINDEXED,
  category,
  tags,
  content='provider_services',
  content_rowid='id',
  tokenize='porter unicode61'
);

CREATE TRIGGER IF NOT EXISTS provider_services_ai AFTER INSERT ON provider_services BEGIN
  INSERT INTO provider_services_fts(rowid, provider_id, category, tags)
  VALUES (new.id, new.provider_id, new.category, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS provider_services_ad AFTER DELETE ON provider_services BEGIN
  INSERT INTO provider_services_fts(provider_services_fts, rowid, provider_id, category, tags)
  VALUES ('delete', old.id, old.provider_id, old.category, old.tags);
END;

CREATE TRIGGER IF NOT EXISTS provider_services_au AFTER UPDATE ON provider_services BEGIN
  INSERT INTO provider_services_fts(provider_services_fts, rowid, provider_id, category, tags)
  VALUES ('delete', old.id, old.provider_id, old.category, old.tags);
  INSERT INTO provider_services_fts(rowid, provider_id, category, tags)
  VALUES (new.id, new.provider_id, new.category, new.tags);
END;

CREATE TABLE IF NOT EXISTS provider_areas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id TEXT NOT NULL,
  area_type TEXT NOT NULL CHECK (area_type IN ('postcode', 'suburb', 'city', 'region')),
  area_value TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_provider_areas_lookup
  ON provider_areas (area_value, area_type, provider_id);

CREATE INDEX IF NOT EXISTS idx_provider_areas_provider
  ON provider_areas (provider_id);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL,
  turn_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires_at
  ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS match_logs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  raw_message TEXT NOT NULL,
  extracted_json TEXT NOT NULL,
  matched_provider_ids_json TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('matched', 'needs_info', 'no_match', 'safety_alert')),
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_match_logs_outcome_created
  ON match_logs (outcome, created_at DESC);
