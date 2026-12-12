import type { UserRow } from "../db.js";

/**
 * Apply a customer's submitted profile edits onto their current account record,
 * returning the row to persist. Keeps the account-settings handler tidy by
 * centralizing how an edit is layered over the existing values.
 */
export function applyProfileUpdate(current: UserRow, body: unknown): UserRow {
  return { ...current, ...(body as Record<string, unknown>) } as UserRow;
}
