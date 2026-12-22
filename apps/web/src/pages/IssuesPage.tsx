import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useUser } from "../components/Layout";
import { EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge, Toast } from "../components/ui";
import { canWrite, formatDateTime, issueCodeLabel, labelOf, marketplaceLabel, severityLabel } from "../labels";
import { Issue } from "../types";

export function IssuesPage() {
  const user = useUser();
  const [rows, setRows] = useState<Issue[]>([]);
  const [status, setStatus] = useState("open");
  const [severity, setSeverity] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  async function load() {
    setRows(await api<Issue[]>("/issues"));
  }

  useEffect(() => {
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat masalah"))
      .finally(() => setLoading(false));
  }, []);

  const codes = [...new Set(rows.map((row) => row.code))];
  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (status && row.status !== status) return false;
      if (severity && row.severity !== severity) return false;
      if (code && row.code !== code) return false;
      return true;
    });
  }, [rows, status, severity, code]);

  async function resolve(id: string) {
    try {
      await api(`/issues/${id}/resolve`, { method: "POST" });
      await load();
      setToast("Masalah ditandai selesai");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Gagal menandai selesai");
    }
  }

  return (
    <>
      <PageHeader title="Masalah" description="Isu pemrosesan yang perlu ditinjau operator, diurutkan dari yang terbaru." />
      <div className="toolbar">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua status</option>
          <option value="open">Terbuka</option>
          <option value="resolved">Selesai</option>
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="">Semua tingkat</option>
          <option value="high">Tinggi</option>
          <option value="medium">Sedang</option>
          <option value="low">Rendah</option>
        </select>
        <select value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="">Semua kategori</option>
          {codes.map((item) => (
            <option key={item} value={item}>{labelOf(issueCodeLabel, item)}</option>
          ))}
        </select>
      </div>
      {error ? <ErrorState>{error}</ErrorState> : null}
      {loading ? <SkeletonRows rows={6} /> : null}
      {!loading && !error ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Kategori</th>
                <th>Tingkat</th>
                <th>Keterangan</th>
                <th>Order</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>{formatDateTime(row.createdAt)}</td>
                  <td>
                    {labelOf(issueCodeLabel, row.code)}
                    <div className="quiet">{row.code}</div>
                  </td>
                  <td>
                    <StatusBadge tone={row.severity === "high" ? "danger" : row.severity === "medium" ? "warning" : undefined}>
                      {labelOf(severityLabel, row.severity)}
                    </StatusBadge>
                  </td>
                  <td>{row.message}</td>
                  <td>
                    {row.externalId ?? "—"}
                    <div className="quiet">{row.channel ? marketplaceLabel[row.channel] : ""}</div>
                  </td>
                  <td>
                    <StatusBadge tone={row.status === "open" ? "warning" : "success"}>
                      {row.status === "open" ? "Terbuka" : "Selesai"}
                    </StatusBadge>
                  </td>
                  <td>
                    {canWrite(user?.role) && row.status === "open" ? (
                      <button className="btn" onClick={() => resolve(row.id)}>Tandai selesai</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? <EmptyState>Tidak ada masalah pada filter ini.</EmptyState> : null}
        </div>
      ) : null}
      {toast ? <Toast message={toast} onDone={() => setToast("")} /> : null}
    </>
  );
}
