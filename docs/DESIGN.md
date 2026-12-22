# Rancangan Order Sync

## Arsitektur

Tiga proses berjalan bersama PostgreSQL:

1. Mock marketplace menyajikan data tes Shopee dan TikTok, termasuk mode gagal dan rate limit.
2. API NestJS menarik order, menerima webhook, memproyeksikan status serta stok, dan melayani UI.
3. UI React dipakai tim operasional.

Setiap sync atau webhook yang diterima memicu proyeksi ulang seluruh order dari log kejadian. Pendekatan ini dipilih karena data tes datang dobel, terlambat, dan tidak berurutan. Hasil akhir tidak bergantung pada urutan kedatangan.

Perubahan stok dilindungi `pg_advisory_xact_lock` dan constraint `onHand >= 0`, `reserved >= 0`, `reserved <= onHand`.

## Model data

- Master: `Warehouse`, `Product`, `Listing`, `ListingComponent`, `Lot`.
- `Lot.initialOnHand` tidak berubah. `onHand` dan `reserved` adalah hasil proyeksi.
- `InboundEvent` menyimpan payload mentah. Kunci unik `(channel, eventKey)` membuat sync dan webhook idempoten.
- `Order` dan `OrderItem` adalah proyeksi kanonik.
- `StockReservation` mencatat lot yang ditahan, dikonsumsi, dikembalikan, atau dihapus karena rusak.
- `OrderEvent` dan `StockMovement` adalah jejak audit.
- `Issue` menampung data yang perlu dilihat operator.
- `User.role` membedakan `admin`, `operator`, dan `viewer`.

Uang disimpan sebagai integer rupiah. Waktu disimpan UTC.

## Alur order dan stok

1. Sync membaca semua halaman. Klien mengulang permintaan saat `429` atau `5xx`.
2. Order Shopee dan TikTok dinormalisasi ke status kanonik. Baris dengan SKU listing yang sama digabung.
3. Webhook diverifikasi dengan HMAC-SHA256 hex terhadap body mentah.
4. Snapshot diurutkan menurut `update_time`. Webhook diurutkan menurut `occurred_at`.
5. Status hanya boleh maju. Transisi mundur atau ilegal dicatat dan diabaikan.
6. Stok dikunci saat order pertama kali membutuhkan barang, yaitu `READY_TO_SHIP`, `SHIPPED`, atau `COMPLETED`.
7. Alokasi memakai FEFO, lalu prioritas gudang, lalu kode lot. Lot kedaluwarsa tidak dipakai.
8. Order hanya dialokasi jika semua komponen tersedia. Jika tidak, order menunggu.
9. Order yang lebih dulu membutuhkan stok dilayani lebih dulu. Order belakangan tidak boleh mengambil SKU yang sedang ditunggu order lebih awal.
10. Setelah stok kembali karena batal atau retur GOOD, antrean tunggu dicoba lagi.

## Aturan bisnis dan asumsi

- `RETRY_SHIP` Shopee diperlakukan sebagai `READY_TO_SHIP` karena barang masih harus disiapkan.
- `AWAITING_SHIPMENT` TikTok = `READY_TO_SHIP`, `IN_TRANSIT` = `SHIPPED`, `DELIVERED` = `COMPLETED`.
- `UNPAID` tidak menahan stok, supaya order yang belum dibayar tidak mengunci gudang.
- Prioritas gudang lebih kecil dilayani lebih dulu: GDG-TA sebelum GDG-SBY.
- Tanggal pembanding kedaluwarsa adalah waktu order mulai membutuhkan stok.
- Bundel dipecah ke SKU gudang. Kekurangan satu komponen menahan seluruh order.
- Batal sebelum kirim melepas reservasi.
- Batal setelah `SHIPPED` dan sebelum `COMPLETED` mengembalikan barang sebagai GOOD ke lot asal, karena pada data tes pembatalan masih bisa terjadi setelah status kirim.
- Batal item setelah kirim diperlakukan sebagai retur GOOD.
- Retur `GOOD` menambah `onHand` lot asal. Retur `DAMAGED` tidak menambah stok jual dan tetap masuk HPP.
- Qty retur atau batal item dibatasi sisa qty. Kelebihan masuk masalah.
- `COMPLETED` tidak bisa dibatalkan lewat perubahan status. Koreksi hanya lewat retur.
- HPP = jumlah qty lot yang masih tertahan, terkonsumsi, atau rusak dikali harga beli lot.
- Omzet = qty yang masih berlaku dikali harga baris. Order batal, belum bayar, atau tidak valid beromzet 0.
- Jika `total_amount` tidak sama dengan jumlah baris, order tetap diproses dan ditandai.
- Order tidak valid tidak menyentuh stok.
- Signature salah ditolak dan tidak mengubah order.
- Webhook untuk order yang belum ada dicatat sebagai masalah. Setelah order muncul dari sync, webhook ikut diproyeksikan.
- Peran: viewer hanya membaca; operator boleh sync, memutar webhook, dan menutup masalah; admin memiliki hak yang sama pada aplikasi ini.

## Alasan proyeksi ulang

Menghitung ulang dari log lebih mahal daripada update inkremental, tetapi data uji kecil dan syarat utamanya adalah hasil akhir yang benar saat kejadian datang dobel atau terbalik. Untuk skala lebih besar, log yang sama bisa diproyeksikan per order, dengan kunci yang sama.
