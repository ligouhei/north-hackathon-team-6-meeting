export interface Migration {
  id: string;
  name: string;
  up: string;
}

export const migrations: Migration[] = [
  {
    id: '0001_demo_seed_contract',
    name: 'Demo seed contract',
    up: `
-- RFC-0002 keeps this migration as the SQLite entrypoint contract.
-- RFC-0003 owns the full Drizzle schema, repositories, and business tables.
CREATE TABLE IF NOT EXISTS hui_xu_migration_log (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
`,
  },
];

export function applyMigrationLog(_databaseUrl?: string): void {
  // RFC-0003 will execute migrations against a real SQLite connection.
  // This skeleton keeps the migration list importable for tests and route adapters.
}
