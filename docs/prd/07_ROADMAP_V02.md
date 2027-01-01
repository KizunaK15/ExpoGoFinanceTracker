# 07 — Roadmap & PRD Lanjutan (v0.2 Personal Edition)

- **Pemilik:** Prima Aji Setiyawan (`KizunaK15`)
- **Baseline:** v0.1 MVP (APK terpasang via EAS Build `preview`, ID: `com.kizunak15.financetracker`)
- **Repo Sync Private:** `KizunaK15/ExpoGoFinanceTrackerSync` (`data/keuangan.csv`)
- **Prinsip Tetap:** Rp 0 (100% free tier), single-user pribadi, *offline-first* (tetap penuh saat offline, sinkronisasi online opsional kapan saja), input cepat **< 10 detik**, tanpa hardcode token/kredensial.

## Tujuan v0.2
Meningkatkan kenyamanan harian, keamanan akses lokal di HP, fleksibilitas koreksi saldo, serta kesiapan pemulihan data (*backup & restore*) tanpa menambah biaya server atau ketergantungan backend publik.

---

## Ruang Lingkup Fitur v0.2

### 1. Identitas Aplikasi & Kebersihan Repo (`P0 — Quick Win`)
- **Penamaan aplikasi:** Mengubah `name` dan `slug` di `app.json` dari `_expo_init` menjadi nama resmi aplikasi (kandidat: **SakuPrima** / **PrimaKas** / **Finance Tracker** — *konfirmasi sebelum build v0.2*).
- **Icon & Splash:** Menyiapkan ikon sederhana di `assets/` agar tampilan launcher Android rapi.
- **Kebersihan repo:** Menghapus folder sisa cache `Microsoft/Windows/PowerShell/ModuleAnalysisCache` dan memperbarui `.gitignore`.

### 2. Keamanan Akses Lokal — Login & Register Pribadi (`P1`)
Karena aplikasi bersifat **single-user pribadi & offline-first** (tanpa backend cloud):
- **Register (setup pertama kali):** Membuat **PIN 6 digit** (atau password lokal) dan pertanyaan/opsi pemulihan lokal.
- **Penyimpanan aman:** Kredensial **tidak** disimpan sebagai plaintext — di-hash dengan *salt* unik (mis. `expo-crypto` SHA-256) lalu disimpan hanya di `expo-secure-store`.
- **Login & Auto-Lock:** Layar kunci otomatis saat aplikasi dibuka dari *cold start* atau kembali dari background > 2 menit.
- **Biometrik opsional:** Dukungan sidik jari / face unlock via `expo-local-authentication` sebagai jalan pintas selain PIN.
- **Fallback tetap offline:** Login & register 100% berjalan tanpa koneksi internet.

### 3. Edit Transaksi & Koreksi Nominal Kas Aktif (`P0`)
- **Edit transaksi:** Ketuk kartu transaksi di `HistoryScreen` untuk membuka modal edit (nominal, tipe, kategori, metode, akun, tanggal/jam, catatan).
- **Koreksi nominal kas aktif (*Reconcile Balance*):** Tombol khusus di `DashboardScreen` / Settings untuk memasukkan saldo nyata di `Mandiri`, `Dompet Tunai`, atau `Piutang`. Sistem otomatis menghitung selisih (`saldo_nyata - saldo_app`) lalu:
  - Opsi A: Mencatat transaksi penyesuaian otomatis (`category: "Koreksi Saldo"`), **atau**
  - Opsi B: Memperbarui `initial_balance` di tabel `accounts`.
- **Pengaturan parameter siklus:** Edit `payday_day` (default `25`) dan `monthly_budget` (default `1900000`) langsung dari layar Settings.

### 4. Sinkronisasi Dua Arah — Online & Offline (`P1`)
- **Push (sudah aktif di v0.1):** Upload CSV ke `KizunaK15/ExpoGoFinanceTrackerSync` (`data/keuangan.csv`).
- **Pull / Restore CSV dari GitHub (baru):** Tarik `data/keuangan.csv` terbaru ke `expo-sqlite` dengan pilihan mode:
  - **Merge (aman):** Tambahkan hanya `id` transaksi yang belum ada di perangkat.
  - **Replace (restore penuh):** Timpa tabel `transactions` lokal setelah konfirmasi ganda + backup CSV lokal otomatis.
