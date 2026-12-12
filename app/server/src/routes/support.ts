import { Router } from "express";
import { db } from "../db.js";
import type { SupportTicketRow, SupportMessageRow } from "../db.js";
import { requireAuth, requireAdmin } from "../auth.js";
import { parsePage } from "../lib/pagination.js";
import { requireString, oneOf, ValidationError } from "../lib/validation.js";
import { rateLimit } from "../lib/ratelimit.js";

export const supportRouter = Router();

supportRouter.use(requireAuth);

const TICKET_STATUSES = ["OPEN", "PENDING", "RESOLVED", "CLOSED"] as const;

function ticketOr404(id: number): SupportTicketRow | undefined {
  return db.prepare("SELECT * FROM support_tickets WHERE id = ?").get(id) as
    | SupportTicketRow
    | undefined;
}

// Admin list MUST be declared before the "/:id" param route so the literal path
// wins. Store staff see every ticket; the per-user list below is scoped.
supportRouter.get("/admin/all", requireAdmin, (req, res) => {
  const { limit, offset } = parsePage(req.query as Record<string, unknown>);
  const rows = db
    .prepare(
      `SELECT t.*, u.email AS customer_email
       FROM support_tickets t
       JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(limit, offset);
  res.json(rows);
});

// GET /api/support — the caller's own tickets.
supportRouter.get("/", (req, res) => {
  const rows = db
    .prepare(
      "SELECT id, subject, status, created_at FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC"
    )
    .all(req.user!.id);
  res.json(rows);
});

// POST /api/support — open a new support ticket.
supportRouter.post("/", rateLimit({ windowMs: 60_000, max: 20 }), (req, res) => {
  try {
    const subject = requireString(req.body?.subject, "subject", 160);
    const body = requireString(req.body?.body, "body", 4000);
    const now = new Date().toISOString();
    const info = db
      .prepare(
        "INSERT INTO support_tickets (user_id, subject, body, status, created_at) VALUES (?,?,?,?,?)"
      )
      .run(req.user!.id, subject, body, "OPEN", now);
    res.status(201).json({ id: info.lastInsertRowid, status: "OPEN" });
  } catch (e) {
    if (e instanceof ValidationError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    throw e;
  }
});

// GET /api/support/:id — view a ticket and its thread. Owners and admins only.
supportRouter.get("/:id", (req, res) => {
  const ticket = ticketOr404(Number(req.params.id));
  if (!ticket) {
    res.status(404).json({ error: "ticket not found" });
    return;
  }
  const isAdmin = req.user!.role === "admin";
  if (!isAdmin && ticket.user_id !== req.user!.id) {
    res.status(403).json({ error: "that ticket is not yours" });
    return;
  }
  const messages = db
    .prepare(
      "SELECT id, author_role, body, created_at FROM support_messages WHERE ticket_id = ? ORDER BY id"
    )
    .all(ticket.id) as Array<Omit<SupportMessageRow, "ticket_id">>;
  res.json({ ...ticket, messages });
});

// POST /api/support/:id/messages — append a reply to a ticket thread.
supportRouter.post("/:id/messages", rateLimit({ windowMs: 60_000, max: 60 }), (req, res) => {
  try {
    const ticket = ticketOr404(Number(req.params.id));
    if (!ticket) {
      res.status(404).json({ error: "ticket not found" });
      return;
    }
    const isAdmin = req.user!.role === "admin";
    if (!isAdmin && ticket.user_id !== req.user!.id) {
      res.status(403).json({ error: "that ticket is not yours" });
      return;
    }
    const body = requireString(req.body?.body, "body", 4000);
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO support_messages (ticket_id, author_role, body, created_at) VALUES (?,?,?,?)"
    ).run(ticket.id, isAdmin ? "admin" : "customer", body, now);
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e instanceof ValidationError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    throw e;
  }
});

// POST /api/support/:id/status — admins move a ticket through its lifecycle.
supportRouter.post("/:id/status", requireAdmin, (req, res) => {
  try {
    const ticket = ticketOr404(Number(req.params.id));
    if (!ticket) {
      res.status(404).json({ error: "ticket not found" });
      return;
    }
    const status = oneOf(req.body?.status, "status", TICKET_STATUSES);
    db.prepare("UPDATE support_tickets SET status = ? WHERE id = ?").run(status, ticket.id);
    res.json({ id: ticket.id, status });
  } catch (e) {
    if (e instanceof ValidationError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    throw e;
  }
});
