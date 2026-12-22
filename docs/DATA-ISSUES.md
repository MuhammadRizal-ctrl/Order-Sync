# Masalah pada data tes

| Masalah | Contoh | Penanganan |
| --- | --- | --- |
| Order dobel | `SP-1003`, `TT-2001`, `TT-2006` | Snapshot disimpan dengan kunci hash. Proyeksi memakai versi terbaru yang sah. |
| Snapshot mundur | `SP-1005` dan `TT-2001` kembali `UNPAID` dengan waktu lebih lama | Snapshot diurutkan menurut waktu marketplace. Versi lama tidak menimpa status yang lebih maju. |
| Status mundur dengan waktu lebih baru | `SP-1001` menjadi `UNPAID` setelah `READY_TO_SHIP` | Transisi ditolak dan dicatat `ILLEGAL_TRANSITION`. |
| Halaman tidak urut waktu | Halaman 3 Shopee | Semua snapshot dikumpulkan, lalu diurutkan sebelum diproyeksikan. |
| Webhook tidak urut | `s-evt-13` datang sebelum `s-evt-12` | Webhook diurutkan menurut `occurred_at`, bukan urutan kirim. |
| Webhook usang | `s-evt-04` pada `SP-1010`, `t-evt-03` pada `TT-2004` | Kejadian yang lebih lama dari versi order diabaikan. |
| Webhook dobel | `s-evt-01` dikirim dua kali | `event_id` unik. Kiriman kedua tidak mengubah stok. |
| Signature salah | `s-evt-03` untuk `SP-1002`, `t-evt-06` untuk `TT-2005` | HMAC gagal. Event ditolak. `SP-1002` tetap siap kirim, `TT-2005` tetap selesai. |
| SKU tidak dikenal | `SP-1007` | Order `INVALID`, stok tidak disentuh. |
| Qty nol | `SP-1008` | Order `INVALID`. |
| Order tanpa item | `TT-2008` | Order `INVALID`. |
| Total tidak cocok | `SP-1011` total 100000, baris 120000 | Order diproses memakai harga baris dan ditandai `TOTAL_MISMATCH`. |
| Line item dobel | `TT-2001`, `TT-2002` | Qty digabung per SKU listing. |
| Transisi setelah batal | `s-evt-07` pada `SP-1003`, `s-evt-14` pada `SP-1009` | Status batal bersifat terminal. |
| Order webhook tidak ada | `TT-9999` | Masuk `UNKNOWN_ORDER`. |
| Retur melebihi qty | `SP-1010` | Retur dipotong sampai sisa qty. Kelebihan dicatat. |
| Batal item setelah kirim | `s-evt-11` pada `SP-1001` | Diperlakukan sebagai retur GOOD. |
| Lot kedaluwarsa | `L-TEH-00` | Tidak dialokasikan. |
| Stok tidak cukup | Keripik dan bundel | Order masuk `WAITING_STOCK`, lalu dicoba lagi saat stok kembali. |
| API gagal atau dibatasi | Mock dapat mengembalikan `500` dan `429` | Klien sync mengulang dengan backoff dan menghormati `Retry-After`. |
