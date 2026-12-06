/**
 * Defensive readers for decoded JSON — keep DTO hydration null-safe and tidy.
 * @internal
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function coerceStr(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === 'string' ? value : null;
}

export function coerceInt(data: Record<string, unknown>, key: string): number | null {
  const value = data[key];
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  return null;
}

export function coerceBool(data: Record<string, unknown>, key: string): boolean | null {
  const value = data[key];
  return typeof value === 'boolean' ? value : null;
}

/**
 * Amount as returned by the API (a JSON number for mobile money). Returned
 * as-is to avoid lossy coercion.
 */
export function coerceAmount(
  data: Record<string, unknown>,
  key: string,
): number | string | null {
  const value = data[key];
  return typeof value === 'number' || typeof value === 'string' ? value : null;
}

/**
 * A decimal the API documents as a string ("6.25") but that some responses
 * still emit as a JSON number (`0`). Always handed back as a string.
 */
export function coerceDecimal(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  if (typeof value === 'string') {
    return value;
  }
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : null;
}

export function coerceObject(
  data: Record<string, unknown>,
  key: string,
): Record<string, unknown> | null {
  const value = data[key];
  return isRecord(value) ? value : null;
}

export function coerceArray(
  data: Record<string, unknown>,
  key: string,
): unknown[] | null {
  const value = data[key];
  return Array.isArray(value) ? value : null;
}

export function coerceStrArray(
  data: Record<string, unknown>,
  key: string,
): string[] | null {
  const value = data[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : null;
}

/**
 * A JSON object of strings (`deep_links`): entries whose value is not a string
 * are dropped, unknown keys are kept. Null when absent or not an object.
 */
export function coerceStrRecord(
  data: Record<string, unknown>,
  key: string,
): Record<string, string> | null {
  const value = data[key];
  if (!isRecord(value)) {
    return null;
  }
  // fromEntries defines own properties: a "__proto__" key cannot touch the prototype.
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/** Decode a JSON object. Returns null for empty input or anything not an object. */
export function decodeEnvelope(text: string): Record<string, unknown> | null {
  if (text.trim() === '') {
    return null;
  }
  try {
    const decoded: unknown = JSON.parse(text);
    return isRecord(decoded) ? decoded : null;
  } catch {
    return null;
  }
}
