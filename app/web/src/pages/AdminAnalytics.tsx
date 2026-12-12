import { useEffect, useState } from "react";
import { api } from "../api";

interface Summary {
  sales: { orders: number; units_sold: number; gross_revenue: number };
  returns: {
    total: number;
    by_status: Array<{ status: string; count: number }>;
    refunded_value: number;
    return_rate: number;
  };
}

interface TopReturned {
  sku: string;
  name: string;
  returned_units: number;
  return_count: number;
}

interface LowStock {
  sku: string;
  name: string;
  stock: number;
}

export function AdminAnalytics() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [topReturned, setTopReturned] = useState<TopReturned[]>([]);
  const [lowStock, setLowStock] = useState<LowStock[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<Summary>("/analytics/summary").then(setSummary).catch((e) => setErr(e.message));
    api.get<TopReturned[]>("/analytics/top-returned").then(setTopReturned).catch(() => undefined);
    api.get<LowStock[]>("/analytics/low-stock").then(setLowStock).catch(() => undefined);
  }, []);

  return (
    <div>
      <h2>Store Analytics</h2>
      {err && <p className="err">{err}</p>}

      {summary && (
        <div className="card">
          <h3>Sales</h3>
          <p>Orders: {summary.sales.orders}</p>
          <p>Units sold: {summary.sales.units_sold}</p>
          <p className="price">Gross revenue: ${summary.sales.gross_revenue.toFixed(2)}</p>
          <h3>Returns</h3>
          <p>Total returns: {summary.returns.total}</p>
          <p>Return rate: {(summary.returns.return_rate * 100).toFixed(1)}%</p>
          <p className="price">Refunded value: ${summary.returns.refunded_value.toFixed(2)}</p>
          <table>
            <tbody>
              {summary.returns.by_status.map((s) => (
                <tr key={s.status}>
                  <td>{s.status}</td>
                  <td>{s.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h3>Most returned products</h3>
        <table>
          <tbody>
            {topReturned.map((t) => (
              <tr key={t.sku}>
                <td>{t.sku}</td>
                <td>{t.name}</td>
                <td>{t.returned_units} units</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Low stock</h3>
        <table>
          <tbody>
            {lowStock.map((l) => (
              <tr key={l.sku}>
                <td>{l.sku}</td>
                <td>{l.name}</td>
                <td className={l.stock === 0 ? "err" : "muted"}>{l.stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
