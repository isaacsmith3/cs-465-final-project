import { Router } from "express";
import { db } from "../db.js";
import type { LoyaltyEventRow } from "../db.js";
import { requireAuth } from "../auth.js";
import { parsePage } from "../lib/pagination.js";

export const loyaltyRouter = Router();

loyaltyRouter.use(requireAuth);

// GET /api/loyalty — the caller's current points balance and recent history.
loyaltyRouter.get("/", (req, res) => {
  const { limit, offset } = parsePage(req.query as Record<string, unknown>);

  const balanceRow = db
    .prepare("SELECT COALESCE(SUM(points), 0) AS balance FROM loyalty_events WHERE user_id = ?")
    .get(req.user!.id) as { balance: number };

  const history = db
    .prepare(
      `SELECT id, points, reason, created_at
       FROM loyalty_events
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(req.user!.id, limit, offset) as Array<Omit<LoyaltyEventRow, "user_id">>;

  res.json({ balance: balanceRow.balance, history });
});

// GET /api/loyalty/tier — a derived loyalty tier from the lifetime balance.
loyaltyRouter.get("/tier", (req, res) => {
  const row = db
    .prepare("SELECT COALESCE(SUM(points), 0) AS balance FROM loyalty_events WHERE user_id = ?")
    .get(req.user!.id) as { balance: number };
  const balance = row.balance;
  let tier = "Blue";
  if (balance >= 1000) tier = "Platinum";
  else if (balance >= 500) tier = "Gold";
  else if (balance >= 150) tier = "Silver";
  res.json({ balance, tier });
});
