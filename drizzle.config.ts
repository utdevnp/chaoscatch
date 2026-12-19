import { mkdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

const configuredPath = process.env.DATABASE_PATH?.trim();
const databasePath = !configuredPath
  ? path.join(process.cwd(), "data", "meetings.db")
  : configuredPath === ":memory:"
    ? configuredPath
    : path.resolve(process.cwd(), configuredPath);

if (databasePath !== ":memory:") {
  mkdirSync(path.dirname(databasePath), { recursive: true });
}

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: databasePath,
  },
});
