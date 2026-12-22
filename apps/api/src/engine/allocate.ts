import { remainingQty } from "./status";
import {
  FoldedOrder,
  FulfillmentStatus,
  LotState,
  MovementDraft,
  ProjectedOrder,
  ReservationDraft,
} from "./types";
import { orderKey } from "./normalize";

type Demand = Record<string, number>;

function shipDemand(order: FoldedOrder): Demand {
  const demand: Demand = {};
  for (const item of order.items) {
    const qty = Math.max(0, item.qtyOrdered - item.qtyCancelled);
    for (const component of item.components) {
      demand[component.sku] = (demand[component.sku] ?? 0) + qty * component.qty;
    }
  }
  return demand;
}

function openDemand(order: FoldedOrder): Demand {
  const demand: Demand = {};
  for (const item of order.items) {
    const qty = remainingQty(item);
    for (const component of item.components) {
      demand[component.sku] = (demand[component.sku] ?? 0) + qty * component.qty;
    }
  }
  return demand;
}

function available(lot: LotState, asOf: Date): number {
  if (lot.expiryDate < asOf.toISOString().slice(0, 10)) return 0;
  return lot.onHand - lot.reserved;
}

function sortedLots(lots: LotState[], sku: string, asOf: Date): LotState[] {
  return lots
    .filter((lot) => lot.sku === sku && available(lot, asOf) > 0)
    .sort((a, b) => {
      if (a.expiryDate !== b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
      if (a.warehousePriority !== b.warehousePriority) return a.warehousePriority - b.warehousePriority;
      return a.lotCode.localeCompare(b.lotCode);
    });
}

function canFulfill(lots: LotState[], demand: Demand, asOf: Date): boolean {
  const needed = Object.entries(demand).filter(([, qty]) => qty > 0);
  if (!needed.length) return true;
  for (const [sku, qty] of needed) {
    const stock = lots.filter((lot) => lot.sku === sku).reduce((sum, lot) => sum + available(lot, asOf), 0);
    if (stock < qty) return false;
  }
  return true;
}

function sharesSku(a: Demand, b: Demand): boolean {
  return Object.keys(a).some((sku) => (a[sku] ?? 0) > 0 && (b[sku] ?? 0) > 0);
}

export function projectWorld(
  orders: FoldedOrder[],
  lotsInput: LotState[],
): {
  orders: ProjectedOrder[];
  lots: LotState[];
  reservations: ReservationDraft[];
  movements: MovementDraft[];
  issues: Array<{ orderKey: string; code: string; severity: string; message: string }>;
} {
  const lots = lotsInput.map((lot) => ({ ...lot, onHand: lot.initialOnHand, reserved: 0 }));
  const reservations: ReservationDraft[] = [];
  const movements: MovementDraft[] = [];
  const issues: Array<{ orderKey: string; code: string; severity: string; message: string }> = [];
  const fulfillment = new Map<string, FulfillmentStatus>();
  const waiting: FoldedOrder[] = [];

  const candidates = orders
    .filter((order) => order.marketplaceStatus !== "INVALID" && order.marketplaceStatus !== "UNPAID")
    .sort((a, b) => {
      const at = (a.stockNeededAt ?? a.orderedAt).getTime() - (b.stockNeededAt ?? b.orderedAt).getTime();
      if (at !== 0) return at;
      return orderKey(a.channel, a.externalId).localeCompare(orderKey(b.channel, b.externalId));
    });

  const allocate = (order: FoldedOrder, asOf: Date, consume: boolean, demand: Demand) => {
    const key = orderKey(order.channel, order.externalId);
    if (!Object.values(demand).some((qty) => qty > 0)) {
      fulfillment.set(key, "NONE");
      return true;
    }
    if (!canFulfill(lots, demand, asOf)) return false;
    for (const [sku, qtyNeeded] of Object.entries(demand)) {
      let left = qtyNeeded;
      for (const lot of sortedLots(lots, sku, asOf)) {
        if (left <= 0) break;
        const take = Math.min(left, available(lot, asOf));
        if (take <= 0) continue;
        lot.reserved += take;
        movements.push({
          lotCode: lot.lotCode,
          orderKey: key,
          type: "RESERVE",
          qty: take,
          onHandAfter: lot.onHand,
          reservedAfter: lot.reserved,
          reason: `Reservasi ${sku} untuk ${key}`,
          occurredAt: asOf,
        });
        if (consume) {
          lot.reserved -= take;
          lot.onHand -= take;
          movements.push({
            lotCode: lot.lotCode,
            orderKey: key,
            type: "CONSUME",
            qty: take,
            onHandAfter: lot.onHand,
            reservedAfter: lot.reserved,
            reason: `Stok ${sku} keluar untuk ${key}`,
            occurredAt: asOf,
          });
        }
        reservations.push({
          orderKey: key,
          lotCode: lot.lotCode,
          productSku: sku,
          qty: take,
          unitCost: lot.unitCost,
          status: consume ? "consumed" : "held",
        });
        left -= take;
      }
    }
    fulfillment.set(key, consume ? "CONSUMED" : "ALLOCATED");
    return true;
  };

  const tryPlace = (order: FoldedOrder) => {
    const key = orderKey(order.channel, order.externalId);
    const asOf = order.stockNeededAt ?? order.orderedAt;
    if (order.marketplaceStatus === "CANCELLED") {
      fulfillment.set(key, "RELEASED");
      return;
    }
    const consume =
      order.marketplaceStatus === "SHIPPED" ||
      order.marketplaceStatus === "COMPLETED" ||
      order.marketplaceStatus === "RETURNED";
    const demand = consume ? shipDemand(order) : openDemand(order);
    const blocked = waiting.some((earlier) => {
      const earlierDemand =
        earlier.marketplaceStatus === "SHIPPED" ||
        earlier.marketplaceStatus === "COMPLETED" ||
        earlier.marketplaceStatus === "RETURNED"
          ? shipDemand(earlier)
          : openDemand(earlier);
      return sharesSku(earlierDemand, demand);
    });
    if (blocked || !allocate(order, asOf, consume, demand)) {
      fulfillment.set(key, "WAITING_STOCK");
      waiting.push(order);
      issues.push({
        orderKey: key,
        code: "WAITING_STOCK",
        severity: consume ? "high" : "medium",
        message: consume
          ? `Order ${key} sudah ${order.marketplaceStatus} tetapi stok tidak cukup`
          : `Order ${key} menunggu stok`,
      });
    }
  };

  for (const order of candidates) tryPlace(order);

  const restockReturns = () => {
    for (const order of orders) {
      const key = orderKey(order.channel, order.externalId);
      if (fulfillment.get(key) !== "CONSUMED") continue;
      for (const item of order.items) {
        if (item.qtyReturnedGood) {
          for (const component of item.components) {
            let left = item.qtyReturnedGood * component.qty;
            const owned = reservations.filter(
              (row) => row.orderKey === key && row.productSku === component.sku && row.status === "consumed",
            );
            for (const reservation of [...owned].reverse()) {
              if (left <= 0) break;
              const give = Math.min(left, reservation.qty);
              reservation.qty -= give;
              const lot = lots.find((entry) => entry.lotCode === reservation.lotCode)!;
              lot.onHand += give;
              reservations.push({
                orderKey: key,
                lotCode: lot.lotCode,
                productSku: component.sku,
                qty: give,
                unitCost: reservation.unitCost,
                status: "returned_good",
              });
              movements.push({
                lotCode: lot.lotCode,
                orderKey: key,
                type: "RETURN_GOOD",
                qty: give,
                onHandAfter: lot.onHand,
                reservedAfter: lot.reserved,
                reason: `Retur GOOD ${component.sku} dari ${key}`,
                occurredAt: order.lastAppliedAt,
              });
              left -= give;
            }
          }
        }
        if (item.qtyReturnedDamaged) {
          for (const component of item.components) {
            let left = item.qtyReturnedDamaged * component.qty;
            const owned = reservations.filter(
              (row) => row.orderKey === key && row.productSku === component.sku && row.status === "consumed",
            );
            for (const reservation of [...owned].reverse()) {
              if (left <= 0) break;
              const give = Math.min(left, reservation.qty);
              reservation.qty -= give;
              reservations.push({
                orderKey: key,
                lotCode: reservation.lotCode,
                productSku: component.sku,
                qty: give,
                unitCost: reservation.unitCost,
                status: "written_off",
              });
              left -= give;
            }
          }
        }
      }
    }
  };

  let returnsApplied = false;
  const applyReturnsOnce = () => {
    if (returnsApplied) return;
    restockReturns();
    returnsApplied = true;
  };
  applyReturnsOnce();

  const drainWaiting = () => {
    const still: FoldedOrder[] = [];
    for (const order of waiting) {
      const key = orderKey(order.channel, order.externalId);
      const consume =
        order.marketplaceStatus === "SHIPPED" ||
        order.marketplaceStatus === "COMPLETED" ||
        order.marketplaceStatus === "RETURNED";
      const demand = consume ? shipDemand(order) : openDemand(order);
      const blocked = still.some((earlier) => {
        const earlierDemand =
          earlier.marketplaceStatus === "SHIPPED" ||
          earlier.marketplaceStatus === "COMPLETED" ||
          earlier.marketplaceStatus === "RETURNED"
            ? shipDemand(earlier)
            : openDemand(earlier);
        return sharesSku(earlierDemand, demand);
      });
      if (!blocked && allocate(order, order.lastAppliedAt, consume, demand)) {
        const idx = issues.findIndex((issue) => issue.orderKey === key && issue.code === "WAITING_STOCK");
        if (idx >= 0) issues.splice(idx, 1);
      } else {
        still.push(order);
        fulfillment.set(key, "WAITING_STOCK");
      }
    }
    waiting.length = 0;
    waiting.push(...still);
  };

  drainWaiting();

  const projected: ProjectedOrder[] = orders.map((order) => {
    const key = orderKey(order.channel, order.externalId);
    const owned = reservations.filter(
      (row) =>
        row.orderKey === key && (row.status === "consumed" || row.status === "held" || row.status === "written_off"),
    );
    const hpp = owned.reduce((sum, row) => sum + row.qty * row.unitCost, 0);
    const revenue =
      order.marketplaceStatus === "CANCELLED" ||
      order.marketplaceStatus === "UNPAID" ||
      order.marketplaceStatus === "INVALID"
        ? 0
        : order.items.reduce((sum, item) => sum + remainingQty(item) * item.unitPrice, 0);
    let fulfillmentStatus = fulfillment.get(key) ?? "NONE";
    if (order.marketplaceStatus === "UNPAID" || order.marketplaceStatus === "INVALID") fulfillmentStatus = "NONE";
    if (order.marketplaceStatus === "CANCELLED") fulfillmentStatus = "RELEASED";
    return { ...order, fulfillmentStatus, hpp, revenue, profit: revenue - hpp };
  });

  for (const lot of lots) {
    if (lot.onHand < 0 || lot.reserved < 0 || lot.reserved > lot.onHand) {
      throw new Error(`Stok lot ${lot.lotCode} tidak konsisten`);
    }
  }

  return {
    orders: projected,
    lots,
    reservations: reservations.filter((row) => row.qty > 0),
    movements,
    issues,
  };
}
