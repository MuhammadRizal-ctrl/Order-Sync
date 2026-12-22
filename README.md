# Order Sync

Sistem operasional yang menarik order Shopee dan TikTok Shop, menyatukan formatnya, lalu menjaga stok gudang per lot sampai order selesai, batal, atau diretur.

## Cara menjalankan

Syarat: Docker dan Docker Compose.

```bash
docker compose up --build
```

Jika perintah `docker compose` tidak tersedia, pakai `docker-compose up --build`.

Setelah sehat:

- UI: http://localhost:8080
- API: http://localhost:3000
- Mock marketplace: http://localhost:4010

Saat API start, migration dijalankan dan data master serta akun contoh di-seed ulang.

### Akun contoh

| Peran | Email | Kata sandi |
| --- | --- | --- |
| admin | admin@ordersync.local | Admin123! |
| operator | operator@ordersync.local | Operator123! |
| viewer | viewer@ordersync.local | Viewer123! |

Alur demo: masuk sebagai operator, tekan **Sinkronkan marketplace**, lalu **Putar ulang webhook tes**.

### Menjalankan tanpa Docker

PostgreSQL lokal harus punya database `ordersync`.

```bash
cp .env.example .env
npm install
npm run prisma:generate -w apps/api
npm run prisma:migrate -w apps/api
npm run prisma:seed -w apps/api
npm run start:dev -w apps/mock-marketplaces
npm run start:dev -w apps/api
npm run dev -w apps/web
```

UI pengembangan: http://localhost:5173

## Test

Mock marketplace dan API harus hidup, database sudah di-seed.

```bash
npm test
```

## Library

- NestJS: struktur API, guard, dan modul tanpa menulis HTTP server dari nol.
- Prisma: migration dan akses PostgreSQL yang eksplisit.
- React + Vite: UI operasional.
- bcryptjs dan JWT: login serta peran.
- HMAC memakai `crypto` bawaan Node.

Alat bantu AI dipakai untuk menyusun rancangan, implementasi, dan test. Aturan bisnis tetap diputuskan dan dituliskan di `docs/DESIGN.md`.

## Dokumen

- [docs/DESIGN.md](docs/DESIGN.md): arsitektur, model data, alur, aturan, dan asumsi.
- [docs/DATA-ISSUES.md](docs/DATA-ISSUES.md): masalah pada data tes dan penanganannya.

## Belum selesai

- Tidak ada antrean pesan terpisah; sync dan webhook diproses sinkron di dalam transaksi.
- Tampilan belum dioptimalkan untuk ponsel.
- Penyesuaian stok manual oleh operator belum ada; koreksi dilakukan lewat data order yang masuk.
