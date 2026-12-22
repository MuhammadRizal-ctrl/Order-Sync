export const marketplaceLabel: Record<string, string> = {
  shopee: "Shopee",
  tiktok: "TikTok Shop",
};

export const orderStatusLabel: Record<string, string> = {
  UNPAID: "Belum dibayar",
  READY_TO_SHIP: "Siap dikirim",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  RETURNED: "Diretur",
  INVALID: "Tidak valid",
};

export const fulfillmentLabel: Record<string, string> = {
  NONE: "Tidak menahan stok",
  WAITING_STOCK: "Menunggu stok",
  ALLOCATED: "Stok dialokasi",
  CONSUMED: "Stok terpakai",
  RELEASED: "Stok dilepas",
};

export const reservationLabel: Record<string, string> = {
  held: "Ditahan",
  consumed: "Terpakai",
  returned_good: "Retur baik",
  written_off: "Rusak",
};

export const issueCodeLabel: Record<string, string> = {
  INVALID_ORDER: "Data tidak valid",
  UNKNOWN_ORDER: "Order tidak dikenal",
  BAD_SIGNATURE: "Webhook ditolak",
  REJECTED_EVENT: "Kejadian ditolak",
  WAITING_STOCK: "Stok tidak cukup",
  ILLEGAL_TRANSITION: "Perubahan status ditolak",
  STALE_EVENT: "Kejadian usang",
  TOTAL_MISMATCH: "Total tidak cocok",
  RETURN_QTY_EXCEEDED: "Retur melebihi jumlah",
  CANCEL_QTY_EXCEEDED: "Pembatalan melebihi jumlah",
  UNKNOWN_STATUS: "Status tidak dikenal",
  UNKNOWN_WEBHOOK: "Webhook tidak dikenal",
  INVALID_ITEM_CANCEL: "Pembatalan item tidak valid",
  INVALID_RETURN: "Retur tidak valid",
  ILLEGAL_RETURN: "Retur ditolak",
};

export const severityLabel: Record<string, string> = {
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
};

export const movementLabel: Record<string, string> = {
  RESERVE: "Reservasi",
  CONSUME: "Pengeluaran",
  RETURN_GOOD: "Retur baik",
};

export const roleLabel: Record<string, string> = {
  admin: "Admin",
  operator: "Operator",
  viewer: "Viewer",
};

export function labelOf(map: Record<string, string>, key: string) {
  return map[key] ?? key;
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function canWrite(role?: string) {
  return role === "admin" || role === "operator";
}
