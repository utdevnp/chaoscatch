import { createHash } from "node:crypto";

/**
 * A stable, URL-safe identity for a topic. This is intentionally lexical:
 * differently worded topics stay separate without an embedding or synonym
 * layer.
 */
export function topicSlug(name: string): string {
  const normalized = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  if (normalized.length > 0) {
    return normalized;
  }

  const digest = createHash("sha1")
    .update(name.normalize("NFC"))
    .digest("hex")
    .slice(0, 10);

  return `topic-${digest}`;
}

/** Used only to match an item reference to a topic emitted in the same result. */
export function normalizeTopicReference(name: string): string {
  return name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Citation matching tolerates case, compatibility characters, and whitespace
 * differences, but not paraphrasing or punctuation changes.
 */
export function normalizeForCitationMatch(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
