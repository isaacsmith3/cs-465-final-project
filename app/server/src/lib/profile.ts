import type { UserRow } from "../db.js";

/**
 * Apply a customer's submitted profile edits onto their current account record,
 * returning the row to persist. Keeps the account-settings handler tidy by
 * centralizing how an edit is layered over the existing values.
 */
export function applyProfileUpdate(current: UserRow, body: unknown): UserRow {
  const input = (body ?? {}) as Record<string, unknown>;
  const next: UserRow = { ...current };

  // Only user-editable profile fields may be taken from the request body.
  // Privileged fields such as `role` and `store_credit` are never accepted
  // from client input and always retain their current values.
  if (typeof input.display_name === "string") {
    next.display_name = input.display_name;
  }
  if (typeof input.email === "string") {
    next.email = input.email;
  }

  return next;
}
