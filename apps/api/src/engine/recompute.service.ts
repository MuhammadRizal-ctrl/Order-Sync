import { Injectable } from "@nestjs/common";
import { Channel, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma.service";
import { projectWorld } from "./allocate";
import { foldOrder, TimelineEvent } from "./fold";
import { normalizeShopeeOrder, normalizeTiktokOrder, orderKey } from "./normalize";
import { FoldedOrder, ListingMap, LotState } from "./types";

@Injectable()
export class RecomputeService {
  constructor(private readonly prisma: PrismaService) {}

  async recompute(tx?: Prisma.TransactionClient): Promise<void> {
    if (!tx) {
      await this.prisma.$transaction((inner) => this.recompute(inner), { timeout: 30000 });
      return;
    }
    const db = tx;
    await db.$executeRaw`SELECT pg_advisory_xact_lock(872364)`;

    const listings = await this.loadListings(db);
    const lots = await this.loadLots(db);
    const inbound = await db.inboundEvent.findMany({
      where: { accepted: true },
      orderBy: { receivedAt: "asc" },
    });

    const grouped = new Map<string, TimelineEvent[]>();
    const unknownWebhooks: Array<{ channel: Channel; externalId: string; eventId: string }> = [];

    for (const event of inbound) {
      const payload = event.payload as any;
      if (event.source === "sync") {
        const snapshot = event.channel === "shopee" ? normalizeShopeeOrder(payload) : normalizeTiktokOrder(payload);
        if ("error" in snapshot) continue;
        const key = orderKey(snapshot.channel, snapshot.externalId);
        const list = grouped.get(key) ?? [];
        list.push({ kind: "snapshot", at: snapshot.updatedAt, snapshot });
        grouped.set(key, list);
      } else if (event.source === "webhook") {
        const body = typeof payload.body === "string" ? JSON.parse(payload.body) : payload.body ?? payload;
        const externalId = String(body.order_id ?? "");
        const key = orderKey(event.channel, externalId);
        const list = grouped.get(key) ?? [];
        list.push({
          kind: "webhook",
          at: new Date(body.occurred_at),
          eventId: String(body.event_id),
          body,
        });
        grouped.set(key, list);
      }
    }

    const folded: FoldedOrder[] = [];
    for (const [key, events] of grouped.entries()) {
      const [channel, externalId] = key.split(":") as [FoldedOrder["channel"], string];
      const hasSnapshot = events.some((event) => event.kind === "snapshot");
      if (!hasSnapshot) {
        const webhook = events.find((event) => event.kind === "webhook");
        if (webhook && webhook.kind === "webhook") {
          unknownWebhooks.push({ channel, externalId, eventId: webhook.eventId });
        }
        continue;
      }
      const order = foldOrder(channel, externalId, events, listings);
      if (order) folded.push(order);
    }

    const projected = projectWorld(folded, lots);

    await db.stockReservation.deleteMany();
    await db.stockMovement.deleteMany();
    await db.orderEvent.deleteMany();
    const resolved = await db.issue.findMany({ where: { status: "resolved" } });
    const resolvedKeys = new Set(resolved.map((issue) => `${issue.code}|${issue.externalId}|${issue.message}`));
    await db.issue.deleteMany({ where: { status: "open" } });
    const remember = (code: string, externalId: string | null | undefined, message: string) =>
      resolvedKeys.has(`${code}|${externalId ?? ""}|${message}`) || resolvedKeys.has(`${code}|${externalId}|${message}`);
    await db.issue.updateMany({ data: { orderId: null } });
    await db.orderItemComponent.deleteMany();
    await db.orderItem.deleteMany();
    await db.order.deleteMany();

    const lotRows = await db.lot.findMany();
    const lotIdByCode = new Map(lotRows.map((lot) => [lot.lotCode, lot.id]));

    for (const lot of projected.lots) {
      await db.lot.update({
        where: { lotCode: lot.lotCode },
        data: { onHand: lot.onHand, reserved: lot.reserved },
      });
    }

    const orderIdByKey = new Map<string, string>();
    for (const order of projected.orders) {
      const created = await db.order.create({
        data: {
          channel: order.channel,
          externalId: order.externalId,
          buyerName: order.buyerName,
          marketplaceStatus: order.marketplaceStatus,
          fulfillmentStatus: order.fulfillmentStatus,
          marketplaceTotal: order.marketplaceTotal,
          itemsTotal: order.itemsTotal,
          hpp: order.hpp,
          revenue: order.revenue,
          profit: order.profit,
          orderedAt: order.orderedAt,
          marketplaceUpdatedAt: order.marketplaceUpdatedAt,
          stockNeededAt: order.stockNeededAt,
          lastAppliedAt: order.lastAppliedAt,
          invalidReason: order.invalidReason,
          items: {
            create: order.items.map((item) => ({
              listingSku: item.listingSku,
              listingName: item.listingName,
              qtyOrdered: item.qtyOrdered,
              qtyCancelled: item.qtyCancelled,
              qtyReturnedGood: item.qtyReturnedGood,
              qtyReturnedDamaged: item.qtyReturnedDamaged,
              unitPrice: item.unitPrice,
              components: {
                create: item.components.map((component) => ({
                  productSku: component.sku,
                  qtyPerListing: component.qty,
                })),
              },
            })),
          },
          events: {
            create: order.history.map((event) => ({
              type: event.type,
              message: event.message,
              payload: (event.payload as Prisma.InputJsonValue) ?? undefined,
              occurredAt: event.occurredAt,
            })),
          },
        },
      });
      orderIdByKey.set(orderKey(order.channel, order.externalId), created.id);

      for (const issue of order.issues) {
        if (remember(issue.code, order.externalId, issue.message)) continue;
        await db.issue.create({
          data: {
            orderId: created.id,
            channel: order.channel,
            externalId: order.externalId,
            code: issue.code,
            severity: issue.severity,
            message: issue.message,
            details: (issue.details as Prisma.InputJsonValue) ?? undefined,
          },
        });
      }
    }

    for (const reservation of projected.reservations) {
      const orderId = orderIdByKey.get(reservation.orderKey);
      const lotId = lotIdByCode.get(reservation.lotCode);
      if (!orderId || !lotId) continue;
      await db.stockReservation.create({
        data: {
          orderId,
          lotId,
          productSku: reservation.productSku,
          qty: reservation.qty,
          unitCost: reservation.unitCost,
          status: reservation.status,
        },
      });
    }

    for (const movement of projected.movements) {
      await db.stockMovement.create({
        data: {
          lotCode: movement.lotCode,
          orderId: movement.orderKey ? orderIdByKey.get(movement.orderKey) : null,
          type: movement.type,
          qty: movement.qty,
          onHandAfter: movement.onHandAfter,
          reservedAfter: movement.reservedAfter,
          reason: movement.reason,
          occurredAt: movement.occurredAt,
        },
      });
    }

    for (const issue of projected.issues) {
      if (remember(issue.code, issue.orderKey, issue.message)) continue;
      const orderId = orderIdByKey.get(issue.orderKey);
      await db.issue.create({
        data: {
          orderId,
          code: issue.code,
          severity: issue.severity,
          message: issue.message,
          externalId: issue.orderKey,
        },
      });
    }

    for (const unknown of unknownWebhooks) {
      const message = `Webhook ${unknown.eventId} merujuk order yang belum ada`;
      if (remember("UNKNOWN_ORDER", unknown.externalId, message)) continue;
      await db.issue.create({
        data: {
          channel: unknown.channel,
          externalId: unknown.externalId,
          code: "UNKNOWN_ORDER",
          severity: "medium",
          message,
        },
      });
    }

    const rejected = await db.inboundEvent.findMany({ where: { accepted: false } });
    for (const event of rejected) {
      const code = event.rejectReason === "bad_signature" ? "BAD_SIGNATURE" : "REJECTED_EVENT";
      const message = `Event ${event.eventKey} ditolak: ${event.rejectReason}`;
      if (remember(code, event.orderExternalId, message)) continue;
      await db.issue.create({
        data: {
          channel: event.channel,
          externalId: event.orderExternalId,
          code,
          severity: "high",
          message,
        },
      });
    }
  }

  private async loadListings(db: Prisma.TransactionClient | PrismaService): Promise<ListingMap> {
    const listings = await db.listing.findMany({ include: { components: { include: { product: true } } } });
    const map: ListingMap = {};
    for (const listing of listings) {
      map[listing.listingSku] = {
        name: listing.name,
        components: listing.components.map((component) => ({ sku: component.product.sku, qty: component.qty })),
      };
    }
    return map;
  }

  private async loadLots(db: Prisma.TransactionClient | PrismaService): Promise<LotState[]> {
    const lots = await db.lot.findMany({ include: { warehouse: true, product: true } });
    return lots.map((lot) => ({
      lotCode: lot.lotCode,
      warehouseCode: lot.warehouse.code,
      warehousePriority: lot.warehouse.priority,
      sku: lot.product.sku,
      expiryDate: lot.expiryDate.toISOString().slice(0, 10),
      unitCost: lot.unitCost,
      initialOnHand: lot.initialOnHand,
      onHand: lot.initialOnHand,
      reserved: 0,
    }));
  }
}
