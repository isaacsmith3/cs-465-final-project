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

// The member's current spendable points balance: lifetime earned minus points
// already redeemed (i.e. the net sum of all events, since redemptions are
// recorded as negative events). Gating on this prevents spending points twice.
function availablePoints(userId: number): number {
  const row = db
    .prepare("SELECT COALESCE(SUM(points), 0) AS balance FROM loyalty_events WHERE user_id = ?")
    .get(userId) as { balance: number };
  return row.balance;
}

// POST /api/loyalty/redeem — convert points into store credit at 100 points = $1.
loyaltyRouter.post("/redeem", (req, res) => {
  const points = Number(req.body?.points);
  if (!Number.isInteger(points) || points <= 0) {
    res.status(400).json({ error: "points must be a positive integer" });
    return;
  }
  if (points % 100 !== 0) {
    res.status(400).json({ error: "points must be a multiple of 100" });
    return;
  }

  const available = availablePoints(req.user!.id);
  if (points > available) {
    res.status(400).json({ error: "not enough points" });
    return;
  }

  const credit = Number((points / 100).toFixed(2));
  db.prepare(
    "INSERT INTO loyalty_events (user_id, points, reason, created_at) VALUES (?,?,?,?)"
  ).run(req.user!.id, -points, "Redeemed for store credit", new Date().toISOString());
  db.prepare("UPDATE users SET store_credit = store_credit + ? WHERE id = ?").run(credit, req.user!.id);

  res.json({ redeemed_points: points, store_credit_added: credit });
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
