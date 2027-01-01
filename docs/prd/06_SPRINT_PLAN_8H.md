# 06 — Sprint Plan 8 Jam & Checklist Uji (Data Nyata 31 Des 2026)

- **Target:** MVP v0.1 Personal Finance Tracker (Offline-First, Rp 0)
- **Repo Sync Private:** `KizunaK15/ExpoGoFinanceTrackerSync` (`data/keuangan.csv`)
- **Build Target:** APK pribadi via EAS Build (`preview` profile)

## Jadwal Kerja 8 Jam
| Blok Waktu | Fokus | Output Utama | Status |
|---|---|---|---|
| **Jam 0–1** | Inisialisasi Proyek & Skema | Expo TS (SDK 58), navigasi 3 tab, skema & seed `expo-sqlite` | Selesai |
| **Jam 1–2.5** | Dashboard & Kalkulasi | Kartu Kas Aktif, Kuota Aman / Hari menuju tgl 25, status harian | Selesai |
| **Jam 2.5–4** | Form Input Cepat (< 10 dtk) | `AddTxScreen` (segmented tipe, chip kategori, validasi angka) | Selesai |
| **Jam 4–5** | Riwayat & Offline CSV Export | `HistoryScreen` + filter + hapus + `csvExport.ts` (`expo-sharing`) | Selesai |
| **Jam 5–6.5** | Integrasi GitHub Sync | `syncService.ts` + `expo-secure-store` + modal Settings PAT | Selesai |
| **Jam 6.5–7.5** | Uji Skenario Nyata & Fix | Verifikasi saldo, `TRANSFER`, `PIUTANG`, CSV, dan GitHub commit | Siap Uji |
| **Jam 7.5–8** | Packaging APK | `eas.json` (`buildType: apk`) & build `.apk` via EAS Free Tier | Siap Build |

## Seed Saldo Awal (per 31 Des 2026)
- `mandiri` (`BANK`): **Rp 648.300**
- `dompet` (`CASH`): **Rp 284.000**
- `piutang` (`RECEIVABLE`): **Rp 25.000**
- **Total Kas Aktif Awal** (`mandiri` + `dompet`): **Rp 932.300**
- `payday_day`: `25`, `monthly_budget`: `1900000`

## Checklist Uji Akuntansi (Berurutan dari Seed Awal)
- [ ] **Uji 1 — `KELUAR` (Makan Rp 16.000, `TUNAI`, dari `dompet`):**
  - `dompet` = Rp 268.000 | `mandiri` = Rp 648.300 | Kas Aktif = Rp 916.300
  - Pengeluaran Riil Hari Ini = **Rp 16.000** (bertambah)
- [ ] **Uji 2 — `TRANSFER` (Tarik Tunai Rp 300.000, `TRANSFER`, `mandiri` → `dompet`):**
  - `mandiri` = Rp 348.300 | `dompet` = Rp 568.000 | Kas Aktif = Rp 916.300 (tetap)
  - Pengeluaran Riil Hari Ini = **Rp 16.000** (tidak bertambah)
- [ ] **Uji 3 — `PIUTANG` (Pinjamkan Rp 25.000, `TUNAI`, `dompet` → `piutang`):**
  - `dompet` = Rp 543.000 | `piutang` = Rp 50.000 | Kas Aktif = Rp 891.300 (berkurang)
  - Pengeluaran Riil Hari Ini = **Rp 16.000** (tidak bertambah)
- [ ] **Uji 4 — `PELUNASAN` (Terima Rp 25.000, `TRANSFER`, `piutang` → `mandiri`):**
  - `piutang` = Rp 25.000 | `mandiri` = Rp 373.300 | Kas Aktif = Rp 916.300 (kembali)
  - Pengeluaran Riil Hari Ini = **Rp 16.000** (tidak bertambah)
- [ ] **Uji 5 — Persistensi Offline:** Tutup paksa Expo Go lalu buka ulang → seluruh transaksi & saldo tetap akurat.
- [ ] **Uji 6 — Hapus Transaksi:** Hapus semua 4 transaksi uji → saldo kembali persis ke seed awal (`mandiri` Rp 648.300, `dompet` Rp 284.000, `piutang` Rp 25.000).
- [ ] **Uji 7 — Export CSV:** Share sheet Android membuka file `keuangan_YYYY-MM-DD.csv` dengan header `id,date,time,tx_type,category,amount,method,source_account_id,target_account_id,note`.
- [ ] **Uji 8 — Sync GitHub:** Commit muncul di `KizunaK15/ExpoGoFinanceTrackerSync` (`data/keuangan.csv`) dengan pesan `sync: update YYYY-MM-DD HH:mm` dan tanpa ada token di source code.
