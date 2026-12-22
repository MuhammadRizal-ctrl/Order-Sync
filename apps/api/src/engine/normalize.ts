import { mapShopeeStatus, mapTiktokStatus } from "./status";
import { CanonicalItem, CanonicalOrderSnapshot, Channel } from "./types";

function mergeItems(items: CanonicalItem[]): CanonicalItem[] {
  const map = new Map<string, CanonicalItem>();
  for (const item of items) {
    const prev = map.get(item.listingSku);
    if (!prev) {
      map.set(item.listingSku, { ...item });
    } else {
      prev.qty += item.qty;
    }
  }
  return [...map.values()];
}

export function normalizeShopeeOrder(raw: any): CanonicalOrderSnapshot | { error: string; externalId?: string } {
  const externalId = String(raw?.order_sn ?? "");
  const status = mapShopeeStatus(String(raw?.order_status ?? ""));
  if (!externalId) return { error: "order_sn kosong" };
  if (!status) return { error: `status Shopee tidak dikenal: ${raw?.order_status}`, externalId };
  const items = mergeItems(
    (raw.item_list ?? []).map((item: any) => ({
      listingSku: String(item.item_sku ?? ""),
      qty: Number(item.model_quantity_purchased ?? 0),
      unitPrice: Number(item.model_discounted_price ?? 0),
    })),
  );
  return {
    channel: "shopee",
    externalId,
    buyerName: String(raw.buyer_username ?? ""),
    status,
    rawStatus: String(raw.order_status),
    items,
    marketplaceTotal: Number(raw.total_amount ?? 0),
    orderedAt: new Date(Number(raw.create_time) * 1000),
    updatedAt: new Date(Number(raw.update_time) * 1000),
  };
}

export function normalizeTiktokOrder(raw: any): CanonicalOrderSnapshot | { error: string; externalId?: string } {
  const externalId = String(raw?.id ?? "");
  const status = mapTiktokStatus(String(raw?.status ?? ""));
  if (!externalId) return { error: "id kosong" };
  if (!status) return { error: `status TikTok tidak dikenal: ${raw?.status}`, externalId };
  const items = mergeItems(
    (raw.line_items ?? []).map((item: any) => ({
      listingSku: String(item.seller_sku ?? ""),
      qty: Number(item.quantity ?? 0),
      unitPrice: Number(item.sale_price ?? 0),
    })),
  );
  return {
    channel: "tiktok",
    externalId,
    buyerName: String(raw.recipient_name ?? ""),
    status,
    rawStatus: String(raw.status),
    items,
    marketplaceTotal: Number(raw?.payment?.total_amount ?? 0),
    orderedAt: new Date(String(raw.create_time)),
    updatedAt: new Date(String(raw.update_time)),
  };
}

export function orderKey(channel: Channel, externalId: string): string {
  return `${channel}:${externalId}`;
}
