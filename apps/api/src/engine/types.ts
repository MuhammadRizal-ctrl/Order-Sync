export type Channel = "shopee" | "tiktok";

export type MarketplaceStatus =
  | "UNPAID"
  | "READY_TO_SHIP"
  | "SHIPPED"
  | "COMPLETED"
  | "CANCELLED"
  | "RETURNED"
  | "INVALID";

export type FulfillmentStatus = "NONE" | "WAITING_STOCK" | "ALLOCATED" | "CONSUMED" | "RELEASED";

export type CanonicalItem = {
  listingSku: string;
  qty: number;
  unitPrice: number;
};

export type CanonicalOrderSnapshot = {
  channel: Channel;
  externalId: string;
  buyerName: string;
  status: MarketplaceStatus;
  rawStatus: string;
  items: CanonicalItem[];
  marketplaceTotal: number;
  orderedAt: Date;
  updatedAt: Date;
};

export type ListingMap = Record<string, { name: string; components: Array<{ sku: string; qty: number }> }>;

export type LotState = {
  lotCode: string;
  warehouseCode: string;
  warehousePriority: number;
  sku: string;
  expiryDate: string;
  unitCost: number;
  initialOnHand: number;
  onHand: number;
  reserved: number;
};

export type FoldedItem = {
  listingSku: string;
  listingName: string;
  qtyOrdered: number;
  qtyCancelled: number;
  qtyReturnedGood: number;
  qtyReturnedDamaged: number;
  unitPrice: number;
  components: Array<{ sku: string; qty: number }>;
};

export type FoldedEvent = {
  type: string;
  message: string;
  occurredAt: Date;
  payload?: unknown;
};

export type FoldedOrder = {
  channel: Channel;
  externalId: string;
  buyerName: string;
  marketplaceStatus: MarketplaceStatus;
  items: FoldedItem[];
  marketplaceTotal: number;
  itemsTotal: number;
  orderedAt: Date;
  marketplaceUpdatedAt: Date;
  lastAppliedAt: Date;
  stockNeededAt: Date | null;
  invalidReason: string | null;
  history: FoldedEvent[];
  issues: Array<{ code: string; severity: string; message: string; details?: unknown }>;
};

export type ReservationDraft = {
  orderKey: string;
  lotCode: string;
  productSku: string;
  qty: number;
  unitCost: number;
  status: "held" | "consumed" | "returned_good" | "written_off";
};

export type MovementDraft = {
  lotCode: string;
  orderKey: string | null;
  type: string;
  qty: number;
  onHandAfter: number;
  reservedAfter: number;
  reason: string;
  occurredAt: Date;
};

export type ProjectedOrder = FoldedOrder & {
  fulfillmentStatus: FulfillmentStatus;
  hpp: number;
  revenue: number;
  profit: number;
};
