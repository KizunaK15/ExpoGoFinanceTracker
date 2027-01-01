# 08 — OCR Deteksi Pembayaran, Kesiapan Portofolio GitHub & Roadmap v0.3

- **Repositori Portofolio:** `https://github.com/KizunaK15/ExpoGoFinanceTracker.git`
- **Repositori Sync Data (Private, terpisah):** `KizunaK15/ExpoGoFinanceTrackerSync`
- **Versi Kode Saat Ini:** `0.2.0` (ditimpa dengan fitur OCR, hardening keamanan, CRUD akun Bank/E-Wallet, dan animasi splash native)
- **Target Versi Berikutnya:** `0.3.0` (Portofolio + Website Companion)

---

## Ringkasan Pembaruan yang Sudah Masuk (`v0.2.0` Final)
1. **Fleksibilitas Akun (`BANK` / `EWALLET` / `CASH` / `RECEIVABLE`):**
   - Full CRUD akun dengan 16 preset Indonesia dan migrasi SQLite non-destruktif.
   - Onboarding pertama kali memilih akun pribadi masing-masing sehingga aplikasi ramah dibagikan ke siapa pun.
2. **Keamanan Lokal Berlapis:**
   - Iterated SHA-256 key stretching (1.200 iterasi) + salt acak 32-byte (`expo-crypto`).
   - *Constant-time comparison* + *brute-force exponential lockout* permanen di `expo-secure-store`.
   - `keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY`, auto-lock dinamis (bug falsy `0` detik sudah diperbaiki), dan tombol kunci manual.
3. **OCR & Smart Receipt Parser (`src/services/ocrService.ts`, `src/services/receiptParser.ts`):**
   - Input dari **Galeri**, **Kamera** (`expo-image-picker`), maupun **Tempel Teks Offline**.
   - Deteksi nominal total, tipe transaksi, metode (`QR`, `TRANSFER`, `EWALLET`, `TUNAI`), platform bank/e-wallet Indonesia, tanggal/jam Indonesia, merchant, dan saran kategori.
   - Integrasi opsional **OCR.space Free API** dengan key tersimpan hanya di `expo-secure-store`.
4. **Stabilitas & Branding:**
   - Logo futuristik `#0B1120` terpasang di `assets/icon.png` dan `assets/android-icon-foreground.png`.
   - Animasi pembuka `SplashAnimation.tsx` (`Animated` + `useNativeDriver: true`, 0 KB dep tambahan) + `ErrorBoundary.tsx`.
   - Kompatibel dengan **Android 7.0 (API 24)+** hingga terbaru (optimal **Android 8.0 / API 26+** untuk Keystore hardware-backed & biometrik).
5. **Kesiapan Portofolio GitHub:**
   - `README.md` dengan diagram arsitektur Mermaid, panduan lokal, build APK, dan keamanan.
   - `scripts/test_receipt_parser.ts` (zero-dependency automated tests).
   - `.github/workflows/ci.yml` menjalankan `npx tsc --noEmit` dan test parser otomatis.

---

## Roadmap Lanjutan (`v0.3.0`) & Pendamping Website
1. **Recurring Bills & Tagihan Rutin:**
   - Jadwal otomatis kos, WiFi, pulsa, langganan yang langsung memperhitungkan *projected safe quota*.
2. **Backup Terenkripsi Satu File (`.json.enc`):**
   - Export/import state lengkap (akun + tipe `EWALLET` + transaksi + budget) dengan enkripsi passphrase agar pindah HP mulus.
3. **Budget per Kategori & Peringatan 80%:**
   - Batas pengeluaran per kategori (mis. `Kopi/Jajan` maks Rp 200.000/siklus).
4. **On-Device ML Kit OCR (Custom Dev Build):**
   - Mengganti provider cloud `ocrService.ts` dengan `@react-native-ml-kit/text-recognition` pada fase build native agar scan gambar 100% offline.
5. **Website Companion (Zero-Cost Static Web di GitHub Pages / Cloudflare Pages):**
   - Halaman showcase produk + panduan instalasi APK + tautan repo.
   - **Client-side CSV Analyzer:** Pengguna bisa *drag & drop* file `keuangan_YYYY-MM-DD.csv` langsung di browser untuk melihat grafik interaktif dan deteksi *bocor halus* tanpa pernah mengirim data ke server mana pun.
