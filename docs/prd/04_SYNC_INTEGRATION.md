# 04 — Ekspor CSV & Integrasi Sinkronisasi

## Mode Utama: Offline CSV Export (Wajib MVP)
- Mengubah seluruh baris tabel `transactions` menjadi string CSV UTF-8.
- Menyimpan file sementara di `FileSystem.documentDirectory` dengan nama `keuangan_YYYY-MM-DD.csv`.
- Membuka dialog share bawaan Android (`expo-sharing`) agar pengguna bisa mengirim ke Google Drive, WhatsApp pribadi, atau laptop.

## Opsi Sync A — GitHub Private Repo (Cocok untuk Analisis Python)
- **Endpoint:** `PUT https://api.github.com/repos/KizunaK15/{private-repo}/contents/data/keuangan.csv`
- **Otentikasi:** *Fine-grained Personal Access Token* (PAT) dengan izin terbatas `Contents: Read & Write` khusus 1 repo *private*.
- **Penyimpanan Token:** Input manual di layar Settings → disimpan via `expo-secure-store`.
- **Alur:**
  1. `GET` file saat ini untuk mengambil `sha` terbaru (jika file sudah ada).
  2. Encode konten CSV ke Base64.
  3. `PUT` konten baru dengan pesan commit `sync: update YYYY-MM-DD HH:mm`.

## Opsi Sync B — Google Sheets via Apps Script (Cocok untuk Cek Cepat di HP)
- **Endpoint:** URL Web App Google Apps Script pribadi (`POST`).
- **Keamanan:** Payload wajib menyertakan `secret_token` yang dicek oleh skrip sebelum menulis ke Sheet.
- **Alur:** Aplikasi mengirim array transaksi baru/terbaru dalam format JSON → Apps Script memperbarui sheet `Transaksi` di Google Drive pribadi.

*Keputusan Sprint 8 Jam:* Implementasikan **Offline CSV Export** terlebih dahulu, lalu aktifkan **salah satu** opsi sync di atas jika sisa waktu sprint mencukupi.