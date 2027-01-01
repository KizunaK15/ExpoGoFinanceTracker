import type { Account, PaymentMethod, TxType } from '../types/finance';

export interface ParsedReceipt {
  rawText: string;
  amount: number | null;
  txType: TxType;
  method: PaymentMethod | null;
  categoryHint: string | null;
  merchantHint: string | null;
  platformHint: string | null;
  matchedAccountId: string | null;
  date: string | null; // YYYY-MM-DD
  time: string | null; // HH:mm
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  summaryNote: string;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  january: '01',
  feb: '02',
  februari: '02',
  february: '02',
  mar: '03',
  maret: '03',
  march: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  june: '06',
  jul: '07',
  juli: '07',
  july: '07',
  agu: '08',
  ags: '08',
  agustus: '08',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oktober: '10',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  des: '12',
  desember: '12',
  dec: '12',
  december: '12',
};

const PLATFORM_PATTERNS: Array<{ label: string; regex: RegExp; method: PaymentMethod }> = [
  { label: 'Mandiri', regex: /\b(livin'?|bank\s*mandiri|mandiri)\b/i, method: 'TRANSFER' },
  { label: 'BCA', regex: /\b(mybca|bca\s*mobile|blu\s*by\s*bca|bank\s*bca|bca)\b/i, method: 'TRANSFER' },
  { label: 'BRI', regex: /\b(brimo|bank\s*bri|bri)\b/i, method: 'TRANSFER' },
  { label: 'BNI', regex: /\b(wondr|bni\s*mobile|bank\s*bni|bni)\b/i, method: 'TRANSFER' },
  { label: 'BSI', regex: /\b(bsi\s*mobile|bank\s*syariah|bsi)\b/i, method: 'TRANSFER' },
  { label: 'SeaBank', regex: /\b(seabank|sea\s*bank)\b/i, method: 'TRANSFER' },
  { label: 'Bank Jago', regex: /\b(bank\s*jago|jago)\b/i, method: 'TRANSFER' },
  { label: 'GoPay', regex: /\b(gopay|go-pay)\b/i, method: 'EWALLET' },
  { label: 'OVO', regex: /\b(ovo\s*cash|ovo)\b/i, method: 'EWALLET' },
  { label: 'DANA', regex: /\b(dana\s*id|aplikasi\s*dana|dana)\b/i, method: 'EWALLET' },
  { label: 'ShopeePay', regex: /\b(shopeepay|spay|shopee\s*pay)\b/i, method: 'EWALLET' },
  { label: 'LinkAja', regex: /\b(linkaja|link\s*aja)\b/i, method: 'EWALLET' },
];

const CATEGORY_RULES: Array<{ category: string; regex: RegExp }> = [
  {
    category: 'Makan/Minum',
    regex: /\b(makan|resto|warung|warteg|nasi|ayam|bakso|mie|ramen|gofood|grabfood|shopeefood|kfc|mcd|hokben|padang|soto|sate)\b/i,
  },
  {
    category: 'Kopi/Jajan',
    regex: /\b(kopi|coffee|kolu|janji\s*jiwa|kenangan|fore|starbucks|cafe|boba|teh|matcha|roti|snack|jajan|bakery|mixue)\b/i,
  },
  {
    category: 'Transport',
    regex: /\b(gojek|goride|gocar|grab|grabbike|grabcar|maxim|bensin|pertamina|spbu|shell|kereta|kai|tol|parkir|tj|transjakarta|mrt|krl)\b/i,
  },
  {
    category: 'Pulsa/Internet',
    regex: /\b(pulsa|kuota|paket\s*data|telkomsel|indosat|xl|axis|smartfren|tri|by\.?u|indihome|biznet|wifi)\b/i,
  },
  {
    category: 'Kebutuhan Rumah',
    regex: /\b(pln|listrik|token|pdam|air|bpjs|indomaret|alfamart|alfamidi|superindo|hypermart|laundry|gas|kos)\b/i,
  },
  {
    category: 'Top Up/Admin',
    regex: /\b(top\s*up|topup|isi\s*saldo|biaya\s*admin|admin\s*fee)\b/i,
  },
  {
    category: 'Belanja',
    regex: /\b(tokopedia|shopee|lazada|blibli|tiktok\s*shop|uniqlo|mall|gramedia|checkout)\b/i,
  },
];

function parseRupiahNumber(raw: string): number | null {
  let cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  // Abaikan desimal sen ",00" atau ".00" di akhir nominal
  cleaned = cleaned.replace(/[,.]00$/, '');
  const digitsOnly = cleaned.replace(/[^0-9]/g, '');
  if (!digitsOnly) return null;

  const value = Number.parseInt(digitsOnly, 10);
  // Batas wajar nominal transaksi harian (Rp 100 s.d. Rp 1 Miliar)
  if (!Number.isFinite(value) || value < 100 || value > 1_000_000_000) {
    return null;
  }
  return value;
}

function extractAmount(text: string): number | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Prioritas 1: baris dengan label total / nominal / jumlah bayar
  const totalRegex =
    /(?:total\s*bayar|total\s*transaksi|total\s*pembayaran|grand\s*total|nominal\s*transaksi|jumlah\s*bayar|total|nominal|jumlah|bayar|subtotal)\s*[:=-]?\s*(?:rp\.?|idr)?\s*([\d.,]+)/i;

  for (const line of lines) {
    const m = line.match(totalRegex);
    if (m?.[1]) {
      const val = parseRupiahNumber(m[1]);
      if (val !== null) return val;
    }
  }

  // Prioritas 2: pola eksplisit "Rp 12.345" atau "IDR 12,345" (ambil nilai terbesar yg wajar)
  const currencyRegex = /(?:rp\.?|idr)\s*([\d]{1,3}(?:[.,]\d{3})+(?:[,.]\d{2})?|[\d]{3,})/gi;
  const candidates: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = currencyRegex.exec(text)) !== null) {
    const val = parseRupiahNumber(match[1]);
    if (val !== null) candidates.push(val);
  }

  if (candidates.length > 0) {
    return Math.max(...candidates);
  }

  // Prioritas 3: angka terformat ribuan standalone (mis. "25.000")
  const standaloneRegex = /\b(\d{1,3}(?:\.\d{3})+)\b/g;
  while ((match = standaloneRegex.exec(text)) !== null) {
    const val = parseRupiahNumber(match[1]);
    if (val !== null) candidates.push(val);
  }

  return candidates.length > 0 ? Math.max(...candidates) : null;
}

