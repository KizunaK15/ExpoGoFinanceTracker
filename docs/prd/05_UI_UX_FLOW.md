# 05 — UI / UX Flow (3 Layar Inti)

## 1. Dashboard (`DashboardScreen`)
- **Kartu Utama:** Total Kas Aktif (`Mandiri` + `Dompet Tunai`) dan indikator besar **Kuota Aman / Hari** menuju tanggal 25.
- **Ringkasan Akun:** Baris ringkas untuk `Mandiri`, `Dompet Tunai`, dan `Piutang Aktif`.
- **Status Hari Ini:** Total pengeluaran `KELUAR` hari ini dibanding kuota harian (hijau jika di bawah batas, merah jika melewati).
- **Tombol Cepat:** `+ Catat Transaksi`.

## 2. Tambah Transaksi (`AddTxScreen`)
- Pilihan cepat tipe transaksi (*segmented button*): `KELUAR` | `MASUK` | `TRANSFER` | `PIUTANG` | `PELUNASAN`.
- Input nominal angka besar (*numeric keyboard*).
- Dropdown/chip akun sumber (dan akun tujuan jika `TRANSFER` / `PIUTANG` / `PELUNASAN`).
- Chip kategori preset untuk 1 ketukan: `Makan/Minum`, `Kopi/Jajan`, `Transport`, `Skripsi/Kuliah`, `Pulsa/Internet`, `Kebutuhan Rumah`.
- Input catatan opsional + tombol `Simpan`.

## 3. Riwayat & Ekspor (`HistoryScreen`)
- Filter cepat berdasarkan tipe transaksi dan akun.
- Daftar kronologis transaksi (terbaru di atas), mendukung tombol hapus/koreksi.
- Tombol bagian atas: **`Export CSV`** dan **`Sync`** (plus ikon pengaturan untuk token/budget).