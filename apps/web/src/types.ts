export type Role = "admin" | "operator" | "viewer";

export type User = {
  email: string;
  name: string;
  role: Role | string;
};

export type SyncState = {
  channel: "shopee" | "tiktok";
  cursor: string;
  lastSuccessAt: string | null;
  lastError: string | null;
};

export type DashboardData = {
  orders: number;
  waiting: number;
  issues: number;
  availableUnits: number;
  sync: SyncState[];
};

export type OrderItem = {
  id: string;
  listingSku: string;
  listingName: string;
  qtyOrdered: number;
  qtyCancelled: number;
  qtyReturnedGood: number;
  qtyReturnedDamaged: number;
  unitPrice: number;
  components?: Array<{ productSku: string; qtyPerListing: number }>;
};

export type OrderEvent = {
  id: string;
  type: string;
  message: string;
  occurredAt: string;
};

export type Reservation = {
  id: string;
  lotId: string;
  productSku: string;
  qty: number;
  unitCost: number;
  status: string;
};

export type Order = {
  id: string;
  channel: "shopee" | "tiktok";
  externalId: string;
  buyerName: string;
  marketplaceStatus: string;
  fulfillmentStatus: string;
  marketplaceTotal: number;
  itemsTotal: number;
  hpp: number;
  revenue: number;
  profit: number;
  orderedAt: string;
  marketplaceUpdatedAt: string;
  items: OrderItem[];
  events?: OrderEvent[];
  reservations?: Reservation[];
  issues?: Issue[];
};

export type Lot = {
  id: string;
  lotCode: string;
  expiryDate: string;
  unitCost: number;
  onHand: number;
  reserved: number;
  warehouse: { code: string; name: string; priority: number };
  product: { sku: string; name: string };
};

export type Issue = {
  id: string;
  code: string;
  severity: string;
  message: string;
  status: string;
  externalId: string | null;
  createdAt: string;
  channel?: "shopee" | "tiktok" | null;
};

export type Movement = {
  id: string;
  lotCode: string;
  orderId: string | null;
  type: string;
  qty: number;
  onHandAfter: number;
  reservedAfter: number;
  reason: string;
  occurredAt: string;
};

export type ReportRow = {
  channel: "shopee" | "tiktok";
  orders: number;
  revenue: number;
  hpp: number;
  profit: number;
  waiting: number;
  cancelled: number;
  invalid: number;
};
