import { canTransition, mapShopeeStatus, mapTiktokStatus, needsStock, remainingQty } from "./status";
import { CanonicalOrderSnapshot, FoldedItem, FoldedOrder, ListingMap } from "./types";

export type TimelineEvent =
  | { kind: "snapshot"; at: Date; snapshot: CanonicalOrderSnapshot }
  | { kind: "webhook"; at: Date; eventId: string; body: any };

function itemsTotal(items: Array<{ qty: number; unitPrice: number }>): number {
  return items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
}

function validateSnapshot(snapshot: CanonicalOrderSnapshot, listings: ListingMap): string | null {
  if (!snapshot.items.length) return "Order tidak punya item";
  for (const item of snapshot.items) {
    if (!item.listingSku) return "SKU listing kosong";
    if (!Number.isFinite(item.qty) || item.qty <= 0) return `Qty tidak valid untuk ${item.listingSku}`;
    if (!listings[item.listingSku]) return `Listing tidak dikenal: ${item.listingSku}`;
  }
  return null;
}

function toFoldedItems(snapshot: CanonicalOrderSnapshot, listings: ListingMap): FoldedItem[] {
  return snapshot.items.map((item) => ({
    listingSku: item.listingSku,
    listingName: listings[item.listingSku]?.name ?? item.listingSku,
    qtyOrdered: item.qty,
    qtyCancelled: 0,
    qtyReturnedGood: 0,
    qtyReturnedDamaged: 0,
    unitPrice: item.unitPrice,
    components: listings[item.listingSku]?.components ?? [],
  }));
}

export function foldOrder(
  channel: FoldedOrder["channel"],
  externalId: string,
  events: TimelineEvent[],
  listings: ListingMap,
): FoldedOrder | null {
  const snapshots = events
    .filter((event): event is Extract<TimelineEvent, { kind: "snapshot" }> => event.kind === "snapshot")
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const webhooks = events
    .filter((event): event is Extract<TimelineEvent, { kind: "webhook" }> => event.kind === "webhook")
    .sort((a, b) => a.at.getTime() - b.at.getTime() || a.eventId.localeCompare(b.eventId));

  let order: FoldedOrder | null = null;
  for (const event of snapshots) {
    order = applySnapshot(order, event.snapshot, listings);
  }
  if (!order) return null;
  for (const event of webhooks) {
    order = applyWebhook(order, event.body, event.at, event.eventId);
  }

  if (!order) return null;
  order.channel = channel;
  order.externalId = externalId;
  return order;
}

