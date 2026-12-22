import { MarketplaceStatus } from "./types";

const RANK: Record<MarketplaceStatus, number> = {
  INVALID: -1,
  UNPAID: 0,
  READY_TO_SHIP: 1,
  SHIPPED: 2,
  COMPLETED: 3,
  RETURNED: 4,
  CANCELLED: 5,
};

export function mapShopeeStatus(status: string): MarketplaceStatus | null {
  switch (status) {
    case "UNPAID":
      return "UNPAID";
    case "READY_TO_SHIP":
    case "RETRY_SHIP":
      return "READY_TO_SHIP";
    case "SHIPPED":
      return "SHIPPED";
    case "COMPLETED":
      return "COMPLETED";
    case "CANCELLED":
      return "CANCELLED";
    default:
      return null;
  }
}

export function mapTiktokStatus(status: string): MarketplaceStatus | null {
  switch (status) {
    case "UNPAID":
      return "UNPAID";
    case "AWAITING_SHIPMENT":
      return "READY_TO_SHIP";
    case "IN_TRANSIT":
      return "SHIPPED";
    case "DELIVERED":
      return "COMPLETED";
    case "CANCELLED":
      return "CANCELLED";
    default:
      return null;
  }
}

export function needsStock(status: MarketplaceStatus): boolean {
  return status === "READY_TO_SHIP" || status === "SHIPPED" || status === "COMPLETED" || status === "RETURNED";
}

export function isTerminalCancel(status: MarketplaceStatus): boolean {
  return status === "CANCELLED";
}

export function canTransition(from: MarketplaceStatus, to: MarketplaceStatus): boolean {
  if (from === to) return true;
  if (from === "INVALID" || to === "INVALID") return false;
  if (from === "CANCELLED") return false;
  if (from === "COMPLETED" && to !== "RETURNED") return false;
  if (from === "RETURNED") return false;
  if (to === "UNPAID") return false;
  if (to === "CANCELLED") {
    return from === "UNPAID" || from === "READY_TO_SHIP" || from === "SHIPPED";
  }
  if (to === "RETURNED") return from === "COMPLETED" || from === "SHIPPED";
  return RANK[to] > RANK[from];
}

export function remainingQty(item: {
  qtyOrdered: number;
  qtyCancelled: number;
  qtyReturnedGood: number;
  qtyReturnedDamaged: number;
}): number {
  return Math.max(0, item.qtyOrdered - item.qtyCancelled - item.qtyReturnedGood - item.qtyReturnedDamaged);
}
