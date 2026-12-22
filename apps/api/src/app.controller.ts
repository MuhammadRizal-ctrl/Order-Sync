import { Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Channel } from "@prisma/client";
import { AuthGuard } from "./auth/auth.guard";
import { Roles, RolesGuard } from "./auth/roles.guard";
import { AuthService } from "./auth/auth.service";
import { IngestionService } from "./ingestion/ingestion.service";
import { PrismaService } from "./prisma.service";
import { WebhooksService } from "./webhooks/webhooks.service";
import fs from "fs";
import path from "path";

@Controller()
export class AppController {
  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
    private readonly ingestion: IngestionService,
    private readonly webhooks: WebhooksService,
  ) {}

  @Get("health")
  health() {
    return { ok: true };
  }

  @Post("auth/login")
  login(@Body() body: { email: string; password: string }) {
    return this.auth.login(body.email, body.password);
  }

  @Get("auth/me")
  @UseGuards(AuthGuard)
  me(@Req() req: any) {
    return req.user;
  }

  @Get("orders")
  @UseGuards(AuthGuard, RolesGuard)
  orders(@Query("status") status?: string, @Query("channel") channel?: string) {
    return this.prisma.order.findMany({
      where: {
        ...(status ? { marketplaceStatus: status as any } : {}),
        ...(channel ? { channel: channel as Channel } : {}),
      },
      include: { items: true },
      orderBy: { orderedAt: "asc" },
    });
  }

  @Get("orders/:id")
  @UseGuards(AuthGuard, RolesGuard)
  order(@Param("id") id: string) {
    return this.prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { components: true } },
        events: { orderBy: { occurredAt: "asc" } },
        reservations: true,
        issues: true,
      },
    });
  }

  @Get("stock")
  @UseGuards(AuthGuard, RolesGuard)
  stock() {
    return this.prisma.lot.findMany({
      include: { warehouse: true, product: true },
      orderBy: [{ product: { sku: "asc" } }, { expiryDate: "asc" }],
    });
  }

  @Get("movements")
  @UseGuards(AuthGuard, RolesGuard)
  movements() {
    return this.prisma.stockMovement.findMany({ orderBy: { occurredAt: "desc" }, take: 200 });
  }

  @Get("issues")
  @UseGuards(AuthGuard, RolesGuard)
  issues() {
    return this.prisma.issue.findMany({ orderBy: { createdAt: "desc" }, include: { order: true } });
  }

  @Post("issues/:id/resolve")
  @UseGuards(AuthGuard, RolesGuard)
  @Roles("admin", "operator")
  resolve(@Param("id") id: string) {
    return this.prisma.issue.update({
      where: { id },
      data: { status: "resolved", resolvedAt: new Date() },
    });
  }

  @Get("reports/marketplaces")
  @UseGuards(AuthGuard, RolesGuard)
  async reports() {
    const orders = await this.prisma.order.findMany();
    const channels: Channel[] = ["shopee", "tiktok"];
    return channels.map((channel) => {
      const rows = orders.filter((order) => order.channel === channel);
      return {
        channel,
        orders: rows.length,
        revenue: rows.reduce((sum, order) => sum + order.revenue, 0),
        hpp: rows.reduce((sum, order) => sum + order.hpp, 0),
        profit: rows.reduce((sum, order) => sum + order.profit, 0),
        waiting: rows.filter((order) => order.fulfillmentStatus === "WAITING_STOCK").length,
        cancelled: rows.filter((order) => order.marketplaceStatus === "CANCELLED").length,
        invalid: rows.filter((order) => order.marketplaceStatus === "INVALID").length,
      };
    });
  }

  @Get("dashboard")
  @UseGuards(AuthGuard, RolesGuard)
  async dashboard() {
    const [orders, issues, lots, sync] = await Promise.all([
      this.prisma.order.findMany(),
      this.prisma.issue.count({ where: { status: "open" } }),
      this.prisma.lot.findMany(),
      this.prisma.syncState.findMany(),
    ]);
    return {
      orders: orders.length,
      waiting: orders.filter((order) => order.fulfillmentStatus === "WAITING_STOCK").length,
      issues,
      availableUnits: lots.reduce((sum, lot) => sum + (lot.onHand - lot.reserved), 0),
      sync,
    };
  }

  @Post("sync")
  @UseGuards(AuthGuard, RolesGuard)
  @Roles("admin", "operator")
  sync() {
    return this.ingestion.syncAll();
  }

  @Post("webhooks/:channel")
  async webhook(
    @Param("channel") channel: Channel,
    @Req() req: any,
    @Headers("x-signature") headerSignature?: string,
    @Body() body?: any,
  ) {
    const raw = typeof body?.body === "string" ? body.body : req.rawBody?.toString("utf8") ?? JSON.stringify(body);
    const signature = String(body?.signature ?? headerSignature ?? "");
    return this.webhooks.ingest(channel, raw, signature);
  }

  @Post("demo/replay-webhooks")
  @UseGuards(AuthGuard, RolesGuard)
  @Roles("admin", "operator")
  async replay() {
    const candidates = [
      path.resolve(process.cwd(), "../../data/webhooks.json"),
      path.resolve(process.cwd(), "data/webhooks.json"),
    ];
    const file = candidates.find((candidate) => fs.existsSync(candidate));
    if (!file) throw new Error("webhooks.json tidak ditemukan");
    const rows = JSON.parse(fs.readFileSync(file, "utf8"));
    const results = [];
    for (const row of rows) {
      results.push(await this.webhooks.ingest(row.channel, row.body, row.signature));
    }
    return { count: results.length, results };
  }
}
