# 09 — Kerangka Profesionalisasi, Sudut Pandang Pengguna & Rencana Maintenance Rutin

- **Aplikasi:** DailyInThisEconomy (`com.kizunak15.financetracker`)
- **Versi Acuan:** `v0.2.0` → Target `v0.3.0` s.d. `v1.0.0`
- **Prinsip Utama:** *Offline-first*, biaya operasional **Rp 0**, privasi lokal, input **< 10 detik**, dan **zero data loss**.

---

## 1. Sudut Pandang Pengguna (Riset & Bukti Empiris)

Sebelum menambah fitur, keputusan pengembangan harus berpijak pada alasan nyata mengapa pengguna **bertahan** atau **berhenti** memakai aplikasi keuangan. Berdasarkan kajian terhadap ulasan pengguna dan panduan literasi keuangan pribadi terbaru:

| Temuan Riset | Angka / Fakta Kunci | Implikasi Langsung untuk DailyInThisEconomy |
| :--- | :--- | :--- |
| **Kegagalan sinkronisasi bank** (*CashJot*, Nov 2026 — 1.586 ulasan 1–2★) | **21%** keluhan utama berasal dari koneksi bank putus, 2FA berulang, dan transaksi duplikat. | Keputusan *offline-first* + input manual/OCR/CSV justru menjadi **keunggulan**, bukan kekurangan. Hindari integrasi scraping bank yang rapuh. |
| **Alur membingungkan & fitur kurang** (*CashJot*, Nov 2026) | **20%** berhenti karena *workflow* terlalu kaku atau tidak cocok dengan kebiasaan harian. | Jaga navigasi tetap 3 tab inti (`Dashboard`, `Tambah`, `Riwayat`) dan batasi kategori inti tetap ringkas (**6–8 kategori utama**). |
| **Bug, crash, & kehilangan data** (*CashJot*, Nov 2026) | **18%** total keluhan (dan **25%** pada *manual tracker*) terjadi akibat kehilangan riwayat saat ganti HP/update. | Prioritas #1 di `v0.3`: **backup terenkripsi (`.json.enc`) & uji restore** lintas perangkat, plus migrasi SQLite non-destruktif wajib diuji. |
| **Kelelahan langganan & paywall** (*CashJot*, Nov 2026; *MX Survey*) | **14%** keluhan terkait harga/paywall & **11%** masalah billing; **24%** pengguna memilih spreadsheet/manual (+4 poin). | Pertahankan model **Rp 0 selamanya** (open-source MIT, EAS free tier, GitHub Pages & private repo opsional). |
| **Tracking tanpa arah & rasa bersalah** (*Hencewise*, Des 2026; *Financial Fitness Passport*) | Pengguna berhenti saat melihat terlalu banyak grafik merah/peringatan tanpa langkah selanjutnya, atau menumpuk catatan setelah 2 minggu sibuk. | Ganti fokus dari *menghakimi pengeluaran lalu* menjadi **panduan ke depan**: *Kuota Aman / Hari*, *mode kejar catat cepat*, dan ringkasan mingguan yang netral. |
| **Standar true offline-first** (*Dudget*, Mei 2026) | Aplikasi wajib lulus *airplane-mode test*, tanpa akun wajib di awal, punya ekspor CSV terkendali, dan backup terenkripsi opsional. | Jadikan *airplane-mode test* bagian dari QA wajib sebelum setiap rilis APK. |

**Sumber Referensi:**
- CashJot — *Why People Quit Budgeting Apps: What 1,586 Reviews Reveal* (29 Nov 2026): https://www.cashjot.com/blog/why-budgeting-apps-fail
- DaFinanceBlog — *Why Personal Finance Apps Fail User Retention: 7 Reasons* (30 Nov 2026): https://dafinanceblog.com/why-personal-finance-apps-fail-user-retention/
- Hencewise — *Why people quit budgeting apps (and how not to)* (13 Des 2026): https://hencewise.io/guides/why-people-quit-budgeting-apps
- Financial Fitness Passport — *Why Budgeting Apps Fail Most People*: https://www.financialfitnesspassport.com/learn/why-budgeting-apps-fail-most-people
- Dudget — *The best offline budget apps in 2026* (21 Mei 2026): https://dudget.app/blog/best-offline-budget-apps

---

## 2. Roadmap Profesionalisasi (`v0.2.0` → `v1.0.0`)

### Tahap A — `v0.2.x` (Stabilitas & Keandalan Harian)
Fokus: memastikan aplikasi bebas crash, ringan, dan nyaman dipakai di berbagai perangkat Android.
- **Kompresi aset:** perkecil `assets/icon.png` dan `site/assets/logo.png` dari ~884 KB ke `< 150 KB` (resolusi 512–1024 px teroptimasi) serta buat `android-icon-monochrome.png` kustom untuk Android 13+ *themed icons*.
- **Zero-warning CI:** pantau pembaruan runner GitHub Actions (migrasi dari Node.js 20 deprecated ke versi terbaru `actions/checkout`, `configure-pages`, `upload-pages-artifact`, `deploy-pages`).
- **Rilis APK resmi di GitHub Releases:** unggah APK hasil `eas build` ke tag `v0.2.0` agar tombol install di GitHub Pages langsung berfungsi.
- **Uji perangkat nyata:** verifikasi di minimal 2 skenario (mode pesawat aktif & online) untuk OCR, lockout PIN 5×, `auto_lock_seconds = 0`, serta migrasi akun `EWALLET`.

