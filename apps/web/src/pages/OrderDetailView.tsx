import { rupiah } from "../api";
import {
  formatDateTime,
  fulfillmentLabel,
  labelOf,
  marketplaceLabel,
  orderStatusLabel,
  reservationLabel,
} from "../labels";
import { Lot, Order } from "../types";
import { StatusBadge } from "../components/ui";

export function statusTone(status: string): "success" | "warning" | "danger" | "info" | undefined {
  if (status === "COMPLETED" || status === "ALLOCATED" || status === "CONSUMED") return "success";
  if (status === "WAITING_STOCK" || status === "UNPAID" || status === "READY_TO_SHIP") return "warning";
  if (status === "CANCELLED" || status === "INVALID" || status === "RETURNED") return "danger";
  if (status === "SHIPPED") return "info";
  return undefined;
}

export function OrderDetailView({ order, lots }: { order: Order; lots: Lot[] }) {
  const lotCode = new Map(lots.map((lot) => [lot.id, lot.lotCode]));
  return (
    <div>
      <p className="muted" style={{ marginTop: 0 }}>
        {order.buyerName} · {marketplaceLabel[order.channel]} · {formatDateTime(order.orderedAt)}
      </p>
      <div className="page-actions" style={{ marginBottom: 16 }}>
        <StatusBadge tone={statusTone(order.marketplaceStatus)}>{labelOf(orderStatusLabel, order.marketplaceStatus)}</StatusBadge>
        <StatusBadge tone={statusTone(order.fulfillmentStatus)}>{labelOf(fulfillmentLabel, order.fulfillmentStatus)}</StatusBadge>
      </div>
      <div className="kpi-strip" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginBottom: 16 }}>
        <div className="kpi"><span>Omzet</span><strong style={{ fontSize: 18 }}>{rupiah(order.revenue)}</strong></div>
        <div className="kpi"><span>HPP</span><strong style={{ fontSize: 18 }}>{rupiah(order.hpp)}</strong></div>
        <div className="kpi"><span>Laba</span><strong style={{ fontSize: 18 }}>{rupiah(order.profit)}</strong></div>
      </div>
      <div className="section">
        <h2>Item</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Listing</th><th className="num">Qty</th><th className="num">Batal</th><th className="num">Retur</th><th className="num">Harga</th></tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.listingSku}<div className="quiet">{item.listingName}</div></td>
                  <td className="num">{item.qtyOrdered}</td>
                  <td className="num">{item.qtyCancelled}</td>
                  <td className="num">{item.qtyReturnedGood + item.qtyReturnedDamaged}</td>
                  <td className="num">{rupiah(item.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="section">
        <h2>Stock Allocation</h2>
        {order.reservations?.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Lot</th><th>SKU</th><th className="num">Qty</th><th>Status</th><th className="num">Harga beli</th></tr></thead>
              <tbody>
                {order.reservations.map((row) => (
                  <tr key={row.id}>
                    <td>{lotCode.get(row.lotId) ?? row.lotId}</td>
                    <td>{row.productSku}</td>
                    <td className="num">{row.qty}</td>
                    <td>{labelOf(reservationLabel, row.status)}</td>
                    <td className="num">{rupiah(row.unitCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Tidak ada alokasi stok untuk order ini.</p>
        )}
      </div>
      {order.issues?.length ? (
        <div className="section">
          <h2>Masalah terkait</h2>
          <div className="panel">
            {order.issues.map((issue) => (
              <div className="list-row" key={issue.id}>
                <div>
                  <div>{issue.message}</div>
                  <small>{issue.code}</small>
                </div>
                <StatusBadge tone={issue.status === "open" ? "warning" : "success"}>
                  {issue.status === "open" ? "Terbuka" : "Selesai"}
                </StatusBadge>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div className="section">
        <h2>Jejak status</h2>
        {order.events?.length ? (
          <div className="panel">
            {order.events.map((event) => (
              <div className="list-row" key={event.id}>
                <div>
                  <div>{event.message}</div>
                  <small>{event.type}</small>
                </div>
                <small>{formatDateTime(event.occurredAt)}</small>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Belum ada jejak.</p>
        )}
      </div>
    </div>
  );
}
