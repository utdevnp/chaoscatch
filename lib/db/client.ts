import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type AppDatabase = BetterSQLite3Database<typeof schema>;

export type DatabaseConnection = {
  db: AppDatabase;
  close: () => void;
};

const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

export function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();

  if (!configured) {
    return path.join(process.cwd(), "data", "meetings.db");
  }

  if (configured === ":memory:") {
    return configured;
  }

  return path.isAbsolute(configured)
    ? configured
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

type CreateDatabaseOptions = {
  migrationsFolder?: string;
};

/**
 * Opens a database and applies pending migrations. Callers in the Next.js app
 * must await io() before using this so synchronous SQLite work never happens
 * during prerendering.
 */
export function createDatabase(
  databasePath: string = resolveDatabasePath(),
  options: CreateDatabaseOptions = {},
): DatabaseConnection {
  if (databasePath !== ":memory:") {
    mkdirSync(path.dirname(databasePath), { recursive: true });
  }

  const sqlite = new Database(databasePath);
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");

  if (databasePath !== ":memory:") {
    sqlite.pragma("journal_mode = WAL");
  }

  const db = drizzle(sqlite, { schema });

  try {
    migrate(db, {
      migrationsFolder: options.migrationsFolder ?? MIGRATIONS_FOLDER,
    });
  } catch (error) {
    sqlite.close();
    throw error;
  }

  return {
    db,
    close: () => {
      sqlite.close();
    },
  };
}

type DbGlobal = typeof globalThis & {
  __cahoscatchDatabase?: {
    path: string;
    connection: DatabaseConnection;
  };
};

const globalForDatabase = globalThis as DbGlobal;

export function getDb(): AppDatabase {
  const databasePath = resolveDatabasePath();
  const cached = globalForDatabase.__cahoscatchDatabase;

  if (cached?.path === databasePath) {
    return cached.connection.db;
  }

  if (cached) {
    cached.connection.close();
  }

  const connection = createDatabase(databasePath);
  globalForDatabase.__cahoscatchDatabase = {
    path: databasePath,
    connection,
  };

  return connection.db;
}
