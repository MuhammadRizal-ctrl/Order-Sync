import { useEffect, useMemo, useState } from "react";
import { api, rupiah } from "../api";
import { EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge } from "../components/ui";
import { formatDate } from "../labels";
import { Lot } from "../types";

function lotTone(lot: Lot): { label: string; tone?: "success" | "warning" | "danger" } {
  const today = new Date().toISOString().slice(0, 10);
  const expiry = String(lot.expiryDate).slice(0, 10);
  const available = lot.onHand - lot.reserved;
  if (expiry < today) return { label: "Kedaluwarsa", tone: "danger" };
  const soon = new Date();
  soon.setDate(soon.getDate() + 60);
  if (expiry <= soon.toISOString().slice(0, 10)) return { label: "Segera kedaluwarsa", tone: "warning" };
  if (available <= 0) return { label: "Habis", tone: "danger" };
  if (available <= 2) return { label: "Stok rendah", tone: "warning" };
  return { label: "Tersedia", tone: "success" };
}

export function InventoryPage() {
  const [lots, setLots] = useState<Lot[]>([]);
  const [query, setQuery] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [openSku, setOpenSku] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<Lot[]>("/stock")
      .then(setLots)
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat stok"))
      .finally(() => setLoading(false));
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, Lot[]>();
    for (const lot of lots) {
      const hay = `${lot.product.sku} ${lot.product.name} ${lot.lotCode}`.toLowerCase();
      if (query && !hay.includes(query.toLowerCase())) continue;
      if (warehouse && lot.warehouse.code !== warehouse) continue;
      map.set(lot.product.sku, [...(map.get(lot.product.sku) ?? []), lot]);
    }
    return [...map.entries()];
  }, [lots, query, warehouse]);

  const warehouses = [...new Set(lots.map((lot) => lot.warehouse.code))];

  return (
    <>
      <PageHeader title="Inventori" description="Stok per SKU dan lot, termasuk reservasi, kedaluwarsa, dan harga beli." />
      <div className="toolbar">
        <input placeholder="Cari SKU atau lot" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
          <option value="">Semua gudang</option>
          {warehouses.map((code) => <option key={code}>{code}</option>)}
        </select>
      </div>
      {error ? <ErrorState>{error}</ErrorState> : null}
      {loading ? <SkeletonRows /> : null}
      {!loading && groups.length === 0 ? <EmptyState>Tidak ada lot yang cocok.</EmptyState> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>SKU</th><th>Produk</th><th className="num">Tersedia</th><th className="num">Ditahan</th><th className="num">Lot</th><th></th></tr>
          </thead>
          <tbody>
            {groups.map(([sku, rows]) => {
              const available = rows.reduce((sum, lot) => sum + (lot.onHand - lot.reserved), 0);
              const reserved = rows.reduce((sum, lot) => sum + lot.reserved, 0);
              return (
                <FragmentRow
                  key={sku}
                  sku={sku}
                  name={rows[0].product.name}
                  available={available}
                  reserved={reserved}
                  lots={rows}
                  open={openSku === sku}
                  onToggle={() => setOpenSku(openSku === sku ? null : sku)}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FragmentRow({
  sku, name, available, reserved, lots, open, onToggle,
}: {
  sku: string; name: string; available: number; reserved: number; lots: Lot[]; open: boolean; onToggle: () => void;
}) {
  return (
    <>
      <tr className="clickable" onClick={onToggle}>
        <td>{sku}</td>
        <td>{name}</td>
        <td className="num">{available}</td>
        <td className="num">{reserved}</td>
        <td className="num">{lots.length}</td>
        <td>{open ? "Tutup lot" : "Lihat lot"}</td>
      </tr>
      {open
        ? lots.map((lot) => {
            const state = lotTone(lot);
            return (
              <tr key={lot.id}>
                <td className="quiet">{lot.lotCode}</td>
                <td>{lot.warehouse.code}</td>
                <td className="num">{lot.onHand - lot.reserved}</td>
                <td className="num">{lot.reserved}</td>
                <td>
                  <div>{formatDate(lot.expiryDate)}</div>
                  <div className="quiet">{rupiah(lot.unitCost)}</div>
                </td>
                <td><StatusBadge tone={state.tone}>{state.label}</StatusBadge></td>
              </tr>
            );
          })
        : null}
    </>
  );
}
