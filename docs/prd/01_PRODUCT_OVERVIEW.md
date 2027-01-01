# 01 — Product Overview

## Latar Belakang Masalah
Berdasarkan audit keuangan 22–31 Desember 2026:
1. **Putusnya jejak uang tunai:** Penarikan ATM Rp 700.000 (23 & 25 Des) mendominasi 56,5% mutasi keluar tanpa catatan kategori pemakaian akhir.
2. **Bocor halus transaksi kecil:** Pengeluaran QR kecil (mis. 5× transaksi Kolu Coffee sebesar Rp 84.000) menumpuk cepat tanpa terlihat dampaknya ke kuota harian.
3. **Saldo tercampur:** Saldo rekening, uang tunai di dompet, dan piutang teman (Rp 25.000) belum dipisahkan sehingga sulit menghitung sisa dana bertahan menuju tanggal 25.

## Tujuan MVP (v0.1)
1. Input transaksi cepat (**< 10 detik**) langsung dari HP secara offline.
2. Memisahkan secara tegas **Pengeluaran Riil (`KELUAR`)**, **Pindah Saldo (`TRANSFER`)**, dan **Piutang (`PIUTANG`)**.
3. Menampilkan indikator **kuota aman per hari** menuju tanggal 25 setiap bulan.
4. Menyediakan output **CSV standar** untuk analisis Python (`pandas`) atau rekap Google Sheets.

## Ruang Lingkup (In-Scope v0.1)
- Manajemen akun dasar: `Mandiri`, `Dompet Tunai`, `Piutang`.
- CRUD transaksi (tambah, lihat, hapus/koreksi).
- Kalkulasi otomatis sisa saldo per akun dan batas harian.
- Ekspor CSV lokal via `expo-sharing`.
- Satu metode sync opsional (dipilih saat eksekusi sprint).

## Di Luar Ruang Lingkup (Out-of-Scope v0.1)
- Login/registrasi multi-pengguna.
- OCR struk otomatis atau pembacaan notifikasi bank otomatis.
- Grafik analitik kompleks (cukup diolah di Python/Sheets dari file CSV).
- Publikasi ke Google Play Store atau web terbuka.