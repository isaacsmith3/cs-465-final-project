import { Router } from "express";
import { db } from "../db.js";
import type { NotificationRow } from "../db.js";
import { requireAuth } from "../auth.js";
import { parsePage } from "../lib/pagination.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

// GET /api/notifications — the caller's own notifications, newest first.
notificationsRouter.get("/", (req, res) => {
  const { limit, offset } = parsePage(req.query as Record<string, unknown>);
  const rows = db
    .prepare(
      `SELECT id, body, kind, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(req.user!.id, limit, offset) as Array<Omit<NotificationRow, "user_id">>;

  const unread = db
    .prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0")
    .get(req.user!.id) as { n: number };

  res.json({
    unread: unread.n,
    notifications: rows.map((r) => ({
      id: r.id,
      body: r.body,
      kind: r.kind,
      is_read: !!r.is_read,
      created_at: r.created_at,
    })),
  });
});

// POST /api/notifications/:id/read — mark one of the caller's notifications read.
notificationsRouter.post("/:id/read", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "invalid id" });
    return;
  }
  // The WHERE clause pins both id and user_id, so a customer can only ever flip
  // their own rows even if they guess another id.
  const info = db
    .prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?")
    .run(id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: "notification not found" });
    return;
  }
  res.json({ id, is_read: true });
});

// POST /api/notifications/read-all — mark every notification read for the caller.
notificationsRouter.post("/read-all", (req, res) => {
  const info = db
    .prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0")
    .run(req.user!.id);
  res.json({ ok: true, updated: info.changes });
});
