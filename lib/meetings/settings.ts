import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "../db/client";
import { appSettings } from "../db/schema";

export const DEEPSEEK_API_KEY_SETTING = "deepseek_api_key";

export const DEEPSEEK_NOT_CONFIGURED_MESSAGE =
  "DeepSeek is not configured. Add an API key in Settings and try again.";

export const deepSeekKeyRequestSchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(8, "The API key looks too short.")
    .max(512, "The API key looks too long.")
    .regex(
      /^\S+$/,
      "The API key cannot contain spaces or line breaks.",
    ),
});

export type DeepSeekSettingsSource = "saved" | "environment" | "none";

export type DeepSeekSettingsStatus = {
  configured: boolean;
  source: DeepSeekSettingsSource;
  savedAt: string | null;
  environmentConfigured: boolean;
};

export type ResolvedDeepSeekConfiguration = {
  apiKey: string;
  source: "saved" | "environment";
};

type Environment = Readonly<Record<string, string | undefined>>;

function environmentKey(env: Environment): string | null {
  const key = env.DEEPSEEK_API_KEY?.trim();
  return key ? key : null;
}

function savedKey(
  db: AppDatabase,
): { value: string; updatedAt: Date } | null {
  const row = db
    .select({
      value: appSettings.value,
      updatedAt: appSettings.updatedAt,
    })
    .from(appSettings)
    .where(eq(appSettings.key, DEEPSEEK_API_KEY_SETTING))
    .get();
  const value = row?.value.trim();

  return row && value ? { value, updatedAt: row.updatedAt } : null;
}

export function resolveDeepSeekConfiguration(
  db: AppDatabase,
  env: Environment = process.env,
): ResolvedDeepSeekConfiguration | null {
  const saved = savedKey(db);

  if (saved) {
    return { apiKey: saved.value, source: "saved" };
  }

  const fromEnvironment = environmentKey(env);

  return fromEnvironment
    ? { apiKey: fromEnvironment, source: "environment" }
    : null;
}

export function getDeepSeekSettingsStatus(
  db: AppDatabase,
  env: Environment = process.env,
): DeepSeekSettingsStatus {
  const saved = savedKey(db);
  const environmentConfigured = environmentKey(env) !== null;

  if (saved) {
    return {
      configured: true,
      source: "saved",
      savedAt: saved.updatedAt.toISOString(),
      environmentConfigured,
    };
  }

  if (environmentConfigured) {
    return {
      configured: true,
      source: "environment",
      savedAt: null,
      environmentConfigured: true,
    };
  }

  return {
    configured: false,
    source: "none",
    savedAt: null,
    environmentConfigured: false,
  };
}

export function saveDeepSeekApiKey(
  db: AppDatabase,
  apiKey: string,
  now: Date = new Date(),
) {
  const value = apiKey.trim();

  if (!value) {
    throw new Error("A DeepSeek API key is required.");
  }

  db.insert(appSettings)
    .values({
      key: DEEPSEEK_API_KEY_SETTING,
      value,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value, updatedAt: now },
    })
    .run();
}

export function removeSavedDeepSeekApiKey(db: AppDatabase) {
  db.delete(appSettings)
    .where(eq(appSettings.key, DEEPSEEK_API_KEY_SETTING))
    .run();
}
