/**
 * Tag normalization utilities shared across POST and PATCH endpoints.
 */

export const TAG_INPUT_PATTERN = /^[a-zA-Z0-9-]+$/;
export const TAG_MAX_LEN = 24;
export const TAG_MAX_COUNT = 5;

export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Validates and normalizes a tags array in-place.
 * Returns an error string if invalid, or null if OK.
 *
 * In-place mutation: after this call, tags[i] holds the normalized value.
 */
export function validateAndNormalizeTags(tags: unknown): string | null {
  if (tags === undefined || tags === null) {
    return null; // optional field — caller handles undefined/null separately
  }
  if (!Array.isArray(tags) || tags.length > TAG_MAX_COUNT) {
    return `tags must be an array of max ${TAG_MAX_COUNT} items`;
  }

  const seen = new Set<string>();
  for (let i = 0; i < tags.length; i++) {
    const raw = tags[i];
    if (typeof raw !== 'string') {
      return `tag at index ${i} must be a string`;
    }
    if (raw.length < 1 || raw.length > TAG_MAX_LEN || !TAG_INPUT_PATTERN.test(raw)) {
      return `tag "${raw}" is invalid: must be 1–${TAG_MAX_LEN} chars, [a-zA-Z0-9-] only (auto-lowercased)`;
    }
    const normalized = normalizeTag(raw);
    if (seen.has(normalized)) {
      return `tag "${raw}" duplicates an earlier tag after normalization`;
    }
    seen.add(normalized);
    tags[i] = normalized;
  }

  return null;
}
