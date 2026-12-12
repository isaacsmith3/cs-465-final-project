// Small input-validation helpers shared across the newer store feature routes.
// Keeping them here means each route handler can stay focused on its own logic
// instead of re-deriving the same bounds checks and coercions.

export class ValidationError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Trim and bound a required string field, throwing ValidationError if empty. */
export function requireString(value: unknown, field: string, maxLen = 2000): string {
  if (typeof value !== "string") {
    throw new ValidationError(`${field} is required`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new ValidationError(`${field} is required`);
  }
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${field} is too long (max ${maxLen})`);
  }
  return trimmed;
}

/** Trim and bound an optional string; returns null when not provided. */
export function optionalString(value: unknown, field: string, maxLen = 2000): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new ValidationError(`${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${field} is too long (max ${maxLen})`);
  }
  return trimmed;
}

/** Coerce to an integer within [min, max], throwing on anything out of range. */
export function boundedInt(value: unknown, field: string, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ValidationError(`${field} must be an integer between ${min} and ${max}`);
  }
  return n;
}

/** Narrow a value to one of a fixed set of allowed strings. */
export function oneOf<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  throw new ValidationError(`${field} must be one of: ${allowed.join(", ")}`);
}

/** Lightweight email shape check for optional contact fields. */
export function isEmailish(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
