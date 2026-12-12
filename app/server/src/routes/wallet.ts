import { Router } from "express";
import { db } from "../db.js";
import type { UserRow } from "../db.js";
import { requireAuth } from "../auth.js";

export const walletRouter = Router();

walletRouter.use(requireAuth);

// POST /api/wallet/transfer — send some of your store credit to another member
// by their email address. Both balances move by the same amount.
walletRouter.post("/transfer", (req, res) => {
  const toEmail = String(req.body?.to_email || "").trim().toLowerCase();
  const amount = Number(req.body?.amount);

  if (!toEmail) {
    res.status(400).json({ error: "to_email is required" });
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: "amount must be positive" });
    return;
  }

  const sender = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user!.id) as UserRow | undefined;
  if (!sender) {
    res.status(404).json({ error: "sender not found" });
    return;
  }
  if (sender.store_credit < amount) {
    res.status(400).json({ error: "insufficient store credit" });
    return;
  }

  const recipient = db.prepare("SELECT * FROM users WHERE email = ?").get(toEmail) as UserRow | undefined;
  if (!recipient) {
    res.status(404).json({ error: "recipient not found" });
    return;
  }

  // Debit the sender, then credit the recipient.
  const senderBalance = Number((sender.store_credit - amount).toFixed(2));
  db.prepare("UPDATE users SET store_credit = ? WHERE id = ?").run(senderBalance, sender.id);

  const recipientBalance = Number((recipient.store_credit + amount).toFixed(2));
  db.prepare("UPDATE users SET store_credit = ? WHERE id = ?").run(recipientBalance, recipient.id);

  res.json({ transferred: amount, to: toEmail, store_credit: senderBalance });
});
