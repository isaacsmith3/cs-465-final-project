import { Router } from "express";
import { db } from "../db.js";
import { giftCardNumberIsValid } from "../lib/giftcard.js";

export const giftcardsRouter = Router();

giftcardsRouter.post("/check", (req, res) => {
  const raw = String(req.body?.number || "");
  const normalized = raw.replace(/[\s-]/g, "").toUpperCase();
  if (!giftCardNumberIsValid(normalized)) {
    res.status(400).json({ valid: false, error: "invalid gift card number" });
    return;
  }
  const card = db.prepare("SELECT balance FROM gift_cards WHERE number = ?").get(normalized) as
    | { balance: number }
    | undefined;
  res.json({ valid: true, balance: card ? card.balance : 0 });
});