### Tahap B — `v0.3.0` (Anti-Hilang Data & Kurangi Beban Manual)
Fokus: menjawab **3 keluhan terbesar pengguna** (data loss saat ganti HP, input berulang, dan terlalu banyak kategori/kelelahan mencatat).
- **Backup & Restore Terenkripsi (`.json.enc`):** ekspor seluruh database (`accounts`, `transactions`, `settings`) terenkripsi dengan passphrase lokal + verifikasi checksum sebelum restore.
- **Tagihan & Pemasukan Berulang (*Recurring Templates*):** catat sekali untuk kos, listrik, internet, langganan, atau gaji bulanan sehingga muncul sebagai pengingat/satu-ketuk *confirm* (bukan auto-potong diam-diam yang membingungkan).
- **Ringkasan Mingguan & *Catch-Up Mode*:** alih-alih angka merah menghakimi, tampilkan perbandingan sederhana *minggu ini vs kuota aman* + form cepat input banyak transaksi sekaligus saat baru sempat mencatat setelah beberapa hari sibuk.
- **Anggaran per Kategori (Opsional):** batas ringan khusus 3–4 kategori rawan bocor halus (`Makan/Minum`, `Kopi/Jajan`, `Transportasi`).

### Tahap C — `v1.0.0` (Siap Digunakan Publik & Portofolio Matang)
- **Automasi Uji Regresi DB:** tambah unit test untuk `queries.ts` (aturan akuntansi `TRANSFER`, `PIUTANG`, `PELUNASAN`, dan migrasi skema dari v0.1 → v0.2 → v0.3).
- **Onboarding Interaktif Tanpa Friksi:** wizard 30 detik memilih mata uang/preset akun awal & pengingat backup pertama.
- **GitHub Pages Analyzer v2:** tambah grafik tren bulanan ringan (Canvas/SVG native tanpa CDN berat) dan deteksi duplikat ID transaksi saat pengguna mengunggah CSV.
- **Release Checklist & Semantic Versioning:** gunakan format `MAJOR.MINOR.PATCH`, `CHANGELOG.md`, dan verifikasi SHA-256 checksum pada setiap rilis APK.

---

## 3. Kerangka Maintenance Rutin (Pencegahan Kerusakan Sistem)

| Siklus | Aktivitas Wajib | Tujuan / Risiko yang Dicegah |
| :--- | :--- | :--- |
| **Mingguan** *(5 menit)* | Ekspor/Push `data/keuangan.csv` ke repo privat; cek apakah ada anomali saldo nyata vs saldo aplikasi (*reconcile*). | Mencegah kehilangan riwayat transaksi dan selisih saldo diam-diam. |
| **Bulanan** *(15 menit)* | Jalankan `npx tsc --noEmit` & `scripts/test_receipt_parser.mjs`; cek log tab **Actions** (CI & GitHub Pages); uji buka APK di *airplane mode*. | Menangkap regresi parser/tipe data dan kegagalan deploy website lebih awal. |
| **Per 3 Bulan** *(30 menit)* | Audit dependensi (`npm outdated` & `npx expo-doctor`); perbarui GitHub Actions yang berstatus *deprecated*; periksa masa berlaku Fine-grained PAT GitHub & API key OCR.space (jika dipakai). | Mencegah token kedaluwarsa mendadak, kerentanan keamanan, atau kegagalan build cloud EAS. |
| **Sebelum Upgrade Expo SDK** | Buat branch khusus (`chore/expo-sdk-upgrade`), backup DB nyata, jalankan uji migrasi `database.ts` dari skema lama, lalu build APK preview terpisah sebelum menimpa versi utama. | Menghindari *crash on launch* dan kerusakan tabel SQLite pada data pengguna lama. |

---

## 4. Guardrail Teknis Anti-Regresi (Wajib Dipatuhi di Setiap Update)

1. **Aturan Migrasi SQLite:**
   - **Dilarang** memakai `DROP TABLE` atau mengubah kolom tanpa migrasi non-destruktif berbasis versi (`PRAGMA user_version` atau pengecekan skema aman).
   - Setiap perubahan enum/CHECK constraint (`BANK`, `EWALLET`, `CASH`, `RECEIVABLE`) wajib menyalin baris lama ke tabel sementara, memverifikasi jumlah baris, lalu menukar nama tabel di dalam transaksi (`BEGIN ... COMMIT`).
2. **Keamanan Kredensial & Zero-Secret Commit:**
   - Token, PAT, API key, dan passphrase **tidak boleh** berada di source code, `app.json`, log `console.log`, atau fixture test.
   - Seluruh kredensial runtime tetap wajib lewat `expo-secure-store` dengan `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
3. **Budget Performa & Kompatibilitas Android:**
   - Pertahankan ukuran bundle JS & aset gambar tetap ramping (target ikon/logo `< 150 KB`, hindari Lottie/GIF berat atau library chart besar di APK).
   - Animasi tetap memakai `useNativeDriver: true` (60fps) dan seluruh error tak terduga ditangkap `ErrorBoundary` lokal.
4. **Checklist Rilis Pra-Build (`eas build`):**
   - [ ] `npx tsc --noEmit` → exit `0`.
   - [ ] `node --experimental-strip-types scripts/test_receipt_parser.mjs` → semua test `PASS`.
   - [ ] `version` selaras di `app.json`, `package.json`, `README.md`, dan `site/index.html`.
   - [ ] Uji cepat *airplane mode* (tambah transaksi, edit, hapus, kunci PIN) tanpa crash.
   - [ ] GitHub Pages ter-deploy hijau dan link rilis APK terbaru diperbarui di `Releases`.
