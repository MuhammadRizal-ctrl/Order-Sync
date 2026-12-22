import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, getToken, rupiah, setToken } from "./api";

type User = { email: string; name: string; role: string };

function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    if (!getToken()) return;
    api<User>("/auth/me").then(setUser).catch(() => setUser(null));
  }, []);
  return user;
}

function Guard({ children }: { children: React.ReactNode }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useUser();
  const links = [
    ["/", "Ringkasan"],
    ["/orders", "Order"],
    ["/stock", "Stok"],
    ["/issues", "Masalah"],
    ["/reports", "Laporan"],
  ];
  return (
    <div className="shell">
      <aside className="nav">
        <h1>Order Sync</h1>
        {links.map(([href, label]) => (
          <Link key={href} to={href} className={location.pathname === href ? "active" : ""}>
            {label}
          </Link>
        ))}
        <p className="muted">{user ? `${user.name} · ${user.role}` : ""}</p>
        <button
          className="secondary"
          onClick={() => {
            setToken(null);
            navigate("/login");
          }}
        >
          Keluar
        </button>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("operator@ordersync.local");
  const [password, setPassword] = useState("Operator123!");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const result = await api<{ token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(result.token);
      navigate("/");
    } catch {
      setError("Login gagal");
    }
  }

  return (
    <form className="card login" onSubmit={onSubmit}>
      <h2>Masuk</h2>
      <label>Email</label>
      <input value={email} onChange={(e) => setEmail(e.target.value)} />
      <label>Kata sandi</label>
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error ? <p className="error">{error}</p> : null}
      <p>
        <button type="submit">Masuk</button>
      </p>
    </form>
  );
}

function DashboardPage() {
  const user = useUser();
  const [data, setData] = useState<any>(null);
  const [message, setMessage] = useState("");
  const canWrite = user?.role === "admin" || user?.role === "operator";

  async function load() {
    setData(await api("/dashboard"));
  }
  useEffect(() => {
    load().catch((error) => setMessage(String(error)));
  }, []);

  async function run(path: string) {
    setMessage("Memproses...");
    try {
      await api(path, { method: "POST" });
      await load();
      setMessage("Selesai");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal");
    }
  }

  return (
    <Layout>
      <h2>Ringkasan operasional</h2>
      <div className="row">
        {canWrite ? <button onClick={() => run("/sync")}>Sinkronkan marketplace</button> : null}
        {canWrite ? (
          <button className="secondary" onClick={() => run("/demo/replay-webhooks")}>
            Putar ulang webhook tes
          </button>
        ) : null}
        <span className="muted">{message}</span>
      </div>
      {data ? (
        <div className="grid" style={{ marginTop: 16 }}>
          <div className="card"><div className="muted">Order</div><strong>{data.orders}</strong></div>
          <div className="card"><div className="muted">Menunggu stok</div><strong>{data.waiting}</strong></div>
          <div className="card"><div className="muted">Masalah terbuka</div><strong>{data.issues}</strong></div>
          <div className="card"><div className="muted">Unit tersedia</div><strong>{data.availableUnits}</strong></div>
        </div>
      ) : null}
    </Layout>
  );
}

function OrdersPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [channel, setChannel] = useState("");
  useEffect(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (channel) params.set("channel", channel);
    api<any[]>(`/orders?${params.toString()}`).then(setRows);
  }, [status, channel]);
  return (
    <Layout>
      <h2>Order</h2>
      <div className="row">
        <select value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="">Semua kanal</option>
          <option value="shopee">Shopee</option>
          <option value="tiktok">TikTok</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua status</option>
          {["UNPAID", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "CANCELLED", "RETURNED", "INVALID"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>
      <table>
        <thead>
          <tr>
            <th>Order</th><th>Pembeli</th><th>Status</th><th>Pemenuhan</th><th>Omzet</th><th>HPP</th><th>Laba</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td><Link to={`/orders/${row.id}`}>{row.channel} {row.externalId}</Link></td>
              <td>{row.buyerName}</td>
              <td><span className="badge">{row.marketplaceStatus}</span></td>
              <td><span className={`badge ${row.fulfillmentStatus === "WAITING_STOCK" ? "warn" : "ok"}`}>{row.fulfillmentStatus}</span></td>
              <td>{rupiah(row.revenue)}</td>
              <td>{rupiah(row.hpp)}</td>
              <td>{rupiah(row.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}

function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<any>(null);
  useEffect(() => {
    if (id) api(`/orders/${id}`).then(setOrder);
  }, [id]);
  if (!order) return <Layout><p>Memuat...</p></Layout>;
  return (
    <Layout>
      <h2>{order.channel} {order.externalId}</h2>
      <p>{order.buyerName} · {order.marketplaceStatus} · {order.fulfillmentStatus}</p>
      <div className="grid">
        <div className="card">Omzet {rupiah(order.revenue)}</div>
        <div className="card">HPP {rupiah(order.hpp)}</div>
        <div className="card">Laba {rupiah(order.profit)}</div>
      </div>
      <h3>Item</h3>
      <table>
        <thead><tr><th>Listing</th><th>Qty</th><th>Batal</th><th>Retur</th><th>Harga</th></tr></thead>
        <tbody>
          {order.items.map((item: any) => (
            <tr key={item.id}>
              <td>{item.listingSku}</td>
              <td>{item.qtyOrdered}</td>
              <td>{item.qtyCancelled}</td>
              <td>{item.qtyReturnedGood + item.qtyReturnedDamaged}</td>
              <td>{rupiah(item.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Jejak</h3>
      <ul>
        {order.events.map((event: any) => (
          <li key={event.id}>{new Date(event.occurredAt).toLocaleString("id-ID")} — {event.message}</li>
        ))}
      </ul>
    </Layout>
  );
}

function StockPage() {
  const [lots, setLots] = useState<any[]>([]);
  useEffect(() => { api<any[]>("/stock").then(setLots); }, []);
  return (
    <Layout>
      <h2>Stok per lot</h2>
      <table>
        <thead><tr><th>Lot</th><th>Gudang</th><th>SKU</th><th>Kedaluwarsa</th><th>On hand</th><th>Reserved</th><th>Tersedia</th></tr></thead>
        <tbody>
          {lots.map((lot) => (
            <tr key={lot.id}>
              <td>{lot.lotCode}</td>
              <td>{lot.warehouse.code}</td>
              <td>{lot.product.sku}</td>
              <td>{String(lot.expiryDate).slice(0, 10)}</td>
              <td>{lot.onHand}</td>
              <td>{lot.reserved}</td>
              <td>{lot.onHand - lot.reserved}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}

function IssuesPage() {
  const user = useUser();
  const [rows, setRows] = useState<any[]>([]);
  const canWrite = user?.role === "admin" || user?.role === "operator";
  async function load() { setRows(await api("/issues")); }
  useEffect(() => { load(); }, []);
  const open = useMemo(() => rows.filter((row) => row.status === "open"), [rows]);
  return (
    <Layout>
      <h2>Masalah</h2>
      <table>
        <thead><tr><th>Kode</th><th>Pesan</th><th>Order</th><th></th></tr></thead>
        <tbody>
          {open.map((row) => (
            <tr key={row.id}>
              <td><span className="badge bad">{row.code}</span></td>
              <td>{row.message}</td>
              <td>{row.externalId}</td>
              <td>{canWrite ? <button onClick={async () => { await api(`/issues/${row.id}/resolve`, { method: "POST" }); await load(); }}>Tandai selesai</button> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}

function ReportsPage() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api<any[]>("/reports/marketplaces").then(setRows); }, []);
  return (
    <Layout>
      <h2>Laporan per marketplace</h2>
      <table>
        <thead><tr><th>Kanal</th><th>Order</th><th>Omzet</th><th>HPP</th><th>Laba</th><th>Menunggu</th><th>Batal</th><th>Tidak valid</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.channel}>
              <td>{row.channel}</td>
              <td>{row.orders}</td>
              <td>{rupiah(row.revenue)}</td>
              <td>{rupiah(row.hpp)}</td>
              <td>{rupiah(row.profit)}</td>
              <td>{row.waiting}</td>
              <td>{row.cancelled}</td>
              <td>{row.invalid}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<Guard><DashboardPage /></Guard>} />
      <Route path="/orders" element={<Guard><OrdersPage /></Guard>} />
      <Route path="/orders/:id" element={<Guard><OrderDetailPage /></Guard>} />
      <Route path="/stock" element={<Guard><StockPage /></Guard>} />
      <Route path="/issues" element={<Guard><IssuesPage /></Guard>} />
      <Route path="/reports" element={<Guard><ReportsPage /></Guard>} />
    </Routes>
  );
}
