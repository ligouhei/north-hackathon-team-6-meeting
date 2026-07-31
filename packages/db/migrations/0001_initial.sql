-- RFC-0002 migration entrypoint.
-- RFC-0003 will own the full Drizzle schema and business tables.
CREATE TABLE IF NOT EXISTS hui_xu_migration_log (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
