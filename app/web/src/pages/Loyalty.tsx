import { useEffect, useState } from "react";
import { api } from "../api";

interface LoyaltyEvent {
  id: number;
  points: number;
  reason: string;
  created_at: string;
}

interface LoyaltyResponse {
  balance: number;
  history: LoyaltyEvent[];
}

interface Tier {
  balance: number;
  tier: string;
}

export function Loyalty() {
  const [data, setData] = useState<LoyaltyResponse | null>(null);
  const [tier, setTier] = useState<Tier | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<LoyaltyResponse>("/loyalty").then(setData).catch((e) => setErr(e.message));
    api.get<Tier>("/loyalty/tier").then(setTier).catch(() => undefined);
  }, []);

  return (
    <div>
      <h2>Rewards</h2>
      {err && <p className="err">{err}</p>}
      {data && (
        <div className="card">
          <p className="price">{data.balance} points</p>
          {tier && <p>Tier: <span className="badge">{tier.tier}</span></p>}
        </div>
      )}
      <h3>Points history</h3>
      {data?.history.length === 0 && <p className="muted">No activity yet.</p>}
      <table>
        <tbody>
          {data?.history.map((h) => (
            <tr key={h.id}>
              <td className="price">{h.points > 0 ? `+${h.points}` : h.points}</td>
              <td>{h.reason}</td>
              <td className="muted">{new Date(h.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
