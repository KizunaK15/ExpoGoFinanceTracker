/**
 * Automated test runner (zero extra dependencies) for src/services/receiptParser.ts.
 * Run with: node --experimental-strip-types scripts/test_receipt_parser.mjs
 */
import assert from 'node:assert/strict';
import { parsePaymentReceiptText } from '../src/services/receiptParser.ts';

const sampleAccounts = [
  { id: 'mandiri_01', name: 'Mandiri', type: 'BANK', initial_balance: 500000 },
  { id: 'bca_01', name: 'BCA', type: 'BANK', initial_balance: 300000 },
  { id: 'gopay_01', name: 'GoPay', type: 'EWALLET', initial_balance: 100000 },
  { id: 'dana_01', name: 'DANA', type: 'EWALLET', initial_balance: 50000 },
  { id: 'dompet_01', name: 'Dompet Tunai', type: 'CASH', initial_balance: 200000 },
];

const cases = [
  {
    name: 'QRIS Kolu Coffee via Mandiri',
    text: `
      Pembayaran QRIS Berhasil
      Merchant: Kolu Coffee
      Total Bayar: Rp 24.000
      31 Des 2026 15:20
      Sumber Dana: Livin' Mandiri
    `,
    expect: {
      amount: 24000,
      txType: 'KELUAR',
      method: 'QR',
      platformHint: 'Mandiri',
      matchedAccountId: 'mandiri_01',
      categoryHint: 'Kopi/Jajan',
      date: '2026-12-31',
      time: '15:20',
      confidence: 'HIGH',
    },
  },
  {
    name: 'GoPay transfer / top up detection',
    text: `
      Top Up Berhasil
      GoPay
      Nominal: Rp 100.000
      01/01/2027 09:15
    `,
    expect: {
      amount: 100000,
      txType: 'TRANSFER',
      method: 'EWALLET',
      platformHint: 'GoPay',
      matchedAccountId: 'gopay_01',
      date: '2027-01-01',
      time: '09:15',
    },
  },
  {
    name: 'BCA incoming transfer / dana masuk',
    text: `
      myBCA
      Uang Masuk Berhasil
      Jumlah: IDR 500,000.00
      2026-12-25 08:05
    `,
    expect: {
      amount: 500000,
      txType: 'MASUK',
      method: 'TRANSFER',
      platformHint: 'BCA',
      matchedAccountId: 'bca_01',
      date: '2026-12-25',
      time: '08:05',
    },
  },
  {
    name: 'Paper receipt warteg without platform',
    text: `
      WARTEG BAHARI
      Nasi Ayam  13.000
      Es Teh      3.000
      TOTAL : 16.000
      02-01-2027 12:30
    `,
    expect: {
      amount: 16000,
      txType: 'KELUAR',
      categoryHint: 'Makan/Minum',
      date: '2027-01-02',
      time: '12:30',
    },
  },
  {
    name: 'DANA electricity bill',
    text: `
      Pembayaran Berhasil
      DANA ID
      Token Listrik PLN
      Total Pembayaran Rp 52.500
      12 Jan 2027 21:40
    `,
    expect: {
      amount: 52500,
      txType: 'KELUAR',
      method: 'EWALLET',
      platformHint: 'DANA',
      matchedAccountId: 'dana_01',
      categoryHint: 'Kebutuhan Rumah',
      date: '2027-01-12',
      time: '21:40',
    },
  },
];

let passed = 0;
for (const tc of cases) {
  const result = parsePaymentReceiptText(tc.text, sampleAccounts);
  for (const [key, expected] of Object.entries(tc.expect)) {
    const actual = result[key];
    assert.equal(
      actual,
      expected,
      `[${tc.name}] field "${key}" expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
  passed += 1;
  console.log(`PASS: ${tc.name}`);
}

console.log(`\nAll ${passed}/${cases.length} receipt parser tests passed.`);
