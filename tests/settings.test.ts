import { afterEach, describe, expect, it } from "vitest";
import { createConfiguredExtractor } from "@/lib/meetings/configured-extractor";
import {
  deepSeekKeyRequestSchema,
  getDeepSeekSettingsStatus,
  removeSavedDeepSeekApiKey,
  resolveDeepSeekConfiguration,
  saveDeepSeekApiKey,
} from "@/lib/meetings/settings";
import { openTestDatabase, type TestDatabase } from "./helpers";

const databases: TestDatabase[] = [];
const savedKey = "sk-saved-key-for-tests";
const environmentKey = "sk-environment-key-for-tests";

function setupDatabase(): TestDatabase {
  const database = openTestDatabase();
  databases.push(database);
  return database;
}

afterEach(() => {
  databases.splice(0).forEach((database) => database.close());
});

describe("DeepSeek key resolution", () => {
  it("reports no configuration without a saved or environment key", () => {
    const { db } = setupDatabase();
    const env = {};

    expect(resolveDeepSeekConfiguration(db, env)).toBeNull();
    expect(getDeepSeekSettingsStatus(db, env)).toEqual({
      configured: false,
      source: "none",
      savedAt: null,
      environmentConfigured: false,
    });
    expect(createConfiguredExtractor(db, env)).toBeNull();
  });

  it("uses DEEPSEEK_API_KEY as a fallback", () => {
    const { db } = setupDatabase();
    const env = { DEEPSEEK_API_KEY: `  ${environmentKey}  ` };

    expect(resolveDeepSeekConfiguration(db, env)).toEqual({
      apiKey: environmentKey,
      source: "environment",
    });
    expect(getDeepSeekSettingsStatus(db, env)).toEqual({
      configured: true,
      source: "environment",
      savedAt: null,
      environmentConfigured: true,
    });
    expect(createConfiguredExtractor(db, env)).toEqual(
      expect.any(Function),
    );
  });

  it("prefers a saved key over the environment and never returns the key in status", () => {
    const { db } = setupDatabase();
    const now = new Date("2026-12-19T13:00:00.000Z");
    saveDeepSeekApiKey(db, `  ${savedKey}  `, now);
    const env = { DEEPSEEK_API_KEY: environmentKey };

    expect(resolveDeepSeekConfiguration(db, env)).toEqual({
      apiKey: savedKey,
      source: "saved",
    });
    const status = getDeepSeekSettingsStatus(db, env);
    expect(status).toEqual({
      configured: true,
      source: "saved",
      savedAt: now.toISOString(),
      environmentConfigured: true,
    });
    expect(JSON.stringify(status)).not.toContain(savedKey);
    expect(createConfiguredExtractor(db, env)).toEqual(
      expect.any(Function),
    );
  });

  it("replaces a saved key and removes back to the environment fallback", () => {
    const { db } = setupDatabase();
    const env = { DEEPSEEK_API_KEY: environmentKey };

    saveDeepSeekApiKey(db, savedKey);
    saveDeepSeekApiKey(db, "sk-replacement-key");
    expect(resolveDeepSeekConfiguration(db, env)?.apiKey).toBe(
      "sk-replacement-key",
    );

    removeSavedDeepSeekApiKey(db);
    expect(resolveDeepSeekConfiguration(db, env)).toEqual({
      apiKey: environmentKey,
      source: "environment",
    });
    expect(getDeepSeekSettingsStatus(db, env).source).toBe("environment");
  });
});

describe("DeepSeek key request validation", () => {
  it("accepts a trimmed key without internal whitespace", () => {
    expect(
      deepSeekKeyRequestSchema.parse({ apiKey: "  sk-test-key  " }),
    ).toEqual({ apiKey: "sk-test-key" });
  });

  it("rejects short keys and keys containing whitespace", () => {
    expect(
      deepSeekKeyRequestSchema.safeParse({ apiKey: "short" }).success,
    ).toBe(false);
    expect(
      deepSeekKeyRequestSchema.safeParse({
        apiKey: "sk-test key",
      }).success,
    ).toBe(false);
    expect(
      deepSeekKeyRequestSchema.safeParse({
        apiKey: "sk-test\nkey",
      }).success,
    ).toBe(false);
  });
});
