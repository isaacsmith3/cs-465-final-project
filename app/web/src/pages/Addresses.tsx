import { useEffect, useState } from "react";
import { api } from "../api";

interface Address {
  id: number;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal: string;
  is_default: number;
}

const EMPTY = {
  label: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postal: "",
  is_default: false,
};

export function Addresses() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [err, setErr] = useState("");

  function load() {
    api.get<Address[]>("/addresses").then(setAddresses).catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      if (editingId != null) {
        await api.put(`/addresses/${editingId}`, form);
      } else {
        await api.post("/addresses", form);
      }
      setForm({ ...EMPTY });
      setEditingId(null);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  function edit(a: Address) {
    setEditingId(a.id);
    setForm({
      label: a.label,
      line1: a.line1,
      line2: a.line2 ?? "",
      city: a.city,
      state: a.state,
      postal: a.postal,
      is_default: !!a.is_default,
    });
  }

  async function remove(id: number) {
    setErr("");
    try {
      await api.del(`/addresses/${id}`);
      if (editingId === id) {
        setEditingId(null);
        setForm({ ...EMPTY });
      }
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <h2>Saved Addresses</h2>
      {err && <p className="err">{err}</p>}

      {addresses.map((a) => (
        <div className="card" key={a.id}>
          <strong>{a.label}</strong> {a.is_default ? <span className="badge">default</span> : null}
          <div className="muted">
            {a.line1}
            {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.postal}
          </div>
          <button onClick={() => edit(a)}>Edit</button>{" "}
          <button onClick={() => remove(a.id)}>Delete</button>
        </div>
      ))}

      <div className="card">
        <h3>{editingId != null ? "Edit address" : "Add address"}</h3>
        <form onSubmit={submit}>
          <label>Label</label>
          <input value={form.label} onChange={(e) => set("label", e.target.value)} />
          <label>Address line 1</label>
          <input value={form.line1} onChange={(e) => set("line1", e.target.value)} />
          <label>Address line 2</label>
          <input value={form.line2} onChange={(e) => set("line2", e.target.value)} />
          <label>City</label>
          <input value={form.city} onChange={(e) => set("city", e.target.value)} />
          <label>State</label>
          <input value={form.state} onChange={(e) => set("state", e.target.value)} />
          <label>Postal code</label>
          <input value={form.postal} onChange={(e) => set("postal", e.target.value)} />
          <label>
            <input
              type="checkbox"
              checked={form.is_default}
              onChange={(e) => set("is_default", e.target.checked)}
            />{" "}
            Set as default
          </label>
          <button type="submit">{editingId != null ? "Save" : "Add"}</button>
          {editingId != null && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({ ...EMPTY });
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
