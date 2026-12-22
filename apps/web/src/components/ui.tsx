import { ReactNode, useEffect } from "react";

export function PageHeader({
  title,
  description,
  actions,
  crumb,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  crumb?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        {crumb ? <div className="crumb">{crumb}</div> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function StatusBadge({ children, tone }: { children: ReactNode; tone?: "success" | "warning" | "danger" | "info" }) {
  return <span className={`badge ${tone ?? ""}`}>{children}</span>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function ErrorState({ children }: { children: ReactNode }) {
  return <div className="error-box">{children}</div>;
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="panel" style={{ padding: 14, display: "grid", gap: 10 }}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton" />
      ))}
    </div>
  );
}

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2400);
    return () => window.clearTimeout(timer);
  }, [message, onDone]);
  return <div className="toast">{message}</div>;
}

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={title}>
        <div className="page-head" style={{ marginBottom: 16 }}>
          <h1 style={{ fontSize: 18 }}>{title}</h1>
          <button className="btn ghost" onClick={onClose}>
            Tutup
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}

export function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="pager">
      <span>
        {total} data · halaman {page} dari {Math.max(pages, 1)}
      </span>
      <div className="page-actions">
        <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Sebelumnya
        </button>
        <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Berikutnya
        </button>
      </div>
    </div>
  );
}
