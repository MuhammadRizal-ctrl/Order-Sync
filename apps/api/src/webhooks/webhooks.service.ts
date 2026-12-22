import { Injectable } from "@nestjs/common";
import { Channel } from "@prisma/client";
import { PrismaService } from "../prisma.service";
import { RecomputeService } from "../engine/recompute.service";
import { verifySignature } from "../engine/hmac";

@Injectable()
export class WebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly recompute: RecomputeService,
  ) {}

  async ingest(channel: Channel, body: string, signature: string) {
    const secret =
      channel === "shopee"
        ? process.env.SHOPEE_WEBHOOK_SECRET ?? "tes-ramajaya-shopee-2026"
        : process.env.TIKTOK_WEBHOOK_SECRET ?? "tes-ramajaya-tiktok-2026";
    const valid = verifySignature(body, signature, secret);
    let parsed: any = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = null;
    }
    const eventId = String(parsed?.event_id ?? `invalid-${Date.now()}`);
    const eventKey = `webhook:${eventId}`;
    const existing = await this.prisma.inboundEvent.findUnique({
      where: { channel_eventKey: { channel, eventKey } },
    });
    if (existing) {
      return { duplicate: true, accepted: existing.accepted };
    }

    await this.prisma.inboundEvent.create({
      data: {
        channel,
        source: "webhook",
        eventKey,
        orderExternalId: parsed?.order_id ? String(parsed.order_id) : null,
        payload: { body, parsed },
        signatureValid: valid,
        accepted: valid && !!parsed,
        rejectReason: !valid ? "bad_signature" : !parsed ? "invalid_json" : null,
        occurredAt: parsed?.occurred_at ? new Date(parsed.occurred_at) : null,
      },
    });

    await this.prisma.$transaction(async (tx) => {
      await this.recompute.recompute(tx);
    });

    return { duplicate: false, accepted: valid && !!parsed };
  }
}
