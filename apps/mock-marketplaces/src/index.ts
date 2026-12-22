import express from "express";
import fs from "fs";
import path from "path";

type Chaos = { failNext: number; rateLimitNext: number };

const chaos: Chaos = { failNext: 0, rateLimitNext: 0 };

function dataDir() {
  const candidates = [
    path.resolve(process.cwd(), "data"),
    path.resolve(process.cwd(), "../../data"),
    path.resolve(__dirname, "../../../data"),
  ];
  const found = candidates.find((dir) => fs.existsSync(path.join(dir, "shopee-orders.json")));
  if (!found) {
    throw new Error("Data tes tidak ditemukan");
  }
  return found;
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(path.join(dataDir(), file), "utf8")) as T;
}

function maybeChaos(res: express.Response): boolean {
  if (chaos.rateLimitNext > 0) {
    chaos.rateLimitNext -= 1;
    res.setHeader("Retry-After", "1");
    res.status(429).json({ error: "rate_limited" });
    return true;
  }
  if (chaos.failNext > 0) {
    chaos.failNext -= 1;
    res.status(500).json({ error: "marketplace_unavailable" });
    return true;
  }
  return false;
}

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/chaos", (req, res) => {
  chaos.failNext = Number(req.body?.failNext ?? 0);
  chaos.rateLimitNext = Number(req.body?.rateLimitNext ?? 0);
  res.json(chaos);
});

app.get("/shopee/orders", (req, res) => {
  if (maybeChaos(res)) return;
  const pages = readJson<Array<{ more: boolean; next_cursor: string; order_list: unknown[] }>>("shopee-orders.json");
  const cursor = String(req.query.cursor ?? "");
  const index = cursor === "" ? 0 : Number(cursor) - 1;
  const page = pages[index];
  if (!page) {
    res.status(400).json({ error: "invalid_cursor" });
    return;
  }
  res.json(page);
});

app.get("/tiktok/orders", (req, res) => {
  if (maybeChaos(res)) return;
  const pages = readJson<Array<{ data: { orders: unknown[]; next_page_token: string } }>>("tiktok-orders.json");
  const token = String(req.query.page_token ?? "");
  const index = token === "" ? 0 : token === "tt-page-2" ? 1 : -1;
  const page = pages[index];
  if (!page) {
    res.status(400).json({ error: "invalid_page_token" });
    return;
  }
  res.json(page);
});

app.get("/fixtures/webhooks", (_req, res) => {
  res.json(readJson("webhooks.json"));
});

app.get("/fixtures/master", (_req, res) => {
  res.json(readJson("master.json"));
});

const port = Number(process.env.MOCK_PORT ?? 4010);
app.listen(port, () => {
  console.log(`Mock marketplace listening on ${port}`);
});
