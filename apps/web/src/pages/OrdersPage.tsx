import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, rupiah } from "../api";
import { Drawer, EmptyState, ErrorState, PageHeader, Pager, SkeletonRows, StatusBadge } from "../components/ui";
import { formatDateTime, fulfillmentLabel, labelOf, marketplaceLabel, orderStatusLabel } from "../labels";
import { Lot, Order } from "../types";
import { OrderDetailView, statusTone } from "./OrderDetailView";

const PAGE_SIZE = 10;

export function OrdersPage() {
  const [rows, setRows] = useState<Order[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [status, setStatus] = useState("");
  const [channel, setChannel] = useState("");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (channel) params.set("channel", channel);
    setLoading(true);
    Promise.all([api<Order[]>(`/orders?${params.toString()}`), api<Lot[]>("/stock")])
      .then(([orders, stock]) => {
        setRows(orders);
        setLots(stock);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat order"))
      .finally(() => setLoading(false));
  }, [status, channel]);

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      const hay = `${row.externalId} ${row.buyerName} ${row.channel}`.toLowerCase();
      if (query && !hay.includes(query.toLowerCase())) return false;
      const day = row.orderedAt.slice(0, 10);
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    });
  }, [rows, query, from, to]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function openOrder(id: string) {
    try {
      const detail = await api<Order>(`/orders/${id}`);
      setSelected(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat detail order");
    }
  }

  return (
    <>
      <PageHeader title="Order" description="Pantau order Shopee dan TikTok Shop dalam satu daftar." />
      <div className="toolbar">
        <input placeholder="Cari ID order atau pembeli" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
        <select value={channel} onChange={(e) => { setChannel(e.target.value); setPage(1); }}>
          <option value="">Semua marketplace</option>
          <option value="shopee">Shopee</option>
          <option value="tiktok">TikTok Shop</option>
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Semua status</option>
          {Object.entries(orderStatusLabel).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
      </div>
      {error ? <ErrorState>{error}</ErrorState> : null}
      {loading ? <SkeletonRows rows={8} /> : null}
      {!loading && !error ? (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th><th>Marketplace</th><th>Pembeli</th><th>Tanggal</th>
                  <th className="num">Omzet</th><th>Status</th><th>Pemenuhan</th><th></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id} className="clickable" onClick={() => openOrder(row.id)}>
                    <td>{row.externalId}</td>
                    <td>{marketplaceLabel[row.channel]}</td>
                    <td>{row.buyerName}</td>
                    <td>{formatDateTime(row.orderedAt)}</td>
                    <td className="num">{rupiah(row.revenue)}</td>
                    <td><StatusBadge tone={statusTone(row.marketplaceStatus)}>{labelOf(orderStatusLabel, row.marketplaceStatus)}</StatusBadge></td>
                    <td><StatusBadge tone={statusTone(row.fulfillmentStatus)}>{labelOf(fulfillmentLabel, row.fulfillmentStatus)}</StatusBadge></td>
                    <td><Link to={`/orders/${row.id}`} onClick={(event) => event.stopPropagation()}>Detail</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 ? <EmptyState>Tidak ada order yang cocok dengan filter.</EmptyState> : null}
          </div>
          <Pager page={page} pages={pages} total={filtered.length} onPage={setPage} />
        </>
      ) : null}
      {selected ? (
        <Drawer title={`${marketplaceLabel[selected.channel]} ${selected.externalId}`} onClose={() => setSelected(null)}>
          <OrderDetailView order={selected} lots={lots} />
        </Drawer>
      ) : null}
    </>
  );
}
