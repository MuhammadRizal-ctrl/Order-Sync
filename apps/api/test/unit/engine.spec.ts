import { verifySignature, signBody } from "../../src/engine/hmac";
import { normalizeShopeeOrder, normalizeTiktokOrder } from "../../src/engine/normalize";
import { foldOrder } from "../../src/engine/fold";
import { projectWorld } from "../../src/engine/allocate";
import { canTransition } from "../../src/engine/status";
import { ListingMap, LotState } from "../../src/engine/types";

const listings: ListingMap = {
  "KOPI-250": { name: "Kopi", components: [{ sku: "SKU-KOP-01", qty: 1 }] },
  "TEH-100": { name: "Teh", components: [{ sku: "SKU-TEH-02", qty: 1 }] },
  "PAKET-SARAPAN": {
    name: "Paket",
    components: [
      { sku: "SKU-KOP-01", qty: 1 },
      { sku: "SKU-TEH-02", qty: 1 },
    ],
  },
};

const lots: LotState[] = [
  {
    lotCode: "L-TEH-00",
    warehouseCode: "GDG-TA",
    warehousePriority: 1,
    sku: "SKU-TEH-02",
    expiryDate: "2026-11-15",
    unitCost: 22000,
    initialOnHand: 4,
    onHand: 4,
    reserved: 0,
  },
  {
    lotCode: "L-TEH-01",
    warehouseCode: "GDG-TA",
    warehousePriority: 1,
    sku: "SKU-TEH-02",
    expiryDate: "2027-01-31",
    unitCost: 24000,
    initialOnHand: 1,
    onHand: 1,
    reserved: 0,
  },
  {
    lotCode: "L-KOP-01",
    warehouseCode: "GDG-TA",
    warehousePriority: 1,
    sku: "SKU-KOP-01",
    expiryDate: "2027-03-31",
    unitCost: 52000,
    initialOnHand: 2,
    onHand: 2,
    reserved: 0,
  },
];

describe("aturan bisnis", () => {
  it("menolak signature webhook yang salah", () => {
    const body = '{"event_id":"s-evt-03"}';
    expect(verifySignature(body, "deadbeef", "tes-ramajaya-shopee-2026")).toBe(false);
    expect(verifySignature(body, signBody(body, "tes-ramajaya-shopee-2026"), "tes-ramajaya-shopee-2026")).toBe(true);
  });

  it("menggabungkan baris TikTok yang dobel", () => {
    const order = normalizeTiktokOrder({
      id: "TT-2001",
      status: "AWAITING_SHIPMENT",
      recipient_name: "Nanda",
      create_time: "2026-12-01T02:00:00Z",
      update_time: "2026-12-01T02:10:00Z",
      line_items: [
        { seller_sku: "TEH-100", quantity: 1, sale_price: "45000" },
        { seller_sku: "TEH-100", quantity: 1, sale_price: "45000" },
      ],
      payment: { total_amount: "90000" },
    });
    expect("error" in order).toBe(false);
    if ("error" in order) return;
    expect(order.items).toEqual([{ listingSku: "TEH-100", qty: 2, unitPrice: 45000 }]);
    expect(order.status).toBe("READY_TO_SHIP");
  });

  it("menolak transisi mundur dan status terminal", () => {
    expect(canTransition("READY_TO_SHIP", "UNPAID")).toBe(false);
    expect(canTransition("CANCELLED", "READY_TO_SHIP")).toBe(false);
    expect(canTransition("COMPLETED", "CANCELLED")).toBe(false);
    expect(canTransition("UNPAID", "READY_TO_SHIP")).toBe(true);
  });

  it("mengabaikan snapshot usang dan tidak memakai lot kedaluwarsa", () => {
    const first = normalizeShopeeOrder({
      order_sn: "SP-1005",
      order_status: "READY_TO_SHIP",
      buyer_username: "eka",
      create_time: 1796084400,
      update_time: 1796101200,
      item_list: [{ item_sku: "TEH-100", model_quantity_purchased: 1, model_discounted_price: 45000 }],
      total_amount: 45000,
    });
    const stale = normalizeShopeeOrder({
      order_sn: "SP-1005",
      order_status: "UNPAID",
      buyer_username: "eka",
      create_time: 1796084400,
      update_time: 1796085000,
      item_list: [{ item_sku: "TEH-100", model_quantity_purchased: 1, model_discounted_price: 45000 }],
      total_amount: 45000,
    });
    if ("error" in first || "error" in stale) throw new Error("normalize gagal");
    const folded = foldOrder(
      "shopee",
      "SP-1005",
      [
        { kind: "snapshot", at: first.updatedAt, snapshot: first },
        { kind: "snapshot", at: stale.updatedAt, snapshot: stale },
      ],
      listings,
    );
    expect(folded?.marketplaceStatus).toBe("READY_TO_SHIP");
    const projected = projectWorld([folded!], lots);
    const usedExpired = projected.reservations.some((row) => row.lotCode === "L-TEH-00");
    expect(usedExpired).toBe(false);
    expect(projected.lots.find((lot) => lot.lotCode === "L-TEH-00")?.onHand).toBe(4);
  });

  it("tidak membiarkan order belakangan menyalip order yang menunggu SKU yang sama", () => {
    const early = foldOrder(
      "shopee",
      "SP-A",
      [
        {
          kind: "snapshot",
          at: new Date("2026-12-01T01:00:00Z"),
          snapshot: {
            channel: "shopee",
            externalId: "SP-A",
            buyerName: "a",
            status: "READY_TO_SHIP",
            rawStatus: "READY_TO_SHIP",
            items: [{ listingSku: "KOPI-250", qty: 2, unitPrice: 85000 }],
            marketplaceTotal: 170000,
            orderedAt: new Date("2026-12-01T01:00:00Z"),
            updatedAt: new Date("2026-12-01T01:00:00Z"),
          },
        },
      ],
      listings,
    )!;
    const late = foldOrder(
      "shopee",
      "SP-B",
      [
        {
          kind: "snapshot",
          at: new Date("2026-12-01T02:00:00Z"),
          snapshot: {
            channel: "shopee",
            externalId: "SP-B",
            buyerName: "b",
            status: "READY_TO_SHIP",
            rawStatus: "READY_TO_SHIP",
            items: [{ listingSku: "KOPI-250", qty: 1, unitPrice: 85000 }],
            marketplaceTotal: 85000,
            orderedAt: new Date("2026-12-01T02:00:00Z"),
            updatedAt: new Date("2026-12-01T02:00:00Z"),
          },
        },
      ],
      listings,
    )!;
    const scarce = lots.map((lot) => (lot.sku === "SKU-KOP-01" ? { ...lot, initialOnHand: 1, onHand: 1 } : lot));
    const projected = projectWorld([early, late], scarce);
    const a = projected.orders.find((order) => order.externalId === "SP-A");
    const b = projected.orders.find((order) => order.externalId === "SP-B");
    expect(a?.fulfillmentStatus).toBe("WAITING_STOCK");
    expect(b?.fulfillmentStatus).toBe("WAITING_STOCK");
  });
});
