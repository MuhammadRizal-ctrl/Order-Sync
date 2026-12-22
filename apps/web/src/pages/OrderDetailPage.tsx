import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { ErrorState, PageHeader, SkeletonRows } from "../components/ui";
import { marketplaceLabel } from "../labels";
import { Lot, Order } from "../types";
import { OrderDetailView } from "./OrderDetailView";

export function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [lots, setLots] = useState<Lot[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([api<Order>(`/orders/${id}`), api<Lot[]>("/stock")])
      .then(([detail, stock]) => {
        setOrder(detail);
        setLots(stock);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat order"));
  }, [id]);

  return (
    <>
      <PageHeader
        title={order ? `${marketplaceLabel[order.channel]} ${order.externalId}` : "Detail order"}
        crumb={<Link to="/orders">Order</Link>}
        description="Item, alokasi stok, keuangan, dan jejak status."
      />
      {error ? <ErrorState>{error}</ErrorState> : null}
      {!order && !error ? <SkeletonRows /> : null}
      {order ? <OrderDetailView order={order} lots={lots} /> : null}
    </>
  );
}
