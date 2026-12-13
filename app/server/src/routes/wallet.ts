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

  // A self-transfer previously credited the recipient from a stale pre-debit
  // balance read, netting +amount and minting credit out of nothing. Reject it.
  if (recipient.id === sender.id) {
    res.status(400).json({ error: "cannot transfer store credit to yourself" });
    return;
  }

  // Debit the sender and credit the recipient atomically, using relative updates
  // computed from the current stored balances rather than stale in-memory reads.
  const move = db.transaction((amt: number, fromId: number, toId: number) => {
    const debit = db
      .prepare("UPDATE users SET store_credit = ROUND(store_credit - ?, 2) WHERE id = ? AND store_credit >= ?")
      .run(amt, fromId, amt);
    if (debit.changes === 0) return false;
    db.prepare("UPDATE users SET store_credit = ROUND(store_credit + ?, 2) WHERE id = ?").run(amt, toId);
    return true;
  });

  if (!move(amount, sender.id, recipient.id)) {
    res.status(400).json({ error: "insufficient store credit" });
    return;
  }

  const senderRow = db.prepare("SELECT store_credit FROM users WHERE id = ?").get(sender.id) as UserRow;
  res.json({ transferred: amount, to: toEmail, store_credit: senderRow.store_credit });
});
