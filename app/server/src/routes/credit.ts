import { Router } from "express";
import { db } from "../db.js";
import type { UserRow } from "../db.js";
import { requireAuth } from "../auth.js";

export const creditRouter = Router();
creditRouter.use(requireAuth);

// Stubbed external payment-authorization step. Real redemptions clear through the
// store's payment processor before the balance is written back.
function authorizePayment(amount: number): Promise<{ authId: string }> {
  return new Promise((resolve) => {
    setTimeout(() => resolve({ authId: `auth_${amount}_${Date.now()}` }), 15);
  });
}

creditRouter.post("/redeem", async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: "amount must be positive" });
    return;
  }

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user!.id) as UserRow | undefined;
  if (!user) {
    res.status(404).json({ error: "not found" });
    return;
  }
  if (user.store_credit < amount) {
    res.status(400).json({ error: "insufficient store credit" });
    return;
  }

  const auth = await authorizePayment(amount);

  // Deduct atomically: a single conditional UPDATE guarded by the balance, run
  // inside a synchronous transaction. The WHERE clause re-checks the balance at
  // write time, so concurrent redemptions that would overdraw change no rows.
  const deduct = db.transaction((amt: number, userId: number) => {
    const result = db
      .prepare("UPDATE users SET store_credit = ROUND(store_credit - ?, 2) WHERE id = ? AND store_credit >= ?")
      .run(amt, userId, amt);
    return result.changes > 0;
  });

  if (!deduct(amount, user.id)) {
    res.status(400).json({ error: "insufficient store credit" });
    return;
  }

  const updated = db.prepare("SELECT store_credit FROM users WHERE id = ?").get(user.id) as UserRow;
  res.json({ redeemed: amount, store_credit: updated.store_credit, auth_id: auth.authId });
});

// Single-use coupon redemption.
creditRouter.post("/coupons/redeem", async (req, res) => {
  const code = String(req.body?.code || "").trim().toUpperCase();
  const coupon = db.prepare("SELECT code, pct_off FROM coupons WHERE code = ?").get(code) as
    | { code: string; pct_off: number }
    | undefined;
  if (!coupon) {
    res.status(404).json({ error: "unknown coupon" });
    return;
  }

  const already = db
    .prepare("SELECT 1 FROM coupon_redemptions WHERE user_id = ? AND code = ?")
    .get(req.user!.id, code);
  if (already) {
    res.status(409).json({ error: "coupon already redeemed" });
    return;
  }

  await authorizePayment(0);

  db.prepare("INSERT INTO coupon_redemptions (user_id, code) VALUES (?,?)").run(req.user!.id, code);
  res.json({ ok: true, code, pct_off: coupon.pct_off });
});
