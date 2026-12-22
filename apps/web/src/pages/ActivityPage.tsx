import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge } from "../components/ui";
import { formatDateTime, issueCodeLabel, labelOf, marketplaceLabel, movementLabel, orderStatusLabel } from "../labels";
import { Issue, Movement, Order } from "../types";

type ActivityRow = {
  id: string;
  at: string;
  type: string;
  entity: string;
  description: string;
  source: string;
  href?: string;
};

export function ActivityPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api<Order[]>("/orders"), api<Issue[]>("/issues"), api<Movement[]>("/movements")])
      .then(([orderRows, issueRows, movementRows]) => {
        setOrders(orderRows);
        setIssues(issueRows);
        setMovements(movementRows);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat jejak aktivitas"))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo(() => {
    const combined: ActivityRow[] = [
      ...orders.map((order) => ({
        id: `order-${order.id}`,
        at: order.marketplaceUpdatedAt,
        type: "Pembaruan order",
        entity: `${marketplaceLabel[order.channel]} ${order.externalId}`,
        description: `${order.buyerName} · ${labelOf(orderStatusLabel, order.marketplaceStatus)}`,
        source: "Order",
        href: `/orders/${order.id}`,
      })),
      ...movements.map((row) => ({
        id: `move-${row.id}`,
        at: row.occurredAt,
        type: labelOf(movementLabel, row.type),
        entity: row.lotCode,
        description: `${row.reason} · qty ${row.qty} · sisa ${row.onHandAfter}`,
        source: "Stok",
        href: row.orderId ? `/orders/${row.orderId}` : undefined,
      })),
      ...issues.map((issue) => ({
        id: `issue-${issue.id}`,
        at: issue.createdAt,
        type: labelOf(issueCodeLabel, issue.code),
        entity: issue.externalId ?? "Sistem",
        description: issue.message,
        source: "Masalah",
        href: "/issues",
      })),
    ];
    return combined
      .filter((row) => !source || row.source === source)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [orders, issues, movements, source]);

  return (
    <>
      <PageHeader title="Jejak Aktivitas" description="Riwayat operasional dari order, pergerakan stok, dan masalah yang tercatat." />
      <div className="toolbar">
        <select value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">Semua sumber</option>
          <option value="Order">Order</option>
          <option value="Stok">Stok</option>
          <option value="Masalah">Masalah</option>
        </select>
      </div>
      {error ? <ErrorState>{error}</ErrorState> : null}
      {loading ? <SkeletonRows rows={8} /> : null}
      {!loading && !error ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Jenis</th>
                <th>Entitas</th>
                <th>Keterangan</th>
                <th>Sumber</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatDateTime(row.at)}</td>
                  <td>{row.type}</td>
                  <td>{row.href ? <Link to={row.href}>{row.entity}</Link> : row.entity}</td>
                  <td>{row.description}</td>
                  <td><StatusBadge>{row.source}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 ? <EmptyState>Belum ada aktivitas yang tercatat.</EmptyState> : null}
        </div>
      ) : null}
    </>
  );
}
