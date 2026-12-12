import { useEffect, useState } from "react";
import { api } from "../api";

interface Notification {
  id: number;
  body: string;
  kind: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationsResponse {
  unread: number;
  notifications: Notification[];
}

export function Notifications() {
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [err, setErr] = useState("");

  function load() {
    api
      .get<NotificationsResponse>("/notifications")
      .then(setData)
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function markRead(id: number) {
    try {
      await api.post(`/notifications/${id}/read`);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function markAll() {
    try {
      await api.post("/notifications/read-all");
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <h2>Notifications {data && data.unread > 0 ? <span className="badge">{data.unread} new</span> : null}</h2>
      {err && <p className="err">{err}</p>}
      {data && data.unread > 0 && <button onClick={markAll}>Mark all read</button>}
      {data?.notifications.length === 0 && <p className="muted">No notifications.</p>}
      {data?.notifications.map((n) => (
        <div className="card" key={n.id}>
          <div>
            {!n.is_read && <span className="badge">new</span>} <span>{n.body}</span>
          </div>
          <div className="muted">
            {n.kind} · {new Date(n.created_at).toLocaleString()}
          </div>
          {!n.is_read && <button onClick={() => markRead(n.id)}>Mark read</button>}
        </div>
      ))}
    </div>
  );
}
