import { useEffect, useState } from "react";
import { api, getToken } from "../api";

interface SummaryRow {
  user_id: number;
  customer: string;
  returns: number;
}
interface DetailRow {
  id: number;
  status: string;
  reason: string;
  qty: number;
  customer: string;
  sku: string;
  order_number: string;
}
interface Report {
  summary: SummaryRow[];
  detail: DetailRow[];
}

export function AdminReport() {
  const [report, setReport] = useState<Report | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<Report>("/admin/report").then(setReport).catch((e) => setErr(e.message));
  }, []);

  async function downloadCsv() {
    const resp = await fetch("/api/admin/report.csv", {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    const text = await resp.text();
    const blob = new Blob([text], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "returns-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (err) return <p className="err">{err}</p>;
  if (!report) return <p>Loading…</p>;

  return (
    <div>
      <h2>Admin — Returns Report</h2>
      <button onClick={downloadCsv}>Download CSV</button>

      <h3>By customer</h3>
      <table>
        <thead>
          <tr>
            <th>Customer</th>
            <th>Returns</th>
          </tr>
        </thead>
        <tbody>
          {report.summary.map((s) => (
            <tr key={s.user_id}>
              <td>{s.customer}</td>
              <td>{s.returns}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Detail</h3>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Order</th>
            <th>Customer</th>
            <th>SKU</th>
            <th>Qty</th>
            <th>Status</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {report.detail.map((d) => (
            <tr key={d.id}>
              <td>{d.id}</td>
              <td>{d.order_number}</td>
              <td>{d.customer}</td>
              <td>{d.sku}</td>
              <td>{d.qty}</td>
              <td>{d.status}</td>
              <td>{d.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
