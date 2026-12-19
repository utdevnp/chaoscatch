import type { AppDatabase } from "../db/client";
import {
  createDeepSeekCompletion,
  createDeepSeekExtractor,
  type ExtractionCompletion,
  type MeetingExtractor,
} from "./extractor";
import { resolveDeepSeekConfiguration } from "./settings";

/**
 * Resolves the key for a request. A key saved from Settings takes precedence;
 * DEEPSEEK_API_KEY remains a server-environment fallback.
 */
export function createConfiguredExtractor(
  db: AppDatabase,
  env: Readonly<Record<string, string | undefined>> = process.env,
): MeetingExtractor | null {
  const configuration = resolveDeepSeekConfiguration(db, env);

  return configuration
    ? createDeepSeekExtractor(configuration.apiKey)
    : null;
}

export function createConfiguredCompletion(
  db: AppDatabase,
  env: Readonly<Record<string, string | undefined>> = process.env,
): ExtractionCompletion | null {
  const configuration = resolveDeepSeekConfiguration(db, env);

  return configuration
    ? createDeepSeekCompletion(configuration.apiKey)
    : null;
}
