import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "docs/assets/screenshots");
fs.mkdirSync(outDir, { recursive: true });

const base = process.env.ORDER_SYNC_UI ?? "http://localhost:8080";

async function waitReady(page, selector) {
  await page.waitForSelector(selector, { timeout: 15000 });
  await page.waitForTimeout(400);
}

async function shot(page, name) {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log("saved", name);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await waitReady(page, "h1");
await page.fill('input[type="password"]', "");
await shot(page, "01-login.png");

await page.fill('input[autocomplete="username"]', "operator@ordersync.local");
await page.fill('input[type="password"]', "Operator123!");
await page.click('button[type="submit"]');
await page.waitForURL(`${base}/`);
await waitReady(page, ".kpi strong");
await shot(page, "02-overview.png");

await page.goto(`${base}/orders`, { waitUntil: "networkidle" });
await waitReady(page, "tbody tr");
await shot(page, "03-orders.png");

await page.locator("tbody tr.clickable").first().click();
await waitReady(page, ".drawer");
await page.waitForSelector(".drawer >> text=Stock Allocation", { timeout: 10000 });
await shot(page, "04-order-drawer.png");
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

const detailHref = await page.locator('a[href^="/orders/"]').first().getAttribute("href");
await page.goto(`${base}${detailHref}`, { waitUntil: "networkidle" });
await waitReady(page, "text=Item");
await shot(page, "05-order-detail.png");

await page.goto(`${base}/stock`, { waitUntil: "networkidle" });
await waitReady(page, "tbody tr");
await shot(page, "06-inventory.png");
await page.locator("tbody tr.clickable").first().click();
await page.waitForTimeout(300);
await shot(page, "07-inventory-lots.png");

await page.fill('input[placeholder="Cari SKU atau lot"]', "L-TEH-00");
await page.waitForTimeout(200);
await page.locator("tbody tr.clickable").first().click();
await page.waitForSelector("text=Kedaluwarsa", { timeout: 5000 });
await shot(page, "08-inventory-expired-lot.png");

await page.goto(`${base}/issues`, { waitUntil: "networkidle" });
await waitReady(page, "tbody tr");
await shot(page, "09-issues.png");

await page.goto(`${base}/reports`, { waitUntil: "networkidle" });
await waitReady(page, "text=Shopee");
await shot(page, "10-reports.png");

await page.goto(`${base}/integrasi`, { waitUntil: "networkidle" });
await waitReady(page, "text=Sync berhasil");
await shot(page, "11-integration.png");

await page.goto(`${base}/aktivitas`, { waitUntil: "networkidle" });
await waitReady(page, "tbody tr");
await shot(page, "12-activity.png");

await browser.close();
