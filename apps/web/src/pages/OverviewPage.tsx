import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useUser } from "../components/Layout";
import { EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge, Toast } from "../components/ui";
import {
  canWrite,
  formatDateTime,
  fulfillmentLabel,
  issueCodeLabel,
  labelOf,
  marketplaceLabel,
  movementLabel,
  orderStatusLabel,
} from "../labels";
import { DashboardData, Issue, Movement, Order } from "../types";
import { statusTone } from "./OrderDetailView";

export function OverviewPage() {
  const user = useUser();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [dash, orderRows, issueRows, movementRows] = await Promise.all([
      api<DashboardData>("/dashboard"),
      api<Order[]>("/orders"),
      api<Issue[]>("/issues"),
      api<Movement[]>("/movements"),
    ]);
    setDashboard(dash);
    setOrders(orderRows);
    setIssues(issueRows);
    setMovements(movementRows);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat ringkasan"));
  }, []);

  const waiting = orders.filter((order) => order.fulfillmentStatus === "WAITING_STOCK");
  const invalid = orders.filter((order) => order.marketplaceStatus === "INVALID");
  const openIssues = issues.filter((issue) => issue.status === "open");
  const syncFailures = dashboard?.sync.filter((row) => row.lastError) ?? [];
  const statusCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders) map.set(order.marketplaceStatus, (map.get(order.marketplaceStatus) ?? 0) + 1);
    return [...map.entries()];
  }, [orders]);
  const channelCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders) map.set(order.channel, (map.get(order.channel) ?? 0) + 1);
    return [...map.entries()];
  }, [orders]);
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.marketplaceUpdatedAt).getTime() - new Date(a.marketplaceUpdatedAt).getTime())
    .slice(0, 6);

  async function run(path: string, ok: string) {
    setBusy(true);
    try {
      await api(path, { method: "POST" });
      await load();
      setToast(ok);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Aksi gagal");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Ringkasan"
        description="Kondisi operasi saat ini dan hal yang perlu ditangani."
        actions={
          canWrite(user?.role) ? (
            <>
              <button className="btn primary" disabled={busy} onClick={() => run("/sync", "Sinkronisasi selesai")}>
                Sinkronkan marketplace
              </button>
              <button className="btn" disabled={busy} onClick={() => run("/demo/replay-webhooks", "Webhook tes diputar ulang")}>
                Putar ulang webhook tes
              </button>
            </>
          ) : null
        }
      />
      {error ? <ErrorState>{error}</ErrorState> : null}
      {!dashboard && !error ? <SkeletonRows /> : null}
      {dashboard ? (
        <>
          <div className="kpi-strip">
            <div className="kpi"><span>Total order</span><strong>{dashboard.orders}</strong></div>
            <div className="kpi"><span>Menunggu stok</span><strong>{dashboard.waiting}</strong></div>
            <div className="kpi"><span>Masalah terbuka</span><strong>{dashboard.issues}</strong></div>
            <div className="kpi"><span>Unit tersedia</span><strong>{dashboard.availableUnits}</strong></div>
          </div>
          <div className="split">
            <section className="section">
              <h2>Perlu perhatian</h2>
              <div className="panel">
                {waiting.length === 0 && invalid.length === 0 && openIssues.length === 0 && syncFailures.length === 0 ? (
                  <EmptyState>Tidak ada antrean yang perlu ditangani.</EmptyState>
                ) : null}
                {syncFailures.map((row) => (
                  <Link className="list-row" key={row.channel} to="/integrasi">
                    <div>
                      <div>Sync {marketplaceLabel[row.channel]} gagal</div>
                      <small>{row.lastError}</small>
                    </div>
                    <StatusBadge tone="danger">Gagal</StatusBadge>
                  </Link>
                ))}
                {waiting.map((order) => (
                  <Link className="list-row" key={order.id} to={`/orders/${order.id}`}>
                    <div>
                      <div>{order.externalId}</div>
                      <small>{marketplaceLabel[order.channel]} · {order.buyerName}</small>
                    </div>
                    <StatusBadge tone="warning">{labelOf(fulfillmentLabel, order.fulfillmentStatus)}</StatusBadge>
                  </Link>
                ))}
                {invalid.map((order) => (
                  <Link className="list-row" key={`invalid-${order.id}`} to={`/orders/${order.id}`}>
                    <div>
                      <div>{order.externalId}</div>
                      <small>Order tidak valid</small>
                    </div>
                    <StatusBadge tone="danger">Tidak valid</StatusBadge>
                  </Link>
                ))}
                {openIssues.slice(0, 5).map((issue) => (
                  <Link className="list-row" key={issue.id} to="/issues">
                    <div>
                      <div>{issue.message}</div>
                      <small>{issue.externalId ?? "Tanpa order"}</small>
                    </div>
                    <StatusBadge tone={issue.severity === "high" ? "danger" : "warning"}>
                      {labelOf(issueCodeLabel, issue.code)}
                    </StatusBadge>
                  </Link>
                ))}
              </div>
            </section>
            <section className="section">
              <h2>Integrasi Marketplace</h2>
              <div className="panel">
                {(dashboard.sync.length
                  ? dashboard.sync
                  : [
                      { channel: "shopee" as const, lastSuccessAt: null, lastError: null, cursor: "" },
                      { channel: "tiktok" as const, lastSuccessAt: null, lastError: null, cursor: "" },
                    ]
                ).map((row) => (
                  <div className="list-row" key={row.channel}>
                    <div>
                      <div>{marketplaceLabel[row.channel]}</div>
                      <small>
                        {row.lastError
                          ? row.lastError
                          : row.lastSuccessAt
                            ? `Sync terakhir ${formatDateTime(row.lastSuccessAt)}`
                            : "Belum pernah sync"}
                      </small>
                    </div>
                    <StatusBadge tone={row.lastError ? "danger" : row.lastSuccessAt ? "success" : undefined}>
                      {row.lastError ? "Gagal" : row.lastSuccessAt ? "Sync berhasil" : "Belum sync"}
                    </StatusBadge>
                  </div>
                ))}
              </div>
              <h2 style={{ marginTop: 20 }}>Distribusi order</h2>
              <div className="panel">
                {channelCounts.map(([channel, count]) => (
                  <div className="list-row" key={channel}>
                    <span>{marketplaceLabel[channel]}</span>
                    <strong style={{ fontVariantNumeric: "tabular-nums" }}>{count}</strong>
                  </div>
                ))}
                {statusCounts.map(([status, count]) => (
                  <div className="list-row" key={status}>
                    <StatusBadge tone={statusTone(status)}>{labelOf(orderStatusLabel, status)}</StatusBadge>
                    <strong style={{ fontVariantNumeric: "tabular-nums" }}>{count}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="split">
            <section className="section">
              <h2>Pembaruan order terbaru</h2>
              <div className="panel">
                {recentOrders.map((order) => (
                  <Link className="list-row" key={order.id} to={`/orders/${order.id}`}>
                    <div>
                      <div>{marketplaceLabel[order.channel]} {order.externalId}</div>
                      <small>{order.buyerName} · {labelOf(orderStatusLabel, order.marketplaceStatus)}</small>
                    </div>
                    <small>{formatDateTime(order.marketplaceUpdatedAt)}</small>
                  </Link>
                ))}
                {recentOrders.length === 0 ? <EmptyState>Belum ada order.</EmptyState> : null}
              </div>
            </section>
            <section className="section">
              <h2>Aktivitas stok terbaru</h2>
              <div className="panel">
                {movements.slice(0, 8).map((row) => (
                  <div className="list-row" key={row.id}>
                    <div>
                      <div>{row.reason}</div>
                      <small>{row.lotCode} · {labelOf(movementLabel, row.type)}</small>
                    </div>
                    <small>{formatDateTime(row.occurredAt)}</small>
                  </div>
                ))}
                {movements.length === 0 ? <EmptyState>Belum ada pergerakan stok.</EmptyState> : null}
              </div>
            </section>
          </div>
        </>
      ) : null}
      {toast ? <Toast message={toast} onDone={() => setToast("")} /> : null}
    </>
  );
}
