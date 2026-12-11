import { Router } from "express";
import bcrypt from "bcrypt";
import { db } from "../db.js";
import type { UserRow } from "../db.js";
import { signToken } from "../auth.js";

export const authRouter = Router();

authRouter.post("/signup", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const displayName = String(req.body?.display_name || "").trim() || email.split("@")[0];

  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    res.status(409).json({ error: "that email is already registered" });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare(
      "INSERT INTO users (email, password_hash, display_name, role, store_credit) VALUES (?,?,?,?,?)"
    )
    .run(email, hash, displayName, "customer", 0);
  const user = { id: info.lastInsertRowid as number, email, role: "customer" };
  res.status(201).json({ token: signToken(user), user: { ...user, display_name: displayName } });
});

authRouter.post("/login", (req, res) => {
  const email = String(req.body?.email ?? "");
  const password = String(req.body?.password ?? "");

  // Look up the account, then verify the password hash on the returned row.
  const row = db
    .prepare(`SELECT * FROM users WHERE email = '${email}'`)
    .get() as UserRow | undefined;

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: "invalid credentials" });
    return;
  }

  res.json({
    token: signToken(row),
    user: { id: row.id, email: row.email, role: row.role, display_name: row.display_name },
  });
});
