import { useEffect, useState } from "react";
import { api } from "../api";
import { useUser } from "../components/Layout";
import { ErrorState, PageHeader, SkeletonRows, StatusBadge, Toast } from "../components/ui";
import { canWrite, formatDateTime, marketplaceLabel } from "../labels";
import { DashboardData, SyncState } from "../types";

const fallback: SyncState[] = [
  { channel: "shopee", cursor: "", lastSuccessAt: null, lastError: null },
  { channel: "tiktok", cursor: "", lastSuccessAt: null, lastError: null },
];

export function IntegrationPage() {
  const user = useUser();
  const [sync, setSync] = useState<SyncState[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  async function load() {
    const dashboard = await api<DashboardData>("/dashboard");
    setSync(dashboard.sync.length ? dashboard.sync : fallback);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat status integrasi"));
  }, []);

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
        title="Integrasi Marketplace"
        description="Status sinkronisasi Shopee dan TikTok Shop berdasarkan hasil terakhir di sistem."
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
      {!sync && !error ? <SkeletonRows rows={2} /> : null}
      {sync ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Marketplace</th>
                <th>Hasil terakhir</th>
                <th>Sync terakhir</th>
                <th>Cursor</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {sync.map((row) => (
                <tr key={row.channel}>
                  <td>{marketplaceLabel[row.channel]}</td>
                  <td>
                    <StatusBadge tone={row.lastError ? "danger" : row.lastSuccessAt ? "success" : undefined}>
                      {row.lastError ? "Gagal" : row.lastSuccessAt ? "Sync berhasil" : "Belum sync"}
                    </StatusBadge>
                  </td>
                  <td>{formatDateTime(row.lastSuccessAt)}</td>
                  <td className="quiet">{row.cursor || "—"}</td>
                  <td>{row.lastError ?? "Tidak ada error terakhir."}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="quiet" style={{ marginTop: 16 }}>
        Halaman ini hanya menampilkan jejak sync yang tersimpan. Status koneksi langsung ke marketplace tidak tersedia di API.
      </p>
      {toast ? <Toast message={toast} onDone={() => setToast("")} /> : null}
    </>
  );
}
