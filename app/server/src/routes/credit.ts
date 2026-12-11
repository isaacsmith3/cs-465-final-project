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

  const newBalance = Number((user.store_credit - amount).toFixed(2));
  db.prepare("UPDATE users SET store_credit = ? WHERE id = ?").run(newBalance, user.id);

  res.json({ redeemed: amount, store_credit: newBalance, auth_id: auth.authId });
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
