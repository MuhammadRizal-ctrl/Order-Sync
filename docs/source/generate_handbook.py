#!/usr/bin/env python3
"""Generate docs/ORDER_SYNC_PRODUCT_HANDBOOK.pdf as a 16:9 editorial handbook."""

from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"
SHOTS = DOCS / "assets" / "screenshots"
BRAND = DOCS / "assets" / "brand"
FONTS = DOCS / "assets" / "fonts"
OUT = DOCS / "ORDER_SYNC_PRODUCT_HANDBOOK.pdf"

pdfmetrics.registerFont(TTFont("Manrope", str(FONTS / "Manrope-Regular.ttf")))
pdfmetrics.registerFont(TTFont("Manrope-Medium", str(FONTS / "Manrope-Medium.ttf")))
pdfmetrics.registerFont(TTFont("Manrope-SemiBold", str(FONTS / "Manrope-SemiBold.ttf")))
pdfmetrics.registerFont(TTFont("Manrope-Bold", str(FONTS / "Manrope-Bold.ttf")))
pdfmetrics.registerFont(TTFont("SourceSans3", str(FONTS / "SourceSans3-Regular.ttf")))
pdfmetrics.registerFont(TTFont("SourceSans3-Medium", str(FONTS / "SourceSans3-Medium.ttf")))
pdfmetrics.registerFont(TTFont("SourceSans3-Semibold", str(FONTS / "SourceSans3-Semibold.ttf")))
pdfmetrics.registerFont(TTFont("IBMPlexMono", str(FONTS / "IBMPlexMono-Regular.ttf")))
pdfmetrics.registerFont(TTFont("IBMPlexMono-Medium", str(FONTS / "IBMPlexMono-Medium.ttf")))

W, H = 960, 540
BLUE = HexColor("#357EC3")
BLUE_DARK = HexColor("#1E5A96")
GOLD = HexColor("#D4A017")
PAPER = HexColor("#F6F3EC")
INK = HexColor("#1C2430")
MUTED = HexColor("#5E6872")
LINE = HexColor("#D8D1C4")
SOFT = HexColor("#EFEAE1")
CODE_BG = HexColor("#F3EEE4")

DISPLAY = "Manrope-SemiBold"
DISPLAY_MED = "Manrope-Medium"
DISPLAY_BOLD = "Manrope-Bold"
BODY = "SourceSans3"
BODY_MED = "SourceSans3-Medium"
BODY_SEMI = "SourceSans3-Semibold"
MONO = "IBMPlexMono"
MONO_MED = "IBMPlexMono-Medium"


def wrap(text, font, size, width):
    words = str(text).split()
    lines, current = [], ""
    for word in words:
        trial = word if not current else f"{current} {word}"
        if pdfmetrics.stringWidth(trial, font, size) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [""]


class Handbook:
    def __init__(self):
        self.c = canvas.Canvas(str(OUT), pagesize=(W, H))
        self.c.setTitle("Order Sync — Product & Technical Handbook")
        self.c.setAuthor("Order Sync technical handover")
        self.c.setFont(BODY, 12)
        self.page = 0
        self.section = ""

    def save(self):
        self.c.save()
        strip_unused_helvetica(OUT)

    def new(self, section, title, subtitle=None):
        if self.page:
            self.c.showPage()
        self.page += 1
        self.section = section
        self.c.setFillColor(PAPER)
        self.c.rect(0, 0, W, H, fill=1, stroke=0)
        self.c.setFillColor(BLUE)
        self.c.rect(0, H - 8, W, 8, fill=1, stroke=0)
        self.c.setFillColor(GOLD)
        self.c.rect(0, H - 11, 120, 3, fill=1, stroke=0)
        self.c.setFillColor(MUTED)
        self.c.setFont(DISPLAY_MED, 10)
        self.c.drawString(36, H - 32, section)
        self.c.setFillColor(INK)
        self.c.setFont(DISPLAY, 26)
        self.c.drawString(36, H - 60, title)
        y = H - 80
        if subtitle:
            self.c.setFillColor(MUTED)
            self.c.setFont(BODY, 12)
            for line in wrap(subtitle, BODY, 12, 880):
                self.c.drawString(36, y, line)
                y -= 16
        self.c.setStrokeColor(LINE)
        self.c.line(36, 28, W - 36, 28)
        self.c.setFillColor(MUTED)
        self.c.setFont(BODY, 9)
        self.c.drawString(36, 16, "Order Sync  ·  Product & Technical Handbook")
        self.c.setFont(MONO, 9)
        self.c.drawRightString(W - 36, 16, f"{self.page:02d}")
        return y - 10

    def text(self, x, y, text, size=12, font=BODY, color=INK, width=420, leading=16):
        self.c.setFillColor(color)
        self.c.setFont(font, size)
        for line in wrap(text, font, size, width):
            self.c.drawString(x, y, line)
            y -= leading
        return y

    def bullets(self, x, y, items, width=420, size=12, leading=16, numbered=False):
        for index, item in enumerate(items, start=1):
            if numbered:
                self.c.setFillColor(BLUE_DARK)
                self.c.setFont(BODY_MED, size)
                self.c.drawString(x, y, f"{index}.")
                y = self.text(x + 16, y, item, size=size, width=width - 16, leading=leading) - 4
            else:
                self.c.setFillColor(BLUE)
                self.c.circle(x + 3, y + 3, 1.8, fill=1, stroke=0)
                y = self.text(x + 12, y, item, size=size, width=width - 12, leading=leading) - 4
        return y

    def h(self, x, y, label, size=16, font=DISPLAY):
        self.c.setFillColor(BLUE_DARK)
        self.c.setFont(font, size)
        self.c.drawString(x, y, label)
        return y - (size + 6)

    def table(self, x, y, headers, rows, widths, row_h=20, font=10.5, col_fonts=None):
        total = sum(widths)
        self.c.setFillColor(BLUE_DARK)
        self.c.rect(x, y - row_h, total, row_h, fill=1, stroke=0)
        self.c.setFillColor(white)
        self.c.setFont(BODY_MED, font)
        cx = x
        baseline = y - row_h + (row_h - font) / 2 + 1
        for header, width in zip(headers, widths):
            self.c.drawString(cx + 6, baseline, header)
            cx += width
        y -= row_h
        for i, row in enumerate(rows):
            self.c.setFillColor(SOFT if i % 2 == 0 else white)
            self.c.rect(x, y - row_h, total, row_h, fill=1, stroke=0)
            self.c.setStrokeColor(LINE)
            self.c.rect(x, y - row_h, total, row_h, fill=0, stroke=1)
            self.c.setFillColor(INK)
            cx = x
            baseline = y - row_h + (row_h - font) / 2 + 1
            for index, (value, width) in enumerate(zip(row, widths)):
                face = (col_fonts[index] if col_fonts else BODY)
                self.c.setFont(face, font)
                text = str(value)
                while pdfmetrics.stringWidth(text, face, font) > width - 12 and len(text) > 3:
                    text = text[:-2]
                self.c.drawString(cx + 6, baseline, text)
                cx += width
            y -= row_h
        return y - 26

    def code(self, x, y, lines, width=880, size=10):
        leading = 14
        height = 12 + len(lines) * leading
        self.c.setFillColor(CODE_BG)
        self.c.roundRect(x, y - height + 10, width, height, 3, fill=1, stroke=0)
        self.c.setFillColor(INK)
        self.c.setFont(MONO, size)
        cursor = y
        for line in lines:
            self.c.drawString(x + 10, cursor, line)
            cursor -= leading
        return y - height - 4

    def image(self, path, x, y, w, h):
        self.c.setStrokeColor(LINE)
        self.c.setFillColor(white)
        self.c.rect(x - 1, y - 1, w + 2, h + 2, fill=1, stroke=1)
        self.c.drawImage(ImageReader(str(path)), x, y, width=w, height=h, mask="auto", preserveAspectRatio=True, anchor="c")

    def box(self, x, y, w, h, fill=white):
        self.c.setFillColor(fill)
        self.c.setStrokeColor(LINE)
        self.c.roundRect(x, y, w, h, 4, fill=1, stroke=1)

    def caption(self, x, y, text, width=400):
        return self.text(x, y, text, size=10, color=MUTED, width=width, leading=13)


