import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function dataPath(file: string) {
  const candidates = [
    path.resolve(process.cwd(), "../../data", file),
    path.resolve(process.cwd(), "data", file),
    path.resolve(__dirname, "../../../data", file),
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error(`File data ${file} tidak ditemukan`);
  return found;
}

async function main() {
  const master = JSON.parse(fs.readFileSync(dataPath("master.json"), "utf8"));

  await prisma.stockReservation.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.orderEvent.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.orderItemComponent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.inboundEvent.deleteMany();
  await prisma.listingComponent.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.lot.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.user.deleteMany();
  await prisma.syncState.deleteMany();

  for (const warehouse of master.warehouses) {
    await prisma.warehouse.create({ data: warehouse });
  }
  for (const product of master.products) {
    await prisma.product.create({ data: product });
  }
  for (const lot of master.lots) {
    const warehouse = await prisma.warehouse.findUniqueOrThrow({ where: { code: lot.warehouse } });
    const product = await prisma.product.findUniqueOrThrow({ where: { sku: lot.sku } });
    await prisma.lot.create({
      data: {
        lotCode: lot.lot_id,
        warehouseId: warehouse.id,
        productId: product.id,
        expiryDate: new Date(lot.expiry_date),
        unitCost: lot.unit_cost,
        initialOnHand: lot.on_hand,
        onHand: lot.on_hand,
        reserved: 0,
      },
    });
  }
  for (const listing of master.listings) {
    const created = await prisma.listing.create({
      data: { listingSku: listing.listing_sku, name: listing.name },
    });
    for (const component of listing.components) {
      const product = await prisma.product.findUniqueOrThrow({ where: { sku: component.sku } });
      await prisma.listingComponent.create({
        data: { listingId: created.id, productId: product.id, qty: component.qty },
      });
    }
  }

  const users: Array<{ email: string; name: string; role: Role; password: string }> = [
    { email: "admin@ordersync.local", name: "Admin", role: "admin", password: "Admin123!" },
    { email: "operator@ordersync.local", name: "Operator", role: "operator", password: "Operator123!" },
    { email: "viewer@ordersync.local", name: "Viewer", role: "viewer", password: "Viewer123!" },
  ];
  for (const user of users) {
    await prisma.user.create({
      data: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash: await bcrypt.hash(user.password, 10),
      },
    });
  }

  await prisma.syncState.createMany({
    data: [
      { channel: "shopee", cursor: "" },
      { channel: "tiktok", cursor: "" },
    ],
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
