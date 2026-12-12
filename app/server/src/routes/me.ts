import { Router } from "express";
import { db } from "../db.js";
import type { UserRow } from "../db.js";
import { requireAuth } from "../auth.js";
import { applyProfileUpdate } from "../lib/profile.js";

export const meRouter = Router();

meRouter.use(requireAuth);

function publicUser(u: UserRow) {
  return {
    id: u.id,
    email: u.email,
    display_name: u.display_name,
    role: u.role,
    store_credit: u.store_credit,
    address: u.address,
    phone: u.phone,
  };
}

meRouter.get("/", (req, res) => {
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user!.id) as UserRow | undefined;
  if (!u) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(publicUser(u));
});

meRouter.patch("/", (req, res) => {
  const current = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user!.id) as UserRow | undefined;
  if (!current) {
    res.status(404).json({ error: "not found" });
    return;
  }

  // Apply the submitted profile fields over the current record, then persist.
  const merged = applyProfileUpdate(current, req.body);
  db.prepare(
    "UPDATE users SET display_name = ?, email = ?, role = ?, store_credit = ? WHERE id = ?"
  ).run(merged.display_name, merged.email, merged.role, merged.store_credit, current.id);

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(current.id) as UserRow;
  res.json(publicUser(updated));
});