- **Indikator status sync:** Menampilkan timestamp *terakhir sync* dan badge status `Offline / Tersinkron`.
- **Tetap bekerja offline:** Semua fitur input, edit, filter, dashboard, dan export CSV lokal berjalan tanpa internet.

### 5. Filter Lanjutan, Pencarian & Rekap Kategori (`P1`)
- **Filter `HistoryScreen`:** Filter kombinasi **Tipe** (`KELUAR`, `MASUK`, `TRANSFER`, `PIUTANG`, `PELUNASAN`) + **Akun** (`Mandiri`, `Dompet`, `Piutang`) + **Search bar** (mencari di `category` atau `note`).
- **Rekap siklus berjalan di `DashboardScreen`:** Hitung otomatis periode siklus aktif (tanggal 25 bulan lalu s.d. tanggal 24 bulan ini), lalu tampilkan breakdown total `KELUAR` per kategori dengan *progress bar* ringan (tanpa library grafik berat).

### 6. Pembaruan Tampilan Interaktif (`P2`)
- **Visual & hierarki:** Desain kartu lebih modern, kontras tinggi (siap dark/light mode opsional), warna status jelas (`KELUAR` merah, `MASUK` hijau, `TRANSFER` biru, `PIUTANG` amber).
- **Progress bar anggaran:** Indikator visual persentase pemakaian **Kuota Harian** dan **Budget Bulanan** (`monthly_budget`).
- **Micro-interaction ringan:** *Haptic feedback* halus (`expo-haptics`) saat simpan transaksi & animasi modal/filter yang responsif.

### 7. Script Analisis Python Pendamping (`P2`)
- Menambahkan `scripts/analyze.py` di laptop untuk membaca `data/keuangan.csv` (hasil pull dari GitHub Private Repo) menggunakan `pandas`:
  - Ringkasan pengeluaran riil (`KELUAR`) vs `TRANSFER` vs `PIUTANG`.
  - Deteksi "bocor halus" (frekuensi & total merchant/kategori kecil berulang, mis. kopi/QR).
  - Proyeksi sisa dana menuju tanggal 25 berikutnya.

---

## Rencana Perubahan Skema & Dependency Tambahan
- **Dependency baru (ringan, Expo SDK 58):**
  - `expo-crypto` (hash + salt PIN/password lokal)
  - `expo-local-authentication` (opsional, login sidik jari/biometrik)
  - `expo-haptics` (opsional, umpan balik ketukan)
- **Perubahan SQLite:** Tidak memerlukan migrasi destruktif. Tabel `accounts`, `transactions`, dan `settings` v0.1 tetap kompatibel; kunci baru disimpan di `settings` (`last_sync_at`, `auth_enabled`, `balance_reconcile_mode`) dan `expo-secure-store` (`auth_pin_hash`, `auth_pin_salt`, `gh_pat_token`, dst.).

## Urutan Implementasi yang Disarankan (Fase v0.2)
1. **Fase 1 (Fondasi & Data):** Polish `app.json` + bersihkan repo + **Edit Transaksi** + **Koreksi Kas Aktif & Settings Budget/Payday**.
2. **Fase 2 (Sync & Insight):** **Pull/Restore GitHub CSV** + filter akun/search + **rekap kategori & progress bar interaktif** di Dashboard.
3. **Fase 3 (Keamanan & Analisis):** **Layar Register/Login lokal (PIN + biometrik opsional)** + **`scripts/analyze.py`**.
4. **Fase 4 (Release v0.2):** Uji regresi seluruh checklist v0.1 + fitur v0.2 → naikkan `version` ke `0.2.0` → `eas build -p android --profile preview` (APK baru menimpa v0.1 tanpa hapus data lokal karena keystore sama).

## Keputusan Final v0.2 (Terkonfirmasi)
1. **Nama resmi aplikasi:** **`DailyInThisEconomy`** (sudah diterapkan di `app.json`, versi `0.2.0`).
2. **Metode keamanan login:** **Keduanya** — password lokal saat setup/register & pemulihan, ditambah **PIN 6 digit / biometrik HP** untuk buka harian cepat.
3. **Mode default koreksi kas aktif:** **Langsung ubah `initial_balance`** di tabel `accounts` (dihitung otomatis dari selisih `saldo_nyata - saldo_app`).