function applySnapshot(
  current: FoldedOrder | null,
  snapshot: CanonicalOrderSnapshot,
  listings: ListingMap,
): FoldedOrder {
  const invalidReason = validateSnapshot(snapshot, listings);
  const total = itemsTotal(snapshot.items);

  if (!current) {
    const order: FoldedOrder = {
      channel: snapshot.channel,
      externalId: snapshot.externalId,
      buyerName: snapshot.buyerName,
      marketplaceStatus: invalidReason ? "INVALID" : snapshot.status,
      items: invalidReason ? [] : toFoldedItems(snapshot, listings),
      marketplaceTotal: snapshot.marketplaceTotal,
      itemsTotal: total,
      orderedAt: snapshot.orderedAt,
      marketplaceUpdatedAt: snapshot.updatedAt,
      lastAppliedAt: snapshot.updatedAt,
      stockNeededAt: !invalidReason && needsStock(snapshot.status) ? snapshot.updatedAt : null,
      invalidReason,
      history: [
        {
          type: "snapshot",
          message: invalidReason
            ? `Snapshot ditolak: ${invalidReason}`
            : `Order dibuat dari sync dengan status ${snapshot.status}`,
          occurredAt: snapshot.updatedAt,
          payload: snapshot,
        },
      ],
      issues: [],
    };
    if (invalidReason) {
      order.issues.push({ code: "INVALID_ORDER", severity: "high", message: invalidReason, details: snapshot });
    } else if (snapshot.marketplaceTotal !== total) {
      order.issues.push({
        code: "TOTAL_MISMATCH",
        severity: "medium",
        message: `Total marketplace ${snapshot.marketplaceTotal} tidak sama dengan jumlah baris ${total}`,
      });
    }
    return order;
  }

  if (snapshot.updatedAt.getTime() < current.lastAppliedAt.getTime()) {
    current.history.push({
      type: "stale_snapshot",
      message: `Snapshot ${snapshot.status} diabaikan karena lebih lama dari versi order`,
      occurredAt: snapshot.updatedAt,
    });
    current.issues.push({
      code: "STALE_EVENT",
      severity: "low",
      message: `Snapshot usang ${snapshot.rawStatus} diabaikan`,
    });
    return current;
  }

  if (current.marketplaceStatus === "INVALID") {
    current.history.push({
      type: "snapshot_ignored",
      message: "Snapshot berikutnya diabaikan karena order sudah tidak valid",
      occurredAt: snapshot.updatedAt,
    });
    return current;
  }

  if (invalidReason) {
    current.history.push({
      type: "invalid_snapshot",
      message: invalidReason,
      occurredAt: snapshot.updatedAt,
    });
    current.issues.push({ code: "INVALID_ORDER", severity: "high", message: invalidReason });
    return current;
  }

  if (!canTransition(current.marketplaceStatus, snapshot.status)) {
    current.history.push({
      type: "illegal_transition",
      message: `Transisi ${current.marketplaceStatus} -> ${snapshot.status} ditolak`,
      occurredAt: snapshot.updatedAt,
    });
    current.issues.push({
      code: "ILLEGAL_TRANSITION",
      severity: "medium",
      message: `Transisi ${current.marketplaceStatus} ke ${snapshot.status} ditolak`,
    });
    current.lastAppliedAt = snapshot.updatedAt;
    current.marketplaceUpdatedAt = snapshot.updatedAt;
    return current;
  }

  current.buyerName = snapshot.buyerName || current.buyerName;
  current.marketplaceStatus = snapshot.status;
  current.marketplaceTotal = snapshot.marketplaceTotal;
  current.itemsTotal = total;
  current.marketplaceUpdatedAt = snapshot.updatedAt;
  current.lastAppliedAt = snapshot.updatedAt;
  if (!current.stockNeededAt && needsStock(snapshot.status)) {
    current.stockNeededAt = snapshot.updatedAt;
  }
  if (snapshot.marketplaceTotal !== total) {
    current.issues.push({
      code: "TOTAL_MISMATCH",
      severity: "medium",
      message: `Total marketplace ${snapshot.marketplaceTotal} tidak sama dengan jumlah baris ${total}`,
    });
  }
  current.history.push({
    type: "status",
    message: `Status menjadi ${snapshot.status} dari sync`,
    occurredAt: snapshot.updatedAt,
  });
  return current;
}

