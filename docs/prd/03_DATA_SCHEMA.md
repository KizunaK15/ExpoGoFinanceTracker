# 03 — Data Schema & Aturan Akuntansi Dasar

## Tabel SQLite

### 1. `accounts`
```sql
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('BANK', 'CASH', 'RECEIVABLE')),
  initial_balance INTEGER NOT NULL DEFAULT 0
);
```
*Seed data awal (per 31 Des 2026):*
- `mandiri` (`BANK`): Rp 648.300
- `dompet` (`CASH`): Rp 284.000 *(setelah makan Rp 16.000 dari tarik tunai Rp 300.000)*
- `piutang` (`RECEIVABLE`): Rp 25.000

### 2. `transactions`
```sql
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,           -- Format YYYY-MM-DD
  time TEXT NOT NULL,           -- Format HH:mm
  tx_type TEXT NOT NULL CHECK (tx_type IN ('MASUK', 'KELUAR', 'TRANSFER', 'PIUTANG', 'PELUNASAN')),
  category TEXT NOT NULL,       -- Makan/Minum, Kopi/Jajan, Transport, Skripsi, Pulsa, dll.
  amount INTEGER NOT NULL,      -- Nominal dalam Rupiah (bilangan bulat > 0)
  method TEXT NOT NULL,         -- QR, TUNAI, TRANSFER
  source_account_id TEXT NOT NULL,
  target_account_id TEXT,       -- Diisi hanya untuk TRANSFER / PIUTANG / PELUNASAN
  note TEXT,
  FOREIGN KEY (source_account_id) REFERENCES accounts(id)
);
```

### 3. `settings`
```sql
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```
*Parameter awal:*
- `payday_day`: `25` (siklus anggaran reset setiap tanggal 25)
- `monthly_budget`: `1900000`

## Aturan Perhitungan Saldo & Pengeluaran
| Tipe | Efek ke `source` | Efek ke `target` | Masuk Hitungan Pengeluaran Riil? |
|---|---|---|---|
| `MASUK` | `+amount` | — | Tidak |
| `KELUAR` | `-amount` | — | **Ya** |
| `TRANSFER` | `-amount` | `+amount` | **Tidak** (contoh: tarik ATM Mandiri -> Dompet) |
| `PIUTANG` | `-amount` | `+amount` (`piutang`) | **Tidak** (tetapi mengurangi kas aktif) |
| `PELUNASAN` | `-amount` (`piutang`) | `+amount` (Mandiri/Dompet) | Tidak (mengembalikan kas aktif) |

## Rumus Kuota Aman Harian
```text
sisa_hari = jumlah hari dari hari ini sampai tanggal 25 berikutnya (minimal 1)
kas_aktif = saldo(mandiri) + saldo(dompet)
kuota_harian = floor(kas_aktif / sisa_hari)
```

## Format Output CSV Standar
```csv
id,date,time,tx_type,category,amount,method,source_account_id,target_account_id,note
20261231-01,2026-12-31,18:10,KELUAR,Makan/Minum,16000,TUNAI,dompet,,Makan sebelum pulang
20261231-02,2026-12-31,18:00,TRANSFER,Tarik Tunai,300000,TRANSFER,mandiri,dompet,Tarik ATM Undip
20261231-03,2026-12-31,18:30,PIUTANG,Hutang Teman,25000,TUNAI,dompet,piutang,Belum lunas
```