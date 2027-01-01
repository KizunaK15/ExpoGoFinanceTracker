# PRD — Personal Finance Tracker (Offline-First Mobile)

- **Pemilik:** Prima Aji Setiyawan (`KizunaK15`)
- **Status:** v0.1 MVP (Siap Sprint 8 Jam)
- **Target Rilis Awal:** Pasca-sidang 4 Januari 2027
- **Platform:** Android Pribadi (React Native + Expo, tidak dipublikasikan ke web/Play Store)

## Daftar Dokumen
1. `01_PRODUCT_OVERVIEW.md` — Masalah, tujuan MVP, metrik keberhasilan, dan batasan ruang lingkup.
2. `02_TECH_ARCHITECTURE.md` — Stack teknis, keamanan lokal, dan strategi build pribadi.
3. `03_DATA_SCHEMA.md` — Skema SQLite, aturan akuntansi (`TRANSFER` & `PIUTANG`), dan format CSV.
4. `04_SYNC_INTEGRATION.md` — Ekspor CSV lokal serta spesifikasi sync opsional (GitHub Private Repo / Google Apps Script).
5. `05_UI_UX_FLOW.md` — Alur 3 layar inti agar input selesai di bawah 10 detik.
6. `06_SPRINT_PLAN_8H.md` — Jadwal kerja 8 jam dan skenario uji berbasis data nyata 31 Des 2026.
7. `07_ROADMAP_V02.md` — PRD lanjutan v0.2 (edit transaksi, koreksi kas, login/register lokal aman, sync 2 arah, UI interaktif, analisis Python).
8. `08_OCR_AND_PORTFOLIO_RELEASE.md` — Arsitektur OCR/parser pembayaran, kesiapan repositori GitHub portofolio (`ExpoGoFinanceTracker`), CI, dan roadmap v0.3 + website pendamping.
9. `09_MAINTENANCE_AND_SCALING_FRAMEWORK.md` — Riset sudut pandang pengguna, roadmap profesionalisasi (`v0.2` → `v1.0`), siklus maintenance rutin, dan guardrail anti-regresi sistem.

## Keputusan Kunci
- **Offline-first:** Semua transaksi disimpan lokal di perangkat menggunakan `expo-sqlite`.
- **Single-user:** Tidak ada sistem login multi-user atau backend server publik.
- **Zero-cost:** Seluruh stack menggunakan layanan gratis (Expo, GitHub Free Private Repo / Google Sheets).