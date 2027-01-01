# DailyInThisEconomy

Aplikasi pencatat keuangan pribadi **offline-first** untuk Android berbasis **React Native + Expo (TypeScript) + SQLite**, dibangun dengan fokus pada privasi lokal, kecepatan input (< 10 detik), fleksibilitas akun Bank/E-Wallet, dan biaya operasional **Rp 0**.

> **Status Rilis:** `v0.2.0` (Android APK via EAS Build Free Tier · ID: `com.kizunak15.financetracker`)

---

## Fitur Utama

- **Offline-First SQLite (`expo-sqlite`):** Semua akun, transaksi, dan pengaturan tersimpan lokal di perangkat tanpa server publik atau langganan berbayar.
- **Aturan Akuntansi Tegas:** Memisahkan pengeluaran riil (`KELUAR`) dari perpindahan saldo (`TRANSFER`, mis. tarik tunai ATM atau top-up e-wallet), `PIUTANG`, dan `PELUNASAN` sehingga **Kuota Aman / Hari** menuju tanggal reset siklus selalu akurat.
- **Akun Fleksibel (Full CRUD):** Tambah, ubah, koreksi saldo nyata (*reconcile* `initial_balance`), dan hapus akun **Bank**, **E-Wallet**, **Tunai**, maupun **Piutang** (dilengkapi 16 preset populer Indonesia: Mandiri, BCA, BRI, BNI, BSI, SeaBank, Bank Jago, Blu, GoPay, OVO, DANA, ShopeePay, LinkAja, Dompet Tunai, Celengan, Piutang).
- **Deteksi Struk & Screenshot (OCR + Parser Indonesia):**
  - Mode **Galeri** & **Kamera** (`expo-image-picker`) terhubung ke API OCR.space opsional (API key disimpan terenkripsi di `expo-secure-store`, tidak pernah di-hardcode).
  - Mode **Tempel Teks (100% Offline)** untuk membaca e-receipt, notifikasi m-banking/e-wallet, atau hasil Google Lens.
  - Parser cerdas (`src/services/receiptParser.ts`) mengenali nominal total, platform, QRIS, tanggal/jam Indonesia, merchant, dan saran kategori.
- **Keamanan Akses Lokal:**
  - Setup **Password Lokal + PIN 6 Digit** dengan *iterated SHA-256 key stretching* (1.200 ronde) + salt acak 32-byte (`expo-crypto`).
  - *Constant-time comparison* (`timingSafeEqual`) & **brute-force exponential lockout** permanen di `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
  - Dukungan **Biometrik** opsional (`expo-local-authentication`), **auto-lock dinamis**, dan tombol kunci manual.
- **Ekspor CSV & Sinkronisasi Dua Arah (GitHub Private Repo):**
  - Ekspor offline ke `keuangan_YYYY-MM-DD.csv` (`expo-file-system` + `expo-sharing`).
  - **Push & Pull CSV** dua arah ke repo GitHub *private* pilihan masing-masing pengguna (mode *Merge* aman atau *Replace* penuh) dengan Fine-grained PAT di `expo-secure-store`.
- **UI Ringan & Anti-Crash:**
  - Animasi pembuka 60fps berbasis `Animated` API native driver (tanpa dependency GIF/Lottie berat).
  - Dilengkapi `ErrorBoundary` lokal dan analisis pendamping Python (`scripts/analyze.py`).

---

## Arsitektur Singkat

```mermaid
flowchart TD
    UI[3 Tab UI: Dashboard / Tambah / Riwayat] --> DB[(expo-sqlite Local DB)]
    UI --> AUTH[AuthService: SHA-256 Stretched + Lockout]
    AUTH --> SS[(expo-secure-store)]
    UI --> OCR[OcrService + ReceiptParser]
    OCR --> SS
    UI --> CSV[CSV Export / Share Sheet]
    UI --> SYNC[SyncService: GitHub Private Repo]
    SYNC --> SS
    SYNC --> GH[(Private Repo: data/keuangan.csv)]
    GH --> PY[scripts/analyze.py - pandas]
```

## Struktur Proyek

```text
├── App.tsx                       # Root navigator, auto-lock, splash & ErrorBoundary
├── src/
│   ├── components/               # SplashAnimation.tsx, ErrorBoundary.tsx
│   ├── db/                       # database.ts (migrasi aman) & queries.ts (CRUD)
│   ├── screens/                  # AuthScreen, DashboardScreen, AddTxScreen, HistoryScreen
│   ├── services/                 # authService, ocrService, receiptParser, csvExport, syncService
│   └── types/                    # finance.ts
├── scripts/
│   ├── analyze.py                # Analisis pandas untuk data/keuangan.csv
│   └── test_receipt_parser.mjs   # Automated tests parser struk & pembayaran
└── docs/prd/                     # Dokumentasi PRD 00–08
```

---

## Menjalankan Secara Lokal

```bash
npm install
npx expo start --tunnel
```

### Pengujian & Verifikasi

```bash
npx tsc --noEmit
node --experimental-strip-types scripts/test_receipt_parser.mjs
```

### Build APK Android (EAS Free Tier)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

### Analisis CSV di Laptop (Opsional)

```bash
python scripts/analyze.py path/ke/data/keuangan.csv
```

---

## Keamanan & Privasi
- Tidak ada token, PAT GitHub, atau OCR API key yang di-hardcode di repository.
- Seluruh kredensial hanya disimpan secara lokal di perangkat melalui `expo-secure-store`.
- Tidak ada telemetri, iklan, atau pelacakan pihak ketiga.

## Dokumentasi PRD
Lihat daftar lengkap spesifikasi produk dan roadmap di [`docs/prd/00_README.md`](docs/prd/00_README.md).

## Lisensi
MIT License — lihat file [`LICENSE`](LICENSE).
