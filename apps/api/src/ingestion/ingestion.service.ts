import { Injectable, Logger } from "@nestjs/common";
import { createHash } from "crypto";
import { PrismaService } from "../prisma.service";
import { RecomputeService } from "../engine/recompute.service";
import { normalizeShopeeOrder, normalizeTiktokOrder } from "../engine/normalize";

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly recompute: RecomputeService,
  ) {}

  async syncAll() {
    const shopee = await this.syncShopee();
    const tiktok = await this.syncTiktok();
    await this.prisma.$transaction(async (tx) => {
      await this.recompute.recompute(tx);
    });
    return { shopee, tiktok };
  }

  private async fetchJson(url: string): Promise<any> {
    let attempt = 0;
    let lastError = "unknown";
    while (attempt < 6) {
      attempt += 1;
      try {
        const response = await fetch(url);
        if (response.status === 429 || response.status >= 500) {
          lastError = `HTTP ${response.status}`;
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          await sleep(Math.max(retryAfter * 1000, 150 * 2 ** (attempt - 1)));
          continue;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return await response.json();
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        await sleep(150 * 2 ** (attempt - 1));
      }
    }
    throw new Error(`Gagal mengambil ${url}: ${lastError}`);
  }

  private async syncShopee() {
    const base = process.env.SHOPEE_BASE_URL ?? "http://localhost:4010/shopee";
    let cursor = "";
    let pages = 0;
    let stored = 0;
    try {
      while (true) {
        const url = cursor ? `${base}/orders?cursor=${encodeURIComponent(cursor)}` : `${base}/orders`;
        const page = await this.fetchJson(url);
        pages += 1;
        for (const raw of page.order_list ?? []) {
          stored += await this.storeSnapshot("shopee", raw);
        }
        if (!page.more) break;
        cursor = String(page.next_cursor ?? "");
        if (!cursor) break;
      }
      await this.prisma.syncState.upsert({
        where: { channel: "shopee" },
        update: { cursor: "", lastSuccessAt: new Date(), lastError: null },
        create: { channel: "shopee", cursor: "", lastSuccessAt: new Date() },
      });
      return { pages, stored };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(message);
      await this.prisma.syncState.upsert({
        where: { channel: "shopee" },
        update: { lastError: message },
        create: { channel: "shopee", lastError: message },
      });
      throw error;
    }
  }

  private async syncTiktok() {
    const base = process.env.TIKTOK_BASE_URL ?? "http://localhost:4010/tiktok";
    let token = "";
    let pages = 0;
    let stored = 0;
    try {
      while (true) {
        const url = token ? `${base}/orders?page_token=${encodeURIComponent(token)}` : `${base}/orders`;
        const page = await this.fetchJson(url);
        pages += 1;
        for (const raw of page?.data?.orders ?? []) {
          stored += await this.storeSnapshot("tiktok", raw);
        }
        token = String(page?.data?.next_page_token ?? "");
        if (!token) break;
      }
      await this.prisma.syncState.upsert({
        where: { channel: "tiktok" },
        update: { cursor: "", lastSuccessAt: new Date(), lastError: null },
        create: { channel: "tiktok", cursor: "", lastSuccessAt: new Date() },
      });
      return { pages, stored };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(message);
      await this.prisma.syncState.upsert({
        where: { channel: "tiktok" },
        update: { lastError: message },
        create: { channel: "tiktok", lastError: message },
      });
      throw error;
    }
  }

  private async storeSnapshot(channel: "shopee" | "tiktok", raw: any) {
    const normalized = channel === "shopee" ? normalizeShopeeOrder(raw) : normalizeTiktokOrder(raw);
    const externalId = "error" in normalized ? normalized.externalId ?? "unknown" : normalized.externalId;
    const updated = "error" in normalized ? "invalid" : normalized.updatedAt.toISOString();
    const hash = createHash("sha256").update(JSON.stringify(raw)).digest("hex").slice(0, 16);
    const eventKey = `sync:${externalId}:${updated}:${hash}`;
    try {
      await this.prisma.inboundEvent.create({
        data: {
          channel,
          source: "sync",
          eventKey,
          orderExternalId: externalId,
          payload: raw,
          accepted: !("error" in normalized),
          rejectReason: "error" in normalized ? normalized.error : null,
          occurredAt: "error" in normalized ? null : normalized.updatedAt,
        },
      });
      return 1;
    } catch {
      return 0;
    }
  }
}
