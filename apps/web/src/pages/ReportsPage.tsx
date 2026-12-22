import { useEffect, useMemo, useState } from "react";
import { api, rupiah } from "../api";
import { EmptyState, ErrorState, PageHeader, SkeletonRows } from "../components/ui";
import { labelOf, marketplaceLabel, movementLabel } from "../labels";
import { Movement, ReportRow } from "../types";

export function ReportsPage() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api<ReportRow[]>("/reports/marketplaces"), api<Movement[]>("/movements")])
      .then(([report, movementRows]) => {
        setRows(report);
        setMovements(movementRows);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat laporan"))
      .finally(() => setLoading(false));
  }, []);

  const maxRevenue = Math.max(1, ...rows.map((row) => row.revenue));
  const movementCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of movements) map.set(row.type, (map.get(row.type) ?? 0) + 1);
    return [...map.entries()];
  }, [movements]);

  return (
    <>
      <PageHeader title="Laporan" description="Perbandingan omzet, HPP, dan laba antar marketplace dari order yang sudah diproyeksikan." />
      {error ? <ErrorState>{error}</ErrorState> : null}
      {loading ? <SkeletonRows /> : null}
      {!loading && !error ? (
        <>
          <div className="table-wrap" style={{ marginBottom: 24 }}>
            <table>
              <thead>
                <tr>
                  <th>Marketplace</th>
                  <th className="num">Order</th>
                  <th className="num">Omzet</th>
                  <th className="num">HPP</th>
                  <th className="num">Laba</th>
                  <th className="num">Menunggu</th>
                  <th className="num">Batal</th>
                  <th className="num">Tidak valid</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.channel}>
                    <td>{marketplaceLabel[row.channel]}</td>
                    <td className="num">{row.orders}</td>
                    <td className="num">{rupiah(row.revenue)}</td>
                    <td className="num">{rupiah(row.hpp)}</td>
                    <td className="num">{rupiah(row.profit)}</td>
                    <td className="num">{row.waiting}</td>
                    <td className="num">{row.cancelled}</td>
                    <td className="num">{row.invalid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 ? <EmptyState>Belum ada data laporan.</EmptyState> : null}
          </div>
          <div className="split">
            <section className="section">
              <h2>Omzet per marketplace</h2>
              <div className="panel bars">
                {rows.map((row) => (
                  <div className="bar-row" key={row.channel}>
                    <span>{marketplaceLabel[row.channel]}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${(row.revenue / maxRevenue) * 100}%` }} />
                    </div>
                    <span className="num">{rupiah(row.revenue)}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="section">
              <h2>Pergerakan stok</h2>
              <div className="panel">
                {movementCounts.map(([type, count]) => (
                  <div className="list-row" key={type}>
                    <span>{labelOf(movementLabel, type)}</span>
                    <strong style={{ fontVariantNumeric: "tabular-nums" }}>{count}</strong>
                  </div>
                ))}
                {movementCounts.length === 0 ? <EmptyState>Belum ada pergerakan stok.</EmptyState> : null}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}
