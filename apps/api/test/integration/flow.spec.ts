import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../../src/app.module";
import { PrismaService } from "../../src/prisma.service";

describe("alur sync, webhook, dan concurrency", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token = "";

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    await app.init();
    prisma = app.get(PrismaService);
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "operator@ordersync.local", password: "Operator123!" });
    token = login.body.token;
  });

  afterAll(async () => {
    await app.close();
  });

  it("menolak viewer menjalankan sync", async () => {
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "viewer@ordersync.local", password: "Viewer123!" });
    await request(app.getHttpServer()).post("/sync").set("Authorization", `Bearer ${login.body.token}`).expect(403);
  });

  it("menyimpan hasil yang sama saat sync dan webhook berjalan bersamaan", async () => {
    const sync = request(app.getHttpServer()).post("/sync").set("Authorization", `Bearer ${token}`);
    const replay = request(app.getHttpServer()).post("/demo/replay-webhooks").set("Authorization", `Bearer ${token}`);
    const [syncRes, replayRes] = await Promise.all([sync, replay]);
    expect(syncRes.status).toBeLessThan(500);
    expect(replayRes.status).toBeLessThan(500);

    const orders = await prisma.order.findMany();
    const lots = await prisma.lot.findMany();
    expect(orders.length).toBeGreaterThan(10);
    for (const lot of lots) {
      expect(lot.onHand).toBeGreaterThanOrEqual(0);
      expect(lot.reserved).toBeGreaterThanOrEqual(0);
      expect(lot.reserved).toBeLessThanOrEqual(lot.onHand);
    }
    const expired = lots.find((lot) => lot.lotCode === "L-TEH-00");
    expect(expired?.reserved).toBe(0);
    expect(expired?.onHand).toBe(expired?.initialOnHand);

    const bad = await prisma.issue.findMany({ where: { code: "BAD_SIGNATURE" } });
    expect(bad.length).toBeGreaterThanOrEqual(2);

    const sp1002 = await prisma.order.findUnique({ where: { channel_externalId: { channel: "shopee", externalId: "SP-1002" } } });
    expect(sp1002?.marketplaceStatus).toBe("READY_TO_SHIP");
  });
});
