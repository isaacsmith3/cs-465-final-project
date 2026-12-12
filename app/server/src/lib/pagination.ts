// Query-string pagination parsing. Centralized so every list endpoint clamps
// limit/offset the same way and never passes an unbounded page size to SQLite.

export interface Page {
  limit: number;
  offset: number;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Parse `limit` and `offset` from a query object, clamping both into safe
 * bounds. Non-numeric or negative input falls back to the defaults, so the
 * values handed to a parameterized LIMIT/OFFSET clause are always sane.
 */
export function parsePage(query: Record<string, unknown>): Page {
  const rawLimit = Number(query.limit);
  const rawOffset = Number(query.offset);

  let limit = Number.isFinite(rawLimit) ? Math.floor(rawLimit) : DEFAULT_LIMIT;
  if (limit < 1) limit = DEFAULT_LIMIT;
  if (limit > MAX_LIMIT) limit = MAX_LIMIT;

  let offset = Number.isFinite(rawOffset) ? Math.floor(rawOffset) : 0;
  if (offset < 0) offset = 0;

  return { limit, offset };
}
