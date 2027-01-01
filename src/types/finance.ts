export type AccountType = 'BANK' | 'EWALLET' | 'CASH' | 'RECEIVABLE' | 'DEBT';

export type TxType =
  | 'MASUK'
  | 'KELUAR'
  | 'TRANSFER'
  | 'PIUTANG'
  | 'UTANG'
  | 'PELUNASAN';

export type PaymentMethod = 'QR' | 'TUNAI' | 'TRANSFER' | 'EWALLET';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  initial_balance: number;
}

export interface AccountWithBalance extends Account {
  current_balance: number;
  tx_count: number;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  tx_type: TxType;
  category: string;
  amount: number; // integer Rupiah > 0
  method: PaymentMethod;
  source_account_id: string;
  target_account_id: string | null;
  note: string | null;
}

export interface NewTransactionInput {
  date?: string;
  time?: string;
  tx_type: TxType;
  category: string;
  amount: number;
  method: PaymentMethod;
  source_account_id: string;
  target_account_id?: string | null;
  note?: string | null;
}

export interface CategoryTotal {
  category: string;
  total: number;
  count: number;
  ratio: number; // 0..1 relative to total cycle expense
}

export interface DashboardSummary {
  accounts: AccountWithBalance[];
  activeCash: number;
  bankTotal: number;
  ewalletTotal: number;
  cashTotal: number;
  piutangBalance: number;
  daysLeftToPayday: number;
  dailySafeQuota: number;
  todayExpense: number;
  last7DaysExpense: number;
  last7DaysAvg: number;
  cycleStartDate: string;
  cycleExpense: number;
  categoryTotals: CategoryTotal[];
  monthlyBudget: number;
  paydayDay: number;
  lastSyncAt: string | null;
  autoLockSeconds: number;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: 'Bank',
  EWALLET: 'E-Wallet',
  CASH: 'Tunai',
  RECEIVABLE: 'Piutang',
  DEBT: 'Utang',
};

export interface AccountPreset {
  name: string;
  type: AccountType;
}

export const ACCOUNT_PRESETS: AccountPreset[] = [
  { name: 'Mandiri', type: 'BANK' },
  { name: 'BCA', type: 'BANK' },
  { name: 'BRI', type: 'BANK' },
  { name: 'BNI', type: 'BANK' },
  { name: 'BSI', type: 'BANK' },
  { name: 'SeaBank', type: 'BANK' },
  { name: 'Bank Jago', type: 'BANK' },
  { name: 'Blu', type: 'BANK' },
  { name: 'GoPay', type: 'EWALLET' },
  { name: 'OVO', type: 'EWALLET' },
  { name: 'DANA', type: 'EWALLET' },
  { name: 'ShopeePay', type: 'EWALLET' },
  { name: 'LinkAja', type: 'EWALLET' },
  { name: 'Dompet Tunai', type: 'CASH' },
  { name: 'Celengan', type: 'CASH' },
  { name: 'Piutang', type: 'RECEIVABLE' },
  { name: 'Utang', type: 'DEBT' },
];

export const PRESET_CATEGORIES = [
  'Makan/Minum',
  'Kopi/Jajan',
  'Transport',
  'Kuliah/Kerja',
  'Pulsa/Internet',
  'Kebutuhan Rumah',
  'Belanja',
  'Top Up/Admin',
] as const;

export const TX_TYPES: TxType[] = [
  'KELUAR',
  'MASUK',
  'TRANSFER',
  'PIUTANG',
  'UTANG',
  'PELUNASAN',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'QR',
  'TUNAI',
  'TRANSFER',
  'EWALLET',
];

export const AUTO_LOCK_OPTIONS = [
  { label: 'Langsung', seconds: 0 },
  { label: '30 dtk', seconds: 30 },
  { label: '1 mnt', seconds: 60 },
  { label: '2 mnt', seconds: 120 },
  { label: '5 mnt', seconds: 300 },
] as const;

export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_MODE_OPTIONS: ReadonlyArray<{
  value: ThemeMode;
  label: string;
}> = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