function extractDateTime(text: string): { date: string | null; time: string | null } {
  let date: string | null = null;
  let time: string | null = null;

  // Format YYYY-MM-DD atau YYYY/MM/DD
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    date = `${y}-${m}-${d}`;
  }

  // Format DD/MM/YYYY atau DD-MM-YYYY
  if (!date) {
    const dmyMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
    if (dmyMatch) {
      const d = dmyMatch[1].padStart(2, '0');
      const m = dmyMatch[2].padStart(2, '0');
      const y = dmyMatch[3];
      date = `${y}-${m}-${d}`;
    }
  }

  // Format teks Indonesia: "31 Des 2026" / "1 Januari 2027"
  if (!date) {
    const monthNames = Object.keys(MONTH_MAP).join('|');
    const textDateRegex = new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})\\.?\\s+(20\\d{2})\\b`, 'i');
    const m = text.match(textDateRegex);
    if (m) {
      const d = m[1].padStart(2, '0');
      const mo = MONTH_MAP[m[2].toLowerCase()];
      const y = m[3];
      if (mo) date = `${y}-${mo}-${d}`;
    }
  }

  // Jam HH:mm (abaikan zona waktu)
  const timeMatch = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  if (timeMatch) {
    time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
  }

  return { date, time };
}

function detectMerchant(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const labelRegex =
    /(?:merchant|penerima|tujuan|nama\s*toko|kepada|bayar\s*ke)\s*[:=-]\s*(.+)/i;
  for (const line of lines) {
    const m = line.match(labelRegex);
    if (m?.[1]) {
      return m[1].trim().slice(0, 40);
    }
  }

  // Fallback: baris judul pertama jika pendek & bukan angka/status generik
  const ignoreRegex =
    /^(transaksi\s*berhasil|pembayaran\s*berhasil|transfer\s*berhasil|berhasil|qris|struk|receipt|total|nominal|rincian|detail)/i;
  const candidate = lines.find(
    (l) => l.length <= 32 && /[a-zA-Z]{3,}/.test(l) && !ignoreRegex.test(l)
  );
  return candidate ?? null;
}

export function parsePaymentReceiptText(
  rawText: string,
  accounts: Account[]
): ParsedReceipt {
  const text = rawText.trim();
  const amount = extractAmount(text);
  const { date, time } = extractDateTime(text);

  // Deteksi platform / bank / e-wallet
  let platformHint: string | null = null;
  let method: PaymentMethod | null = null;
  for (const p of PLATFORM_PATTERNS) {
    if (p.regex.test(text)) {
      platformHint = p.label;
      method = p.method;
      break;
    }
  }

  // QRIS selalu menandai metode QR
  if (/\bqris\b/i.test(text)) {
    method = 'QR';
  }

  // Deteksi tipe transaksi
  let txType: TxType = 'KELUAR';
  if (/\b(uang\s*masuk|dana\s*masuk|terima\s*dana|menerima|credit|kredit|refund|cashback|gaji)\b/i.test(text)) {
    txType = 'MASUK';
  } else if (/\b(top\s*up|topup|isi\s*saldo|tarik\s*tunai|pindah\s*dana)\b/i.test(text)) {
    txType = 'TRANSFER';
  }

  // Cocokkan dengan akun pengguna di SQLite
  let matchedAccountId: string | null = null;
  if (platformHint) {
    const lowerHint = platformHint.toLowerCase();
    const matched = accounts.find(
      (a) =>
        a.name.toLowerCase().includes(lowerHint) ||
        lowerHint.includes(a.name.toLowerCase())
    );
    if (matched) matchedAccountId = matched.id;
  }

  // Deteksi kategori
  let categoryHint: string | null = null;
  for (const rule of CATEGORY_RULES) {
    if (rule.regex.test(text)) {
      categoryHint = rule.category;
      break;
    }
  }

  const merchantHint = detectMerchant(text);

  let score = 0;
  if (amount !== null) score += 2;
  if (platformHint || method) score += 1;
  if (date) score += 1;
  if (categoryHint || merchantHint) score += 1;

  const confidence: 'HIGH' | 'MEDIUM' | 'LOW' =
    score >= 4 ? 'HIGH' : score >= 2 ? 'MEDIUM' : 'LOW';

  const noteParts: string[] = [];
  if (merchantHint) noteParts.push(merchantHint);
  if (platformHint && !merchantHint?.toLowerCase().includes(platformHint.toLowerCase())) {
    noteParts.push(`via ${platformHint}`);
  }

  return {
    rawText: text,
    amount,
    txType,
    method,
    categoryHint,
    merchantHint,
    platformHint,
    matchedAccountId,
    date,
    time,
    confidence,
    summaryNote: noteParts.join(' · ') || 'Hasil scan struk/screenshot',
  };
}