def strip_unused_helvetica(path: Path):
    import fitz

    doc = fitz.open(path)
    font_xrefs = set()
    for page in doc:
        for xref in page.get_contents():
            stream = doc.xref_stream(xref)
            cleaned = stream.replace(b"BT /F1 12 Tf 14.4 TL ET\n", b"").replace(b"BT /F1 12 Tf 14.4 TL ET", b"")
            if cleaned != stream:
                doc.update_stream(xref, cleaned)
        kind, value = doc.xref_get_key(page.xref, "Resources/Font")
        if kind == "xref":
            font_xrefs.add(int(value.split()[0]))
        elif kind == "dict" and "/F1" in value:
            doc.xref_set_key(page.xref, "Resources/Font/F1", "null")
    for xref in font_xrefs:
        kind, value = doc.xref_get_key(xref, "F1")
        if kind != "null":
            doc.xref_set_key(xref, "F1", "null")
    tmp = path.with_suffix(".tmp.pdf")
    doc.save(tmp, garbage=4, deflate=True)
    doc.close()
    tmp.replace(path)


def cover(doc: Handbook):
    c = doc.c
    doc.page = 1
    c.setFillColor(PAPER)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(BLUE)
    c.rect(620, 0, 340, H, fill=1, stroke=0)
    c.setFillColor(GOLD)
    c.rect(620, 0, 6, H, fill=1, stroke=0)
    logo = BRAND / "naturanest-logo.png"
    c.drawImage(ImageReader(str(logo)), 680, 400, width=220, height=64, mask="auto", preserveAspectRatio=True)
    c.setFillColor(white)
    c.setFont(BODY, 11)
    c.drawString(680, 372, "PT Ramajaya Inovasi Indonesia")
    c.drawString(680, 356, "Naturanest Group")
    c.setFont(BODY, 10)
    c.drawString(680, 70, "Tulungagung, Jawa Timur")
    c.setFont(MONO, 10)
    c.drawString(680, 54, "naturanest.id")

    c.setFillColor(BLUE_DARK)
    c.setFont(DISPLAY_MED, 12)
    c.drawString(48, 430, "Product & Technical Handbook")
    c.setFillColor(INK)
    c.setFont(DISPLAY_BOLD, 42)
    c.drawString(48, 372, "Order Sync")
    c.setFillColor(MUTED)
    c.setFont(BODY, 14)
    c.drawString(48, 344, "Console operasi order marketplace dan stok gudang")
    c.setStrokeColor(GOLD)
    c.setLineWidth(1.5)
    c.line(48, 328, 168, 328)
    c.setFillColor(INK)
    c.setFont(BODY, 12)
    lines = [
        "Disiapkan untuk PT Ramajaya Inovasi Indonesia",
        "Dokumen handover produk dan teknis",
    ]
    y = 292
    for line in lines:
        c.drawString(48, y, line)
        y -= 20
    c.setFont(BODY, 12)
    c.drawString(48, y, "Versi ")
    version_x = 48 + pdfmetrics.stringWidth("Versi ", BODY, 12)
    c.setFont(MONO, 11)
    c.drawString(version_x, y, "1.0")
    date_x = version_x + pdfmetrics.stringWidth("1.0", MONO, 11)
    c.setFont(BODY, 12)
    c.drawString(date_x, y, "  ·  23 Desember 2026")
    y -= 20
    c.setFont(BODY, 12)
    c.drawString(48, y, "Cakupan: aplikasi Order Sync di repository ini")
    c.setFillColor(MUTED)
    c.setFont(BODY, 10)
    c.drawString(48, 48, "Dokumen ini menjelaskan implementasi yang sudah diverifikasi, bukan rencana produk.")
    c.setFont(MONO, 9)
    c.drawRightString(580, 24, "01")


