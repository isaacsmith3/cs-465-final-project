import { Router } from "express";
import { db } from "../db.js";
import type { AddressRow } from "../db.js";
import { requireAuth } from "../auth.js";
import { requireString, optionalString, ValidationError } from "../lib/validation.js";

export const addressesRouter = Router();

addressesRouter.use(requireAuth);

function addressOr404(id: number, userId: number): AddressRow | undefined {
  // Scoped by user_id so a lookup can never reach another customer's address.
  return db.prepare("SELECT * FROM addresses WHERE id = ? AND user_id = ?").get(id, userId) as
    | AddressRow
    | undefined;
}

function readBody(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  return {
    label: requireString(b.label, "label", 80),
    line1: requireString(b.line1, "line1", 200),
    line2: optionalString(b.line2, "line2", 200),
    city: requireString(b.city, "city", 120),
    state: requireString(b.state, "state", 60),
    postal: requireString(b.postal, "postal", 20),
    is_default: b.is_default === true || b.is_default === 1 ? 1 : 0,
  };
}

// If this address is being marked default, clear the flag on the user's others.
function clearOtherDefaults(userId: number, keepId: number | null): void {
  if (keepId == null) {
    db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?").run(userId);
  } else {
    db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ? AND id != ?").run(
      userId,
      keepId
    );
  }
}

// GET /api/addresses — list the caller's saved addresses.
addressesRouter.get("/", (req, res) => {
  const rows = db
    .prepare("SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id")
    .all(req.user!.id) as AddressRow[];
  res.json(rows);
});

// POST /api/addresses — create a saved address.
addressesRouter.post("/", (req, res) => {
  try {
    const a = readBody(req.body);
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO addresses (user_id, label, line1, line2, city, state, postal, is_default, created_at)
         VALUES (?,?,?,?,?,?,?,?,?)`
      )
      .run(req.user!.id, a.label, a.line1, a.line2, a.city, a.state, a.postal, a.is_default, now);
    const id = info.lastInsertRowid as number;
    if (a.is_default) clearOtherDefaults(req.user!.id, id);
    const created = db.prepare("SELECT * FROM addresses WHERE id = ?").get(id) as AddressRow;
    res.status(201).json(created);
  } catch (e) {
    if (e instanceof ValidationError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    throw e;
  }
});

// PUT /api/addresses/:id — replace one of the caller's own addresses.
addressesRouter.put("/:id", (req, res) => {
  try {
    const existing = addressOr404(Number(req.params.id), req.user!.id);
    if (!existing) {
      res.status(404).json({ error: "address not found" });
      return;
    }
    const a = readBody(req.body);
    db.prepare(
      `UPDATE addresses SET label = ?, line1 = ?, line2 = ?, city = ?, state = ?, postal = ?, is_default = ?
       WHERE id = ? AND user_id = ?`
    ).run(a.label, a.line1, a.line2, a.city, a.state, a.postal, a.is_default, existing.id, req.user!.id);
    if (a.is_default) clearOtherDefaults(req.user!.id, existing.id);
    const updated = db.prepare("SELECT * FROM addresses WHERE id = ?").get(existing.id) as AddressRow;
    res.json(updated);
  } catch (e) {
    if (e instanceof ValidationError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    throw e;
  }
});

// DELETE /api/addresses/:id — remove one of the caller's own addresses.
addressesRouter.delete("/:id", (req, res) => {
  const info = db
    .prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?")
    .run(Number(req.params.id), req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: "address not found" });
    return;
  }
  res.json({ ok: true });
});
