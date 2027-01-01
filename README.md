<div align="center">
  <img src="assets/icon.png" width="112" alt="Logo DailyInThisEconomy" />

  <h1>DailyInThisEconomy</h1>

  <p>
    <strong>Pelacak Keuangan Pribadi Android — Offline-First, Privat, &amp; Biaya Rp 0</strong>
  </p>

  <p>
    <code>v0.2.0</code> · <code>Android 7.0+ (API 24+)</code> · <code>Expo SDK 58</code> · <code>SQLite</code> · <code>MIT License</code>
  </p>

  <p>
    <a href="https://kizunak15.github.io/ExpoGoFinanceTracker/"><strong>Live Website &amp; CSV Analyzer</strong></a>
    ·
    <a href="https://github.com/KizunaK15/ExpoGoFinanceTracker"><strong>Repository &amp; Releases</strong></a>
    ·
    <a href="docs/prd/00_README.md"><strong>Dokumentasi PRD</strong></a>
    ·
    <a href="https://portofolioprima.vercel.app/"><strong>Portofolio</strong></a>
  </p>
</div>

Aplikasi pencatat keuangan pribadi **offline-first** untuk Android berbasis **React Native + Expo SDK 58 (TypeScript) + SQLite**, dibangun dengan fokus pada **privasi lokal**, **kecepatan input (< 10 detik)**, fleksibilitas akun **Bank / E-Wallet**, dan biaya operasional **Rp 0**.

> **Status Rilis:** `v0.2.0` · Android Package: `com.kizunak15.financetracker` · Optimal Hardware Keystore & biometrik di **Android 8.0+ (API 26+)**.

## Ringkasan Fitur

| Kategori | Kemampuan Utama |
| :--- | :--- |
| **Offline-First SQLite** | Seluruh akun, transaksi, dan pengaturan tersimpan lokal (`expo-sqlite`) tanpa server publik atau langganan berbayar. |
| **Akuntansi Presisi** | Memisahkan pengeluaran asli (`KELUAR`) dan pemasukan (`MASUK`) dari `TRANSFER`, `PIUTANG`, serta `PELUNASAN` sehingga **Kuota Aman / Hari** selalu akurat. |
| **Akun Fleksibel (Full CRUD)** | Tambah, ubah, koreksi saldo nyata (*reconcile* `initial_balance`), dan hapus akun **Bank**, **E-Wallet**, **Tunai**, maupun **Piutang** (16 preset populer Indonesia). |
| **OCR Struk & QRIS** | Deteksi otomatis via **Galeri/Kamera** (API OCR.space opsional) atau mode **Tempel Teks (100% offline)** dengan parser cerdas pembayaran Indonesia. |
| **Keamanan Lokal Berlapis** | Salt acak 32-byte, SHA-256 1.200 ronde, *constant-time comparison*, lockout eksponensial anti brute-force, biometrik, dan auto-lock dinamis. |
| **Sinkronisasi & Analitik** | Ekspor CSV offline, **Push & Pull CSV** dua arah ke repo GitHub *private*, web **Client-Side CSV Analyzer**, dan skrip Python `pandas`. |

## Arsitektur Sistem

```mermaid
flowchart TD
    UI["3 Tab UI: Dashboard / Tambah / Riwayat"] --> DB[("expo-sqlite (Local DB)")]
    UI --> AUTH["AuthService: SHA-256 Stretched + Lockout"]
    AUTH --> SS[("expo-secure-store")]
    UI --> OCR["OcrService + ReceiptParser"]
    OCR --> SS
    UI --> CSV["CSV Export / Share Sheet"]
    UI --> SYNC["SyncService: GitHub Private Repo"]
    SYNC --> SS
    SYNC --> GH[("Private Repo: data/keuangan.csv")]
    GH --> WEB["GitHub Pages CSV Analyzer (Browser)"]
    GH --> PY["scripts/analyze.py (pandas)"]
```

## Eksplorasi Teknis (Klik untuk Membuka)

<details>
<summary><b>1. Detail Keamanan &amp; Privasi Lokal</b></summary>

<br/>

