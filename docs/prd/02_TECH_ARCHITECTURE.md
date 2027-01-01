# 02 — Tech Architecture

## Stack Utama
- **Framework:** React Native + Expo (TypeScript)
- **Navigasi:** `expo-router` atau `@react-navigation/bottom-tabs` (3 tab utama)
- **Database Lokal:** `expo-sqlite`
- **Keamanan Kredensial:** `expo-secure-store` (menyimpan token API secara terenkripsi di perangkat)
- **Ekspor File:** `expo-file-system` + `expo-sharing`
- **Build & Distribusi:**
  - Fase pengembangan: **Expo Go** (uji cepat di HP via LAN/USB)
  - Fase rilis pribadi: **EAS Build (Free Tier)** menghasilkan file `.apk` untuk dipasang langsung (*sideload*).

## Struktur Direktori Kode (Target)
```text
src/
├── db/
│   ├── database.ts       # Inisialisasi expo-sqlite & migrasi tabel
│   └── queries.ts        # Fungsi CRUD & kalkulasi saldo/kuota harian
├── services/
│   ├── csvExport.ts      # Generator string CSV & share sheet
│   └── syncService.ts    # Opsional: GitHub API atau Apps Script webhook
├── screens/
│   ├── DashboardScreen.tsx
│   ├── AddTxScreen.tsx
│   └── HistoryScreen.tsx
└── types/
    └── finance.ts        # Tipe TypeScript untuk transaksi & akun