function applyWebhook(order: FoldedOrder, body: any, at: Date, eventId: string): FoldedOrder {
  if (order.marketplaceStatus === "INVALID") {
    order.history.push({
      type: "webhook_ignored",
      message: `Webhook ${eventId} diabaikan karena order tidak valid`,
      occurredAt: at,
    });
    return order;
  }

  if (at.getTime() < order.lastAppliedAt.getTime() && body.type === "order.status_changed") {
    order.history.push({
      type: "stale_webhook",
      message: `Webhook ${eventId} diabaikan karena lebih lama dari versi order`,
      occurredAt: at,
    });
    order.issues.push({
      code: "STALE_EVENT",
      severity: "low",
      message: `Webhook ${eventId} usang diabaikan`,
    });
    return order;
  }

  if (body.type === "order.status_changed") {
    const next = mapWebhookStatus(order.channel, String(body.status ?? ""));
    if (!next) {
      order.issues.push({
        code: "UNKNOWN_STATUS",
        severity: "medium",
        message: `Status webhook tidak dikenal: ${body.status}`,
      });
      return order;
    }
    if (!canTransition(order.marketplaceStatus, next)) {
      order.history.push({
        type: "illegal_transition",
        message: `Webhook ${eventId}: transisi ${order.marketplaceStatus} -> ${next} ditolak`,
        occurredAt: at,
      });
      order.issues.push({
        code: "ILLEGAL_TRANSITION",
        severity: "medium",
        message: `Transisi ${order.marketplaceStatus} ke ${next} ditolak`,
      });
      return order;
    }
    order.marketplaceStatus = next;
    order.lastAppliedAt = at;
    if (!order.stockNeededAt && needsStock(next)) order.stockNeededAt = at;
    order.history.push({
      type: "status",
      message: `Status menjadi ${next} dari webhook ${eventId}`,
      occurredAt: at,
      payload: body,
    });
    return order;
  }

  if (body.type === "order.item_cancelled") {
    const sku = String(body.sku ?? "");
    const qty = Number(body.quantity ?? 0);
    const item = order.items.find((row) => row.listingSku === sku);
    if (!item || qty <= 0) {
      order.issues.push({
        code: "INVALID_ITEM_CANCEL",
        severity: "medium",
        message: `Pembatalan item ${sku} tidak valid`,
      });
      return order;
    }
    const remain = remainingQty(item);
    const applied = Math.min(remain, qty);
    if (order.marketplaceStatus === "SHIPPED" || order.marketplaceStatus === "COMPLETED") {
      item.qtyReturnedGood += applied;
      order.history.push({
        type: "item_return_after_ship",
        message: `Batal item ${sku} x${applied} setelah kirim diperlakukan sebagai retur GOOD`,
        occurredAt: at,
        payload: body,
      });
    } else {
      item.qtyCancelled += applied;
      order.history.push({
        type: "item_cancelled",
        message: `Item ${sku} dibatalkan sebanyak ${applied}`,
        occurredAt: at,
        payload: body,
      });
    }
    if (qty > applied) {
      order.issues.push({
        code: "CANCEL_QTY_EXCEEDED",
        severity: "medium",
        message: `Pembatalan ${sku} melebihi sisa qty`,
      });
    }
    order.lastAppliedAt = at > order.lastAppliedAt ? at : order.lastAppliedAt;
    if (order.items.every((row) => remainingQty(row) === 0) && order.marketplaceStatus !== "COMPLETED") {
      order.marketplaceStatus = "CANCELLED";
    }
    return order;
  }

  if (body.type === "order.returned") {
    if (order.marketplaceStatus !== "COMPLETED" && order.marketplaceStatus !== "SHIPPED" && order.marketplaceStatus !== "RETURNED") {
      order.issues.push({
        code: "ILLEGAL_RETURN",
        severity: "medium",
        message: `Retur ditolak pada status ${order.marketplaceStatus}`,
      });
      return order;
    }
    for (const row of body.items ?? []) {
      const item = order.items.find((entry) => entry.listingSku === row.sku);
      const qty = Number(row.quantity ?? 0);
      if (!item || qty <= 0) {
        order.issues.push({
          code: "INVALID_RETURN",
          severity: "medium",
          message: `Retur ${row.sku} tidak valid`,
        });
        continue;
      }
      const remain = remainingQty(item);
      const applied = Math.min(remain, qty);
      if (String(row.condition).toUpperCase() === "DAMAGED") item.qtyReturnedDamaged += applied;
      else item.qtyReturnedGood += applied;
      if (qty > applied) {
        order.issues.push({
          code: "RETURN_QTY_EXCEEDED",
          severity: "high",
          message: `Retur ${row.sku} sebanyak ${qty} melebihi sisa ${remain}`,
        });
      }
      order.history.push({
        type: "returned",
        message: `Retur ${row.sku} x${applied} kondisi ${row.condition}`,
        occurredAt: at,
        payload: row,
      });
    }
    if (order.items.every((item) => remainingQty(item) === 0)) {
      order.marketplaceStatus = "RETURNED";
    }
    order.lastAppliedAt = at > order.lastAppliedAt ? at : order.lastAppliedAt;
    return order;
  }

  order.issues.push({
    code: "UNKNOWN_WEBHOOK",
    severity: "low",
    message: `Tipe webhook tidak dikenal: ${body.type}`,
  });
  return order;
}

function mapWebhookStatus(channel: FoldedOrder["channel"], status: string) {
  return channel === "shopee" ? mapShopeeStatus(status) : mapTiktokStatus(status);
}