- **Kredensial terisolasi:** Tidak ada token, PAT GitHub, atau OCR API key yang di-hardcode di dalam repositori.
- **Penyimpanan aman:** Seluruh secret dan hash autentikasi disimpan di `expo-secure-store` dengan kebijakan `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- **Pertahanan lokal:**
  - Salt acak 32-byte (`expo-crypto`) dengan *iterated SHA-256 key stretching* **1.200 ronde** (`v2`, auto-upgrade dari hash lama saat login).
  - Perbandingan hash *constant-time* (`timingSafeEqual`).
  - **Exponential brute-force lockout** persisten (5x gagal → 30 detik, 10x → 2 menit, 15x → 10 menit).
  - Biometrik opsional (`expo-local-authentication`), auto-lock dinamis (termasuk mode langsung `0` detik), dan tombol kunci manual.
- **Zero telemetry:** Tidak ada iklan, tracker pihak ketiga, atau pengiriman log ke server eksternal.

</details>

<details>
<summary><b>2. OCR Struk &amp; Parser Pembayaran Indonesia</b></summary>

<br/>

- Mendukung input dari **Galeri**, **Kamera** (`expo-image-picker`), maupun mode **Tempel Teks 100% offline**.
- Parser murni TypeScript (`src/services/receiptParser.ts`) mengenali:
  - Nominal total (memprioritaskan baris `total` / `nominal` / `jumlah`).
  - Tipe transaksi (`KELUAR`, `MASUK`, `TRANSFER`) & metode (`QR`, `TRANSFER`, `EWALLET`).
  - 12 bank & e-wallet Indonesia yang otomatis dicocokkan ke akun SQLite pengguna.
  - Tanggal & jam (termasuk nama bulan bahasa Indonesia), nama merchant, dan saran kategori otomatis.
- Teruji otomatis dengan 5 skenario nyata di `scripts/test_receipt_parser.mjs` (`5/5 PASS`).

</details>

<details>
<summary><b>3. Preset Akun &amp; Aturan Akuntansi</b></summary>

<br/>

16 preset akun bawaan untuk mempercepat onboarding pengguna baru:
- **Bank:** Mandiri, BCA, BRI, BNI, BSI, SeaBank, Bank Jago, Blu
- **E-Wallet:** GoPay, OVO, DANA, ShopeePay, LinkAja
- **Lainnya:** Dompet Tunai, Celengan, Piutang

Aturan saldo aktif:
- `TRANSFER` (mis. tarik tunai ATM atau top-up e-wallet) **tidak** dihitung sebagai pengeluaran riil (`KELUAR`).
- `PIUTANG` mengurangi kas aktif (`activeCash`) tetapi **tidak** memotong kuota pengeluaran riil.
- `PELUNASAN` mengembalikan dana dari akun `RECEIVABLE` ke akun Bank/E-Wallet/Tunai.

</details>

<details>
<summary><b>4. Struktur Proyek</b></summary>

<br/>

```text
├── App.tsx                       # Root navigator, auto-lock, splash & ErrorBoundary
├── site/                         # GitHub Pages: landing page, install guide & CSV analyzer
│   ├── index.html
│   └── assets/logo.png
├── src/
│   ├── components/               # SplashAnimation.tsx, ErrorBoundary.tsx
│   ├── db/                       # database.ts (migrasi aman) & queries.ts (CRUD)
│   ├── screens/                  # AuthScreen, DashboardScreen, AddTxScreen, HistoryScreen
│   ├── services/                 # authService, ocrService, receiptParser, csvExport, syncService
│   └── types/                    # finance.ts
├── scripts/
│   ├── analyze.py                # Analisis pandas untuk data/keuangan.csv
│   └── test_receipt_parser.mjs   # Automated test parser struk & pembayaran
├── .github/workflows/            # ci.yml (TypeScript + test) & pages.yml (GitHub Pages)
└── docs/prd/                     # Spesifikasi produk & roadmap PRD 00–08
```

</details>

<details>
<summary><b>5. Panduan Developer, Pengujian &amp; Build APK</b></summary>

<br/>

**Menjalankan secara lokal (Expo Go):**
```bash
npm install
npx expo start --tunnel
```

**Verifikasi TypeScript & Automated Test:**
```bash
npx tsc --noEmit
node --experimental-strip-types scripts/test_receipt_parser.mjs
```

**Build APK Android mandiri (EAS Free Tier):**
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

**Analisis CSV di laptop (opsional):**
```bash
python scripts/analyze.py path/ke/data/keuangan.csv
```

</details>

## Tautan Cepat

- **Website Resmi & CSV Analyzer:** [kizunak15.github.io/ExpoGoFinanceTracker](https://kizunak15.github.io/ExpoGoFinanceTracker/)
- **Repository & Releases APK:** [github.com/KizunaK15/ExpoGoFinanceTracker](https://github.com/KizunaK15/ExpoGoFinanceTracker)
- **Spesifikasi PRD Lengkap:** [`docs/prd/00_README.md`](docs/prd/00_README.md)
- **Portofolio Pengembang:** [portofolioprima.vercel.app](https://portofolioprima.vercel.app/)

## Lisensi

Proyek ini dirilis di bawah **MIT License** — lihat file [`LICENSE`](LICENSE).