def build():
    doc = Handbook()
    cover(doc)

    y = doc.new("Pendahuluan", "Informasi dokumen", "Tujuan, pembaca, cakupan, dan convention yang dipakai di dokumen ini.")
    y = doc.h(36, y, "Tujuan")
    y = doc.text(36, y, "Dokumen ini menjadi referensi resmi untuk memahami, memakai, memasang, dan merawat Order Sync. Isinya diambil dari kode, schema, dan aplikasi yang sedang berjalan.", width=880)
    y -= 10
    y = doc.h(36, y, "Pembaca")
    y = doc.text(36, y, "Manajemen memakai bagian awal untuk memahami fungsi produk dan system limitations. Operator memakai user guide. Developer dan reviewer memakai bagian teknis. Maintainer memakai bagian operasi dan handover.", width=880)
    y -= 10
    y = doc.table(36, y, ["Item", "Nilai"], [
        ["Versi dokumen", "1.0"],
        ["Tanggal", "23 Desember 2026"],
        ["Produk", "Order Sync"],
        ["Bahasa UI", "Bahasa Indonesia, istilah teknis dipertahankan"],
        ["Source of truth", "Kode, schema, dan aplikasi yang berjalan"],
    ], [170, 710], row_h=22, font=11, col_fonts=[BODY_MED, BODY])
    doc.text(36, y, "Angka laporan pada dokumen ini diambil dari test data yang sedang berjalan saat handbook disusun. Jika seed dijalankan ulang, angka dapat berubah setelah sinkronisasi dan replay webhook.", width=880, size=11, color=MUTED, leading=14)

    y = doc.new("Pendahuluan", "Ringkasan eksekutif", "Order Sync menyatukan order Shopee dan TikTok Shop, lalu menjaga stok gudang per lot.")
    y = doc.text(36, y, "Aplikasi ini adalah tool operasi internal. Sistem menarik order dari dua channel, menormalkan status, mengalokasikan stok multi-gudang, mencatat masalah data, dan menampilkan omzet, HPP, serta laba.", width=880)
    y -= 12
    cards = [
        ("24 order", "Hasil projection test data setelah sinkronisasi dan webhook."),
        ("2 channel", "Shopee dan TikTok Shop melalui mock API."),
        ("2 gudang", "GDG-TA dilayani sebelum GDG-SBY."),
        ("3 role", "Admin, operator, dan viewer."),
    ]
    for i, (title, body) in enumerate(cards):
        x = 36 + (i % 4) * 226
        doc.box(x, y - 86, 214, 86, white)
        doc.c.setFillColor(BLUE)
        doc.c.setFont(DISPLAY, 16)
        doc.c.drawString(x + 12, y - 28, title)
        doc.text(x + 12, y - 48, body, size=11, width=190, color=MUTED, leading=14)
    y -= 108
    y = doc.h(36, y, "Nilai operasional")
    doc.text(36, y, "Tim operasi mendapat satu daftar order lintas marketplace dengan status canonical. Stok dialokasikan per lot secara FEFO, termasuk bundle dan antrean waiting stock. Masalah data seperti signature salah atau illegal transition tercatat untuk ditinjau. Laporan omzet, HPP, dan laba dihitung dari hasil projection, bukan dari input manual.", width=880)

    y = doc.new("Pendahuluan", "Konteks bisnis", "Situs resmi Naturanest menampilkan penjualan melalui TikTok Shop dan Shopee Mall. Order Sync menjawab kebutuhan operasi order dan stok, tanpa mengklaim hasil bisnis yang belum diukur.")
    items = [
        ("Banyak sumber order", "Shopee dan TikTok memakai format dan status yang berbeda. Sistem menormalkannya ke model canonical."),
        ("Konsistensi stok", "Stok dihitung per lot dan gudang. Order tidak boleh membuat stok negatif."),
        ("Stok terbatas", "Jika stok kurang, order menunggu. Order yang lebih dulu membutuhkan stok dilayani lebih dulu."),
        ("Kesalahan data", "Test data memuat duplikat, urutan terbalik, signature salah, dan SKU tidak dikenal."),
        ("Operational visibility", "Console menampilkan order, stok, masalah, laporan, dan Jejak Aktivitas."),
        ("Pelaporan", "HPP dihitung dari harga beli lot yang reserved, consumed, atau rusak."),
    ]
    for i, (title, body) in enumerate(items):
        x = 36 + (i % 3) * 304
        yy = y - (i // 3) * 130
        doc.box(x, yy - 112, 292, 112)
        doc.c.setFillColor(BLUE_DARK)
        doc.c.setFont(DISPLAY, 13)
        doc.c.drawString(x + 12, yy - 24, title)
        doc.text(x + 12, yy - 46, body, size=11, width=268, leading=14)

    y = doc.new("Produk", "Cakupan produk", "Modul yang benar-benar ada di aplikasi, beserta system limitations.")
    y = doc.table(36, y, ["Modul", "Fungsi yang tersedia"], [
        ["Ringkasan", "KPI, antrean perhatian, status sinkronisasi, distribusi order"],
        ["Order", "Daftar, cari, filter, pagination, drawer, halaman detail"],
        ["Inventori", "Stok per SKU dan lot, gudang, kedaluwarsa, harga beli"],
        ["Masalah", "Daftar issue, filter, tandai selesai untuk operator dan admin"],
        ["Laporan", "Omzet, HPP, laba, perbandingan marketplace, stock movement"],
        ["Integrasi", "Hasil sinkronisasi terakhir serta aksi sinkronisasi dan replay"],
        ["Aktivitas", "Gabungan order, stock movement, dan masalah"],
    ], [140, 740], row_h=22, font=11)
    y = doc.h(36, y, "System limitations")
    doc.text(36, y, "Integrasi memakai mock marketplace lokal, bukan API production Shopee atau TikTok. Console tidak menyediakan penyesuaian stok manual, upload katalog, atau pembuatan order. Sinkronisasi dan webhook diproses secara synchronous, tanpa message queue terpisah. Halaman integrasi juga tidak menampilkan connection health langsung ke marketplace.", width=880)

    y = doc.new("Produk", "Arsitektur sistem", "Komponen yang sudah diverifikasi pada docker-compose dan kode aplikasi.")
    boxes = [
        (36, 318, 200, 82, "Console React", "Port 8080. Vite saat development, nginx di Docker."),
        (286, 318, 200, 82, "API NestJS", "Port 3000. Auth, sinkronisasi, webhook, dan projection."),
        (536, 318, 200, 82, "PostgreSQL 16", "Host 5433. Menyimpan master, log, dan projection."),
        (286, 176, 200, 82, "Projection engine", "Menyusun status, lalu mengalokasikan stok FEFO di dalam API."),
        (536, 176, 200, 82, "Mock marketplace", "Port 4010. Meniru Shopee dan TikTok Shop."),
        (786, 176, 138, 82, "Test data", "Order, webhook, dan master JSON."),
    ]
    for x, yy, w, h, title, body in boxes:
        doc.box(x, yy, w, h, white)
        doc.c.setFillColor(BLUE_DARK)
        doc.c.setFont(DISPLAY, 11)
        doc.c.drawString(x + 10, yy + h - 22, title)
        doc.text(x + 10, yy + h - 40, body, size=10.5, width=w - 20, color=MUTED, leading=13)
    doc.c.setStrokeColor(BLUE)
    doc.c.setLineWidth(1.2)
    doc.c.line(236, 359, 286, 359)
    doc.c.line(486, 359, 536, 359)
    doc.c.line(386, 318, 386, 258)
    doc.c.line(486, 338, 511, 338)
    doc.c.line(511, 338, 511, 217)
    doc.c.line(511, 217, 536, 217)
    doc.c.line(736, 217, 786, 217)
    doc.caption(36, 148, "Operator memakai console. Console memanggil API. API membaca dan menulis PostgreSQL, menarik order dari mock, dan menerima webhook. Setiap sinkronisasi atau webhook yang diterima memicu projection ulang.", 880)
    doc.caption(36, 112, "Nginx dan Vite meneruskan /api ke API. Mock membaca test data. PostgreSQL tidak terhubung langsung ke mock. Tidak ada layanan pihak ketiga lain yang terpasang.", 880)

    y = doc.new("Produk", "Feature overview", "Kemampuan yang terpasang, dikelompokkan menurut pekerjaan operator.")
    features = [
        ("Sinkronisasi", "Menarik semua halaman order, retry saat 429 atau 5xx, dan menyimpan snapshot secara idempotent."),
        ("Webhook HMAC", "Memverifikasi raw body. Signature salah ditolak dari projection dan dicatat sebagai masalah."),
        ("Normalisasi", "Status Shopee dan TikTok dipetakan ke status canonical. Baris SKU yang duplicate digabung."),
        ("Alokasi lot", "Urutan FEFO, prioritas gudang, lalu kode lot. Lot kedaluwarsa tidak dipakai."),
        ("Bundle", "Listing dipecah ke SKU gudang. Jika satu komponen kurang, seluruh order ditahan."),
        ("Batal dan retur", "Pembatalan melepas atau mengembalikan stok sesuai status. Retur rusak tidak kembali ke stok jual."),
        ("HPP dan laba", "HPP diambil dari lot terkait. Omzet dihitung dari kuantitas yang masih berlaku."),
        ("Hak akses", "Viewer hanya membaca. Operator dan admin dapat sinkronisasi, replay, dan menandai issue selesai."),
    ]
    for i, (title, body) in enumerate(features):
        x = 36 + (i % 2) * 456
        yy = y - (i // 2) * 78
        doc.box(x, yy - 66, 444, 66)
        doc.c.setFillColor(BLUE_DARK)
        doc.c.setFont(DISPLAY, 12)
        doc.c.drawString(x + 12, yy - 20, title)
        doc.text(x + 12, yy - 38, body, size=11, width=420, leading=14)

    y = doc.new("Produk", "Alur operasional utama", "Tidak semua order melewati setiap tahap. Kasus khusus dijelaskan di bawah alur.")
    steps = [
        ("1", "Masuk", "Sinkronisasi atau webhook membawa order."),
        ("2", "Validasi", "SKU, kuantitas, dan signature dicek."),
        ("3", "Status", "Hanya transisi maju yang diterima."),
        ("4", "Stok", "Stok dibutuhkan saat siap kirim."),
        ("5", "Alokasi", "Jika cukup, lot ditahan. Jika tidak, menunggu."),
        ("6", "Selesai", "Reservation di-consume saat dikirim."),
        ("7", "Koreksi", "Batal atau retur menyesuaikan stok."),
    ]
    for i, (num, title, body) in enumerate(steps):
        x = 36 + i * 130
        doc.c.setFillColor(BLUE)
        doc.c.circle(x + 18, y - 10, 12, fill=1, stroke=0)
        doc.c.setFillColor(white)
        doc.c.setFont(DISPLAY, 10)
        doc.c.drawCentredString(x + 18, y - 14, num)
        doc.c.setFillColor(INK)
        doc.c.setFont(DISPLAY, 11)
        doc.c.drawString(x, y - 40, title)
        doc.text(x, y - 56, body, size=10.5, width=120, color=MUTED, leading=13)
        if i < len(steps) - 1:
            doc.c.setStrokeColor(LINE)
            doc.c.line(x + 34, y - 10, x + 126, y - 10)
    y -= 128
    y = doc.h(36, y, "Kasus khusus")
    doc.text(36, y, "Order UNPAID tidak menahan stok. Order INVALID tidak menyentuh stok. Status CANCELLED bersifat terminal, sehingga transisi sesudahnya ditolak. Order COMPLETED hanya dapat dikoreksi melalui retur. Webhook untuk order yang belum ada dicatat sebagai UNKNOWN_ORDER, lalu ikut diproses projection setelah sinkronisasi.", width=880)

    y = doc.new("User guide", "Memulai", "Masuk ke console, lalu kenali navigasi sebelum menjalankan alur harian.")
    login_shot = SHOTS / "01-login-card.png"
    doc.image(login_shot if login_shot.exists() else SHOTS / "01-login.png", 530, 78, 390, 346)
    y = doc.h(36, y, "Tujuan", 14)
    y = doc.text(36, y, "Membuka Order Sync dan masuk dengan akun operasional.", width=450, size=11, leading=14)
    y -= 6
    y = doc.h(36, y, "Langkah", 14)
    y = doc.bullets(36, y, [
        "Buka http://localhost:8080 pada Docker, atau http://localhost:5173 saat development.",
        "Isi email akun, lalu tekan Masuk.",
        "Periksa role di footer sidebar.",
    ], width=450, size=11, leading=14, numbered=True)
    y = doc.h(36, y, "Akun contoh", 14)
    y = doc.table(36, y, ["Role", "Email"], [
        ["Admin", "admin@ordersync.local"],
        ["Operator", "operator@ordersync.local"],
        ["Viewer", "viewer@ordersync.local"],
    ], [100, 250], row_h=20, font=10, col_fonts=[BODY, MONO])
    doc.caption(36, y, "Kata sandi akun contoh ada di README. Jangan menaruh kata sandi pada dokumen presentasi.", 450)
    y -= 28
    y = doc.h(36, y, "Hasil dan catatan", 14)
    doc.text(36, y, "Setelah login, halaman Ringkasan terbuka. Menu Workspace berisi Ringkasan, Order, Inventori, Masalah, dan Laporan. Menu Sistem berisi Integrasi Marketplace dan Jejak Aktivitas. Keluar menghapus token di browser.", width=450, size=11, leading=14)

    y = doc.new("User guide", "Panduan Ringkasan", "Halaman ini menjawab apa yang sedang terjadi dan apa yang perlu ditangani.")
    doc.image(SHOTS / "annotated" / "02-overview.png", 36, 70, 560, 350)
    y = doc.h(620, 424, "Cara membaca", 14)
    y = doc.text(620, y, "Empat angka di atas merangkum total order, order yang menunggu stok, masalah terbuka, dan unit tersedia.", width=300, size=11, leading=14)
    y -= 6
    y = doc.bullets(620, y, [
        "Bagian Perlu perhatian menampilkan order tidak valid dan issue terbuka.",
        "Daftar issue terhubung ke halaman Masalah.",
        "Integrasi hanya menampilkan hasil sinkronisasi terakhir.",
        "Tombol sinkronisasi dan replay hanya tampil untuk admin dan operator.",
    ], width=300, size=11, leading=14)
    y -= 4
    doc.caption(620, y, "Unit tersedia = onHand − reserved, termasuk lot kedaluwarsa.", 300)
    doc.caption(36, 54, "Screenshot aktual dari http://localhost:8080 setelah login sebagai operator.", 560)

    y = doc.new("User guide", "Manajemen order", "Cari, filter, dan buka detail tanpa meninggalkan daftar.")
    doc.image(SHOTS / "annotated" / "03-orders.png", 36, 70, 560, 350)
    y = doc.h(620, 424, "Langkah", 14)
    y = doc.bullets(620, y, [
        "Cari ID order atau nama pembeli.",
        "Filter marketplace, status, dan tanggal. Pencarian serta tanggal diproses di client.",
        "Bandingkan status marketplace dan status Pemenuhan. Keduanya tampil terpisah.",
        "Klik baris untuk membuka drawer. Tautan Detail membuka halaman order.",
    ], width=300, size=11, leading=14, numbered=True)
    y -= 4
    doc.caption(620, y, "Setiap halaman menampilkan 10 baris. Omzet memakai nilai projection, bukan selalu total marketplace.", 300)

    y = doc.new("User guide", "Detail order dan lifecycle", "Contoh aktual: Shopee SP-1005, Paket Sarapan.")
    doc.image(SHOTS / "05-order-detail.png", 36, 128, 500, 300)
    doc.image(SHOTS / "04-order-drawer.png", 548, 148, 376, 235)
    doc.caption(36, 112, "Halaman detail menampilkan pembeli, status, omzet, HPP, laba, item, alokasi stok, dan jejak status.", 500)
    doc.caption(548, 132, "Drawer kanan dipakai untuk inspeksi cepat dari daftar order.", 370)
    doc.text(36, 78, "SP-1005 memiliki kuantitas 2, satu dibatalkan, omzet Rp 180.000, HPP Rp 107.000, dan laba Rp 73.000. Alokasi memakai L-KOP-01, L-TEH-01, dan L-GLA-02, masing-masing berstatus Terpakai.", width=880, size=11, leading=14)

    y = doc.new("User guide", "Manajemen inventori", "Stok dikelompokkan per SKU. Rincian lot dibuka sesuai kebutuhan.")
    doc.image(SHOTS / "06-inventory.png", 36, 128, 500, 300)
    doc.image(SHOTS / "annotated" / "07-inventory-lots.png", 548, 148, 376, 235)
    doc.caption(36, 112, "Ringkasan SKU menampilkan tersedia, ditahan, dan jumlah lot.", 500)
    doc.caption(548, 132, "Lot menampilkan gudang, kedaluwarsa, harga beli, dan status.", 376)
    doc.text(36, 78, "Cari SKU atau kode lot, lalu filter gudang GDG-TA atau GDG-SBY. Indikator lot meliputi Tersedia, Stok rendah, Segera kedaluwarsa, Habis, dan Kedaluwarsa. Halaman ini tidak menyediakan aksi ubah stok manual.", width=880, size=11, leading=14)

    y = doc.new("User guide", "Lot dan aturan alokasi", "Contoh database: L-TEH-00 kedaluwarsa 15 November 2026, onHand 4, reserved 0.")
    doc.image(SHOTS / "08-inventory-expired-lot.png", 36, 118, 500, 300)
    y = doc.h(556, 424, "Aturan yang berlaku", 14)
    y = doc.text(556, y, "Lot dipilih menurut tanggal kedaluwarsa, lalu prioritas gudang, lalu kode lot. GDG-TA berprioritas 1 dan GDG-SBY berprioritas 2.", width=360, size=11, leading=14)
    y -= 6
    y = doc.bullets(556, y, [
        "Pembanding kedaluwarsa adalah waktu order mulai membutuhkan stok.",
        "L-TEH-00 tidak dialokasikan. Test memastikan reserved tetap 0.",
        "Status reservation: Ditahan, Terpakai, Retur baik, dan Rusak.",
    ], width=360, size=11, leading=14)
    y -= 4
    doc.caption(556, y, "Kolom Tersedia di UI = onHand − reserved, dan belum mengecualikan lot kedaluwarsa.", 360)
    doc.caption(36, 102, "Pencarian L-TEH-00 menampilkan status Kedaluwarsa pada lot tersebut.", 500)

    y = doc.new("User guide", "Masalah dan exception", "Halaman ini adalah review queue, bukan automatic retry.")
    doc.image(SHOTS / "annotated" / "09-issues.png", 36, 70, 560, 350)
    y = doc.h(620, 424, "Cara menindaklanjuti", 14)
    y = doc.bullets(620, y, [
        "Filter status, tingkat, dan kategori.",
        "Baca pesan issue untuk mengetahui order atau webhook yang terkait.",
        "Admin atau operator dapat menandai issue selesai.",
    ], width=300, size=11, leading=14, numbered=True)
    y -= 4
    doc.text(620, y, "Kategori mencakup webhook ditolak, data tidak valid, stok tidak cukup, retur berlebih, dan transisi ditolak. Menutup issue tidak mengubah order atau stok. Jika kondisi masih terjadi, projection ulang dapat membuat issue yang sama, kecuali issue itu sudah ditandai selesai dengan kode, order, dan pesan yang sama.", width=300, size=11, leading=14)

    y = doc.new("User guide", "Laporan", "Angka berikut adalah hasil test data yang sedang berjalan saat dokumen disusun.")
    doc.image(SHOTS / "annotated" / "10-reports.png", 36, 70, 548, 342)
    y = doc.table(604, 424, ["Marketplace", "Omzet", "HPP", "Laba"], [
        ["Shopee", "649.000", "694.500", "-45.500"],
        ["TikTok", "1.288.000", "767.000", "521.000"],
    ], [68, 78, 78, 78], row_h=20, font=10)
    y = doc.h(604, y, "Cara menghitung", 14)
    doc.text(604, y, "Omzet adalah kuantitas tersisa dikali harga baris. Order batal, belum bayar, atau tidak valid beromzet 0. HPP adalah kuantitas lot yang reserved, consumed, atau rusak dikali harga beli lot. Laba adalah omzet dikurangi HPP. Stock movement yang ditampilkan meliputi Reservasi, Pengeluaran, dan Retur baik.", width=320, size=11, leading=14)

    y = doc.new("User guide", "Integrasi marketplace", "Sinkronisasi dan webhook dijalankan terhadap mock lokal yang meniru test data.")
    doc.image(SHOTS / "11-integration.png", 36, 70, 530, 331)
    y = doc.h(586, 424, "Menyinkronkan order", 14)
    y = doc.text(586, y, "Sinkronisasi mengambil dan memperbarui data order dari channel yang terhubung.", width=338, size=11, leading=14)
    y -= 4
    y = doc.bullets(586, y, [
        "Buka Integrasi Marketplace, atau gunakan tombol yang sama di Ringkasan.",
        "Tekan Sinkronkan marketplace.",
        "Tunggu proses selesai, lalu periksa hasil dan lastError jika ada.",
    ], width=338, size=11, leading=14, numbered=True)
    y -= 4
    doc.text(586, y, "Shopee memakai GET /orders dengan cursor. TikTok memakai GET /orders dengan page_token. Client retry hingga 6 kali saat 429 atau 5xx. Tombol Putar ulang webhook tes menjalankan replay dari data/webhooks.json. Halaman ini tidak mengukur koneksi langsung ke marketplace.", width=338, size=11, leading=14)

    y = doc.new("User guide", "Aktivitas dan audit trail", "Halaman Jejak Aktivitas menggabungkan tiga sumber yang sudah ada di API.")
    doc.image(SHOTS / "12-activity.png", 36, 70, 548, 342)
    y = doc.h(604, 424, "Yang tercatat", 14)
    y = doc.text(604, y, "Jejak ini membantu menelusuri kejadian operasional. Ini bukan audit log login atau perubahan role.", width=320, size=11, leading=14)
    y -= 6
    doc.bullets(604, y, [
        "Order: pembaruan marketplace terakhir.",
        "Stok: StockMovement, maksimal 200 baris terbaru dari API.",
        "Masalah: Issue beserta waktu dibuat.",
        "Jejak per order juga ada di halaman detail, dari OrderEvent.",
        "Filter sumber membantu menelusuri kejadian.",
    ], width=320, size=11, leading=14)

    y = doc.new("Teknis", "Tech stack", "Versi mengikuti package.json dan image Docker yang dipakai repository.")
    y = doc.table(36, y, ["Layer", "Teknologi", "Catatan"], [
        ["Frontend", "React 18, Vite 6, React Router 6", "TypeScript, Lucide, Geist dan Inter"],
        ["Backend", "NestJS 10, Prisma 6", "JWT, bcryptjs, rawBody untuk HMAC"],
        ["Database", "PostgreSQL 16", "Migration Prisma"],
        ["Mock", "Express", "Data JSON serta mode 429 dan 500"],
        ["Runtime", "Node 22 Alpine", "Image Docker multi-stage"],
        ["Orchestration", "Docker Compose", "postgres, mock, api, web"],
        ["Test", "Jest dan Supertest", "Unit test engine dan alur concurrency"],
    ], [120, 280, 480], row_h=22, font=11, col_fonts=[BODY_MED, MONO, BODY])
    doc.caption(36, y, "Tidak ada Redis, message broker, atau layanan cloud yang terpasang.", 880)

    y = doc.new("Teknis", "Database design", "ERD disederhanakan dari schema.prisma. Semua entity di bawah ada di migration awal.")
    entities = [
        (40, 360, 110, "User"), (170, 360, 110, "Warehouse"), (300, 360, 110, "Product"),
        (430, 360, 110, "Lot"), (560, 360, 110, "Listing"), (690, 360, 150, "ListingComponent"),
        (40, 258, 110, "Order"), (170, 258, 110, "OrderItem"), (310, 258, 150, "OrderItemComponent"),
        (490, 258, 140, "StockReservation"), (660, 258, 140, "StockMovement"),
        (40, 162, 110, "OrderEvent"), (180, 162, 120, "InboundEvent"), (330, 162, 110, "Issue"),
        (470, 162, 110, "SyncState"),
    ]
    doc.c.setStrokeColor(BLUE)
    doc.c.setLineWidth(1)
    for x1, y1, x2, y2 in [
        (410, 378, 430, 378),
        (670, 378, 690, 378),
        (225, 396, 225, 408), (225, 408, 485, 408), (485, 408, 485, 396),
        (150, 276, 170, 276), (280, 276, 310, 276),
        (95, 258, 95, 198),
        (150, 258, 150, 238), (150, 238, 385, 238), (385, 238, 385, 198),
        (485, 360, 485, 294),
        (140, 258, 140, 236), (140, 236, 545, 236), (545, 236, 545, 258),
    ]:
        doc.c.line(x1, y1, x2, y2)
    for x, yy, w, name in entities:
        doc.box(x, yy, w, 36, white)
        doc.c.setFillColor(INK)
        doc.c.setFont(MONO, 9)
        doc.c.drawCentredString(x + w / 2, yy + 13, name)
    doc.caption(36, 132, "Relasi utama: Warehouse dan Product 1—n Lot; Listing 1—n ListingComponent; Order 1—n OrderItem, OrderEvent, Issue, dan StockReservation; Lot 1—n StockReservation. InboundEvent adalah log masuk yang menjadi sumber projection. StockMovement dan SyncState berdiri sendiri.", 880)
    doc.caption(36, 96, "Uang disimpan sebagai integer rupiah. Waktu disimpan UTC. Migration awal tidak memuat CHECK constraint stok; konsistensi dijaga allocation engine. initialOnHand tidak berubah; onHand dan reserved adalah hasil projection.", 880)

    y = doc.new("Teknis", "Dokumentasi API", "Semua route di bawah ada pada AppController. Contoh sudah di-sanitize.")
    y = doc.table(36, y, ["Method", "Path", "Auth", "Fungsi"], [
        ["GET", "/health", "Tidak", "Cek proses API"],
        ["POST", "/auth/login", "Tidak", "Menerbitkan JWT 12 jam"],
        ["GET", "/auth/me", "JWT", "Identitas token"],
        ["GET", "/orders", "JWT", "Daftar order, filter status dan channel"],
        ["GET", "/orders/:id", "JWT", "Detail, item, event, reservation, issue"],
        ["GET", "/stock", "JWT", "Lot beserta gudang dan produk"],
        ["GET", "/movements", "JWT", "200 stock movement terbaru"],
        ["GET", "/issues", "JWT", "Daftar issue"],
        ["POST", "/issues/:id/resolve", "Admin/Operator", "Tandai selesai"],
        ["GET", "/reports/marketplaces", "JWT", "Aggregate per channel"],
        ["GET", "/dashboard", "JWT", "KPI dan status sinkronisasi"],
        ["POST", "/sync", "Admin/Operator", "Tarik kedua marketplace"],
        ["POST", "/webhooks/:channel", "HMAC", "Terima kejadian marketplace"],
        ["POST", "/demo/replay-webhooks", "Admin/Operator", "Replay webhook test"],
    ], [70, 210, 130, 470], row_h=20, font=10, col_fonts=[MONO_MED, MONO, BODY, BODY])

    y = doc.new("Teknis", "Contoh request dan response", "Contoh diambil dari API lokal. Token tidak dicantumkan.")
    y = doc.h(36, y, "POST /auth/login", 13, font=MONO_MED)
    y = doc.code(36, y, [
        'POST /auth/login',
        '{"email":"operator@ordersync.local","password":"<password>"}',
    ], width=880, size=10)
    y = doc.text(36, y, "Response sukses memuat token dan user. Email atau password salah menghasilkan 401.", width=880, size=11, leading=14)
    y -= 8
    y = doc.h(36, y, "GET /dashboard", 13, font=MONO_MED)
    y = doc.text(36, y, "Response saat dokumen disusun: orders 24, waiting 0, issues 13, availableUnits 26. Sinkronisasi Shopee dan TikTok tanpa lastError.", width=880, size=11, leading=14)
    y -= 8
    y = doc.h(36, y, "GET /orders/:id", 13, font=MONO_MED)
    y = doc.text(36, y, "Path memakai id internal order, bukan externalId. Contoh SP-1005: buyerName eka.wulandari, marketplaceStatus COMPLETED, fulfillmentStatus CONSUMED, revenue 180000, hpp 107000, profit 73000.", width=880, size=11, leading=14)
    y -= 8
    y = doc.h(36, y, "POST /webhooks/:channel", 13, font=MONO_MED)
    y = doc.text(36, y, "Webhook memungkinkan mock marketplace mengirim pemberitahuan ketika data order berubah. Raw body ditandatangani HMAC-SHA256 melalui header x-signature atau field signature. Response sukses berbentuk duplicate false dan accepted true. Signature salah tetap tercatat sebagai kejadian, tetapi accepted menjadi false dan issue BAD_SIGNATURE dibuat.", width=880, size=11, leading=14)
    y -= 14
    y = doc.h(36, y, "Error penting", 14)
    y = doc.table(36, y, ["Kode", "Kapan muncul"], [
        ["401", "Token tidak ada, tidak valid, atau login gagal"],
        ["403", "Viewer memanggil sinkronisasi, replay, atau resolve"],
        ["500", "Kegagalan sinkronisasi, misalnya mock tidak tersedia setelah 6 percobaan"],
    ], [80, 800], row_h=20, font=11, col_fonts=[MONO_MED, BODY])
    doc.caption(36, y, "Webhook tidak memakai JWT. Duplikat event_id mengembalikan duplicate true dan tidak mengubah stok.", 880)

    y = doc.new("Teknis", "Alur integrasi dan webhook", "Setiap kejadian yang diterima memicu projection ulang seluruh data order.")
    steps = [
        ("1. Terima", "Sinkronisasi menarik halaman. Webhook membaca raw body."),
        ("2. Simpan", "InboundEvent unik per channel dan eventKey."),
        ("3. Kunci", "pg_advisory_xact_lock(872364) di dalam transaksi."),
        ("4. Susun", "Snapshot lalu webhook diurutkan menurut waktu."),
        ("5. Alokasi", "Hitung ulang lot dari initialOnHand."),
        ("6. Tulis", "Ganti projection order, reservation, movement, dan issue terbuka."),
    ]
    for i, (title, body) in enumerate(steps):
        x = 36 + (i % 3) * 304
        yy = 328 - (i // 3) * 112
        doc.box(x, yy, 292, 96)
        doc.c.setFillColor(BLUE_DARK)
        doc.c.setFont(DISPLAY, 13)
        doc.c.drawString(x + 12, yy + 66, title)
        face = MONO if i == 2 else BODY
        doc.text(x + 12, yy + 44, body, size=11 if i != 2 else 10, font=face, width=268, leading=14)
    doc.caption(36, 118, "Urutan ini membuat hasil akhir tidak bergantung pada urutan kedatangan. Konsekuensinya: setiap kejadian menghitung ulang seluruh order. Pendekatan ini cocok untuk volume test data. Untuk skala lebih besar, projection per order adalah arah improvement.", 880)

    y = doc.new("Teknis", "Keamanan dan data integrity", "Hanya kontrol yang ada di kode yang dicantumkan.")
    y = doc.table(36, y, ["Kontrol", "Implementasi"], [
        ["Authentication", "JWT Bearer, masa berlaku 12 jam"],
        ["Authorization", "RolesGuard pada sinkronisasi, replay, dan resolve"],
        ["Password", "bcrypt hash, bukan teks biasa"],
        ["Webhook", "HMAC-SHA256 hex dan timingSafeEqual"],
        ["Idempotency", "InboundEvent unik; webhook duplicate tidak mengubah stok"],
        ["Concurrency", "Advisory lock transaksi saat recompute"],
        ["Stok", "Engine menolak onHand atau reserved yang tidak konsisten"],
        ["Secret", "JWT_SECRET dan webhook secret dari environment"],
    ], [160, 720], row_h=22, font=11, col_fonts=[BODY_MED, BODY])
    doc.text(36, y, "Tidak ada refresh token, rate limit API sendiri, atau audit login. CORS dibatasi CORS_ORIGIN. Helmet atau WAF tidak terpasang. Secret default hanya untuk environment test lokal.", width=880, size=12, leading=16)

    y = doc.new("Operasi", "Prerequisites dan environment", "Perintah mengikuti README dan docker-compose.yml.")
    y = doc.table(36, y, ["Kebutuhan", "Keterangan"], [
        ["Docker dan Compose", "Cara utama menjalankan seluruh stack"],
        ["Node.js 22", "Untuk mode development dan test"],
        ["PostgreSQL", "Docker memakai host 5433. .env.example lokal memakai 5432"],
        ["Available ports", "8080 UI, 3000 API, 4010 mock"],
    ], [180, 700], row_h=22, font=11)
    y = doc.h(36, y, "Environment variables")
    y = doc.table(36, y, ["Nama", "Fungsi"], [
        ["DATABASE_URL", "Koneksi PostgreSQL"],
        ["JWT_SECRET", "Signing JWT"],
        ["PORT / MOCK_PORT", "Port API dan mock"],
        ["SHOPEE_BASE_URL / TIKTOK_BASE_URL", "Alamat mock atau pengganti"],
        ["SHOPEE_WEBHOOK_SECRET / TIKTOK_WEBHOOK_SECRET", "HMAC secret"],
        ["CORS_ORIGIN", "Origin console yang diizinkan"],
    ], [360, 520], row_h=20, font=10, col_fonts=[MONO, BODY])
    doc.caption(36, y, "Salin .env.example ke .env untuk mode tanpa Docker. Jangan memakai secret test di environment production.", 880)

    y = doc.new("Operasi", "Setup lokal", "Dua jalur yang tersedia di repository.")
    y = doc.text(36, y, "Jika repository belum ada di lokal, clone dari remote lebih dahulu.", width=880, size=12)
    y = doc.code(36, y - 4, ["git clone https://github.com/MuhammadRizal-ctrl/Order-Sync.git"], width=880, size=10)
    y = doc.h(36, y, "Satu perintah dengan Docker", 14)
    y = doc.code(36, y, ["docker compose up --build"], width=880, size=11)
    y = doc.text(36, y, "Jika plugin compose tidak ada, gunakan docker-compose up --build. Setelah service healthy, UI ada di 8080, API di 3000, dan mock di 4010.", width=880, size=12, leading=16)
    y -= 8
    y = doc.h(36, y, "Tanpa Docker", 14)
    y = doc.code(36, y, [
        "cp .env.example .env",
        "npm install",
        "npm run prisma:generate -w apps/api",
        "npm run prisma:migrate -w apps/api",
        "npm run prisma:seed -w apps/api",
        "npm run start:dev -w apps/mock-marketplaces",
        "npm run start:dev -w apps/api",
        "npm run dev -w apps/web",
    ], width=880, size=10)
    doc.caption(36, y, "Siapkan PostgreSQL dan database ordersync. .env.example menunjuk localhost:5432. UI development ada di http://localhost:5173. Seed menghapus dan mengisi ulang master serta akun.", 880)

    y = doc.new("Operasi", "Deployment dan maintenance", "Bagian ini memisahkan prosedur yang sudah ada dari rekomendasi.")
    y = doc.h(36, y, "Yang sudah implemented")
    y = doc.text(36, y, "Image web membangun frontend dan menyajikannya lewat nginx. Image API menjalankan prisma migrate deploy, seed, lalu node dist/src/main.js. Seed pada start container API mereset data. Perilaku ini cocok untuk demo, bukan production. Log proses tersedia melalui docker-compose logs.", width=880)
    y -= 10
    y = doc.h(36, y, "Rekomendasi, belum implemented")
    y = doc.bullets(36, y, [
        "Matikan seed otomatis sebelum memakai data sungguhan.",
        "Ganti JWT_SECRET dan webhook secret.",
        "Backup volume PostgreSQL pgdata secara berkala.",
        "Tambah health monitoring di luar GET /health.",
        "Jangan mengandalkan mock marketplace di luar environment test.",
    ], width=880, size=12, leading=16)
    doc.caption(36, y, "Tidak ada CI pipeline, manifest Kubernetes, atau prosedur backup otomatis di repository.", 880)

    y = doc.new("QA dan handover", "Testing dan QA", "Hasil di bawah diverifikasi pada 23 Desember 2026 dengan npm test.")
    y = doc.table(36, y, ["Suite", "Kasus", "Hasil"], [
        ["Unit", "Tolak signature salah", "Lulus"],
        ["Unit", "Gabung baris TikTok duplicate", "Lulus"],
        ["Unit", "Tolak transisi mundur atau terminal", "Lulus"],
        ["Unit", "Abaikan snapshot usang, jangan pakai lot kedaluwarsa", "Lulus"],
        ["Unit", "Order belakangan tidak menyalip antrean SKU", "Lulus"],
        ["Integrasi", "Viewer ditolak menjalankan sinkronisasi", "Lulus"],
        ["Integrasi", "Sinkronisasi dan webhook bersamaan menjaga stok", "Lulus"],
    ], [110, 560, 210], row_h=20, font=10.5)
    y = doc.text(36, y, "Ringkasan eksekusi: 2 suite lulus, 7 test lulus, 0 gagal. Perintahnya npm test. Syaratnya mock dan API hidup, serta database sudah di-seed.", width=880, size=12, leading=16)
    y -= 8
    y = doc.h(36, y, "Manual verification")
    doc.bullets(36, y, [
        "Login dengan tiap role dan pastikan viewer tidak melihat aksi tulis.",
        "Jalankan sinkronisasi, lalu replay webhook. Buka order, inventori, masalah, dan laporan.",
        "Pastikan L-TEH-00 tidak reserved untuk order.",
    ], width=880, size=12, leading=16, numbered=True)

    y = doc.new("QA dan handover", "Troubleshooting")
    y = doc.table(36, y, ["Gejala", "Kemungkinan sebab", "Tindakan"], [
        ["UI 8080 lama", "Image web belum di-rebuild", "docker-compose up --build web"],
        ["API gagal start", "Postgres belum healthy atau path dist", "Cek log api dan health postgres"],
        ["Sinkronisasi gagal", "Mock mati atau 429/5xx beruntun", "Cek port 4010 dan lastError"],
        ["401 di UI", "Token habis atau hilang", "Login ulang"],
        ["403 saat sinkronisasi", "Login sebagai viewer", "Pakai operator atau admin"],
        ["Data hilang", "Container API restart dan seed ulang", "Expected pada setup demo saat ini"],
    ], [160, 300, 420], row_h=22, font=10.5, col_fonts=[BODY, BODY, MONO])
    y -= 6
    doc.text(36, y, "Jika sinkronisasi gagal, periksa lastError di Ringkasan atau Integrasi Marketplace. Jika UI masih menampilkan tampilan lama setelah perubahan frontend, rebuild image web. Pada setup demo saat ini, restart container API memang mengisi ulang test data.", width=880)

    y = doc.new("QA dan handover", "Limitations, improvements, dan handover")
    y = doc.h(36, y, "Known limitations")
    y = doc.bullets(36, y, [
        "Full projection, tanpa message queue.",
        "Tidak ada penyesuaian stok manual.",
        "Integrasi production marketplace belum ada.",
        "README masih menyebut UI belum dioptimalkan untuk mobile. Console sudah punya layout sempit, tetapi fokusnya desktop.",
        "DESIGN.md menyebut CHECK constraint stok, tetapi migration awal tidak memuat constraint itu.",
    ], width=880, size=12, leading=16)
    y -= 6
    y = doc.h(36, y, "Improvements")
    y = doc.bullets(36, y, [
        "Matikan seed otomatis sebelum data operasional.",
        "Projection per order untuk volume yang lebih besar.",
        "Tambah constraint stok di database dan integrasi marketplace production.",
    ], width=880, size=12, leading=16)
    y -= 6
    y = doc.h(36, y, "Checklist handover")
    doc.bullets(36, y, [
        "Stack dapat dijalankan dengan satu perintah.",
        "Akun contoh, dokumen design, catatan test data, dan test tersedia.",
        "Handbook ini menjadi referensi produk dan teknis.",
    ], width=880, size=12, leading=16)

    y = doc.new("QA dan handover", "Glossary dan referensi")
    y = doc.table(36, y, ["Istilah", "Arti dalam Order Sync"], [
        ["SKU", "Kode produk gudang atau listing marketplace"],
        ["Lot", "Batch stok dengan kedaluwarsa dan harga beli"],
        ["FEFO", "First Expired First Out"],
        ["HPP", "Harga pokok penjualan dari lot terkait"],
        ["Webhook", "Event masuk yang diverifikasi HMAC"],
        ["Projection", "Hitung ulang status dan stok dari log kejadian"],
        ["WAITING_STOCK", "Order butuh stok tetapi belum terpenuhi"],
    ], [150, 730], row_h=20, font=11, col_fonts=[MONO_MED, BODY])
    y = doc.h(36, y, "Referensi")
    y = doc.bullets(36, y, [
        "README.md — cara menjalankan dan akun contoh.",
        "docs/DESIGN.md — design dan asumsi bisnis.",
        "docs/DATA-ISSUES.md — masalah test data dan penanganannya.",
        "https://naturanest.id/ — identitas perusahaan yang diamati untuk dokumen ini.",
        "Brand guideline resmi tidak ditemukan. Warna biru, cream, dan aksen honey diturunkan dari situs resmi.",
    ], width=880, size=12, leading=16)

    doc.save()
    print(f"wrote {OUT} pages={doc.page}")


if __name__ == "__main__":
    build()
