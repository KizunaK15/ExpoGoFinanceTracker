import { getDatabase } from './database';
import {
  Account,
  AccountType,
  AccountWithBalance,
  CategoryTotal,
  DashboardSummary,
  NewTransactionInput,
  Transaction,
} from '../types/finance';

function formatDateLocal(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTimeLocal(d: Date): string {
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function slugifyAccountId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  const suffix = Date.now().toString().slice(-4);
  return `${base || 'akun'}_${suffix}`;
}

export function generateTxId(dateStr: string): string {
  const compact = dateStr.replace(/-/g, '');
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `${compact}-${Date.now().toString().slice(-4)}${rand}`;
}

export function getDaysLeftToPayday(paydayDay: number, fromDate = new Date()): number {
  const today = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  );
  let target = new Date(today.getFullYear(), today.getMonth(), paydayDay);
  if (today.getDate() >= paydayDay) {
    target = new Date(today.getFullYear(), today.getMonth() + 1, paydayDay);
  }
  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
}

export function getCurrentCycleStartDate(paydayDay: number, fromDate = new Date()): string {
  const today = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  );
  if (today.getDate() >= paydayDay) {
    return formatDateLocal(new Date(today.getFullYear(), today.getMonth(), paydayDay));
  }
  return formatDateLocal(new Date(today.getFullYear(), today.getMonth() - 1, paydayDay));
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key]
  );
  return row ? row.value : fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value]
  );
}

// ==================== ACCOUNT CRUD ====================

export async function getAccounts(): Promise<Account[]> {
  const db = await getDatabase();
  return db.getAllAsync<Account>('SELECT * FROM accounts ORDER BY rowid ASC');
}

export async function addAccount(params: {
  name: string;
  type: AccountType;
  initial_balance?: number;
  customId?: string;
}): Promise<Account> {
  const db = await getDatabase();
  const name = params.name.trim();
  if (!name) {
    throw new Error('Nama akun/dompet tidak boleh kosong.');
  }

  const initialBalance = Math.round(params.initial_balance ?? 0);
  if (!Number.isFinite(initialBalance)) {
    throw new Error('Saldo awal harus berupa angka yang valid.');
  }

  const id = params.customId?.trim() || slugifyAccountId(name);
  await db.runAsync(
    'INSERT INTO accounts (id, name, type, initial_balance) VALUES (?, ?, ?, ?)',
    [id, name, params.type, initialBalance]
  );

  return { id, name, type: params.type, initial_balance: initialBalance };
}

export async function updateAccount(
  id: string,
  params: { name: string; type: AccountType }
): Promise<void> {
  const db = await getDatabase();
  const name = params.name.trim();
  if (!name) {
    throw new Error('Nama akun tidak boleh kosong.');
  }
  await db.runAsync('UPDATE accounts SET name = ?, type = ? WHERE id = ?', [
    name,
    params.type,
    id,
  ]);
}

export async function deleteAccount(id: string): Promise<void> {
  const db = await getDatabase();
  const used = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM transactions
     WHERE source_account_id = ? OR target_account_id = ?`,
    [id, id]
  );
  if ((used?.cnt ?? 0) > 0) {
    throw new Error(
      `Akun ini masih dipakai oleh ${used?.cnt} transaksi. Pindahkan atau hapus transaksi terkait terlebih dahulu.`
    );
  }
  await db.runAsync('DELETE FROM accounts WHERE id = ?', [id]);
}

export async function setupInitialAccounts(
  selected: Array<{ name: string; type: AccountType }>
): Promise<void> {
  if (selected.length === 0) return;
  const db = await getDatabase();
  const existingTx = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) as cnt FROM transactions'
  );
  // Hanya reset seed awal saat belum ada transaksi sama sekali (onboarding user baru)
  if ((existingTx?.cnt ?? 0) > 0) return;

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM accounts');
    for (const item of selected) {
      const id = slugifyAccountId(item.name);
      await db.runAsync(
        'INSERT INTO accounts (id, name, type, initial_balance) VALUES (?, ?, ?, 0)',
        [id, item.name.trim(), item.type]
      );
    }
  });
}

// ==================== TRANSACTION CRUD ====================

export async function getAllTransactions(): Promise<Transaction[]> {
  const db = await getDatabase();
  return db.getAllAsync<Transaction>(
    'SELECT * FROM transactions ORDER BY date DESC, time DESC, id DESC'
  );
}

function normalizeTxFields(
  id: string,
  date: string,
  time: string,
  input: NewTransactionInput
): Transaction {
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Nominal transaksi harus bilangan bulat lebih dari 0.');
  }

  let targetAccountId: string | null = input.target_account_id ?? null;
  if (input.tx_type === 'MASUK' || input.tx_type === 'KELUAR') {
    targetAccountId = null;
  }

  return {
    id,
    date,
    time,
    tx_type: input.tx_type,
    category: input.category.trim() || 'Lainnya',
    amount,
    method: input.method,
    source_account_id: input.source_account_id,
    target_account_id: targetAccountId,
    note: input.note?.trim() || null,
  };
}

export async function addTransaction(input: NewTransactionInput): Promise<Transaction> {
  const db = await getDatabase();
  const now = new Date();
  const date = input.date ?? formatDateLocal(now);
  const time = input.time ?? formatTimeLocal(now);
  const id = generateTxId(date);
  const tx = normalizeTxFields(id, date, time, input);

  await db.runAsync(
    `INSERT INTO transactions
      (id, date, time, tx_type, category, amount, method, source_account_id, target_account_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tx.id,
      tx.date,
      tx.time,
      tx.tx_type,
      tx.category,
      tx.amount,
      tx.method,
      tx.source_account_id,
      tx.target_account_id,
      tx.note,
    ]
  );

  return tx;
}

export async function updateTransaction(
  id: string,
  input: NewTransactionInput & { date: string; time: string }
): Promise<Transaction> {
  const db = await getDatabase();
  const tx = normalizeTxFields(id, input.date, input.time, input);

  await db.runAsync(
    `UPDATE transactions
     SET date = ?, time = ?, tx_type = ?, category = ?, amount = ?,
         method = ?, source_account_id = ?, target_account_id = ?, note = ?
     WHERE id = ?`,
    [
      tx.date,
      tx.time,
      tx.tx_type,
      tx.category,
      tx.amount,
      tx.method,
      tx.source_account_id,
      tx.target_account_id,
      tx.note,
      tx.id,
    ]
  );

  return tx;
}

export async function deleteTransaction(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
}

export async function reconcileAccountBalance(
  accountId: string,
  targetRealBalance: number
): Promise<{ previousBalance: number; newInitialBalance: number; delta: number }> {
  if (!Number.isFinite(targetRealBalance)) {
    throw new Error('Saldo nyata harus berupa angka yang valid.');
  }

  const db = await getDatabase();
  const summary = await getDashboardSummary();
  const account = summary.accounts.find((a) => a.id === accountId);
  if (!account) {
    throw new Error(`Akun '${accountId}' tidak ditemukan.`);
  }

  const roundedTarget = Math.round(targetRealBalance);
  const delta = roundedTarget - account.current_balance;
  const newInitialBalance = account.initial_balance + delta;

  await db.runAsync('UPDATE accounts SET initial_balance = ? WHERE id = ?', [
    newInitialBalance,
    accountId,
  ]);

  return {
    previousBalance: account.current_balance,
    newInitialBalance,
    delta,
  };
}

export async function mergeTransactionsFromImport(
  incoming: Transaction[]
): Promise<{ inserted: number; skipped: number }> {
  const db = await getDatabase();
  let inserted = 0;
  let skipped = 0;

  // Pastikan setiap akun yang disebut CSV ada di tabel accounts (untuk restore di HP baru)
  const existingAccounts = await getAccounts();
  const knownIds = new Set(existingAccounts.map((a) => a.id));

  await db.withTransactionAsync(async () => {
    for (const tx of incoming) {
      if (!knownIds.has(tx.source_account_id)) {
        await db.runAsync(
          'INSERT OR IGNORE INTO accounts (id, name, type, initial_balance) VALUES (?, ?, ?, 0)',
          [
            tx.source_account_id,
            tx.source_account_id,
            tx.source_account_id.toLowerCase().includes('piutang')
              ? 'RECEIVABLE'
              : tx.source_account_id.toLowerCase().includes('dompet')
              ? 'CASH'
              : 'BANK',
          ]
        );
        knownIds.add(tx.source_account_id);
      }
      if (tx.target_account_id && !knownIds.has(tx.target_account_id)) {
        await db.runAsync(
          'INSERT OR IGNORE INTO accounts (id, name, type, initial_balance) VALUES (?, ?, ?, 0)',
          [
            tx.target_account_id,
            tx.target_account_id,
            tx.target_account_id.toLowerCase().includes('piutang')
              ? 'RECEIVABLE'
              : tx.target_account_id.toLowerCase().includes('dompet')
              ? 'CASH'
              : 'BANK',
          ]
        );
        knownIds.add(tx.target_account_id);
      }

      const res = await db.runAsync(
        `INSERT OR IGNORE INTO transactions
          (id, date, time, tx_type, category, amount, method, source_account_id, target_account_id, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.date,
          tx.time,
          tx.tx_type,
          tx.category,
          tx.amount,
          tx.method,
          tx.source_account_id,
          tx.target_account_id,
          tx.note,
        ]
      );
      if (res.changes > 0) inserted += 1;
      else skipped += 1;
    }
  });

  return { inserted, skipped };
}

export async function replaceTransactionsFromImport(
  incoming: Transaction[]
): Promise<{ replaced: number }> {
  const db = await getDatabase();
  const existingAccounts = await getAccounts();
  const knownIds = new Set(existingAccounts.map((a) => a.id));

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions');
    for (const tx of incoming) {
      if (!knownIds.has(tx.source_account_id)) {
        await db.runAsync(
          'INSERT OR IGNORE INTO accounts (id, name, type, initial_balance) VALUES (?, ?, ?, 0)',
          [
            tx.source_account_id,
            tx.source_account_id,
            tx.source_account_id.toLowerCase().includes('piutang')
              ? 'RECEIVABLE'
              : tx.source_account_id.toLowerCase().includes('dompet')
              ? 'CASH'
              : 'BANK',
          ]
        );
        knownIds.add(tx.source_account_id);
      }
      if (tx.target_account_id && !knownIds.has(tx.target_account_id)) {
        await db.runAsync(
          'INSERT OR IGNORE INTO accounts (id, name, type, initial_balance) VALUES (?, ?, ?, 0)',
          [
            tx.target_account_id,
            tx.target_account_id,
            tx.target_account_id.toLowerCase().includes('piutang')
              ? 'RECEIVABLE'
              : tx.target_account_id.toLowerCase().includes('dompet')
              ? 'CASH'
              : 'BANK',
          ]
        );
        knownIds.add(tx.target_account_id);
      }

      await db.runAsync(
        `INSERT INTO transactions
          (id, date, time, tx_type, category, amount, method, source_account_id, target_account_id, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.date,
          tx.time,
          tx.tx_type,
          tx.category,
          tx.amount,
          tx.method,
          tx.source_account_id,
          tx.target_account_id,
          tx.note,
        ]
      );
    }
  });

  return { replaced: incoming.length };
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [accounts, transactions, paydayStr, budgetStr, lastSyncRaw, lockSecStr] =
    await Promise.all([
      getAccounts(),
      getAllTransactions(),
      getSetting('payday_day', '25'),
      getSetting('monthly_budget', '1900000'),
      getSetting('last_sync_at', ''),
      getSetting('auto_lock_seconds', '60'),
    ]);

  const balanceMap: Record<string, number> = {};
  const txCountMap: Record<string, number> = {};
  for (const acc of accounts) {
    balanceMap[acc.id] = acc.initial_balance;
    txCountMap[acc.id] = 0;
  }

  const paydayDay = Number.parseInt(paydayStr, 10) || 25;
  const monthlyBudget = Number.parseInt(budgetStr, 10) || 1900000;
  const autoLockSeconds = Number.parseInt(lockSecStr, 10);
  const now = new Date();
  const todayStr = formatDateLocal(now);
  const sevenDaysAgo = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 6
  );
  const sevenDaysAgoStr = formatDateLocal(sevenDaysAgo);
  const cycleStartDate = getCurrentCycleStartDate(paydayDay);

  let todayExpense = 0;
  let last7DaysExpense = 0;
  let cycleExpense = 0;
  const catMap: Record<string, { total: number; count: number }> = {};

  for (const tx of transactions) {
    txCountMap[tx.source_account_id] = (txCountMap[tx.source_account_id] ?? 0) + 1;
    if (tx.target_account_id) {
      txCountMap[tx.target_account_id] =
        (txCountMap[tx.target_account_id] ?? 0) + 1;
    }

    switch (tx.tx_type) {
      case 'MASUK':
        balanceMap[tx.source_account_id] =
          (balanceMap[tx.source_account_id] ?? 0) + tx.amount;
        break;
      case 'KELUAR':
        balanceMap[tx.source_account_id] =
          (balanceMap[tx.source_account_id] ?? 0) - tx.amount;
        if (tx.date === todayStr) {
          todayExpense += tx.amount;
        }
        if (tx.date >= sevenDaysAgoStr && tx.date <= todayStr) {
          last7DaysExpense += tx.amount;
        }
        if (tx.date >= cycleStartDate && tx.date <= todayStr) {
          cycleExpense += tx.amount;
          const prev = catMap[tx.category] ?? { total: 0, count: 0 };
          catMap[tx.category] = {
            total: prev.total + tx.amount,
            count: prev.count + 1,
          };
        }
        break;
      case 'TRANSFER':
      case 'PIUTANG':
      case 'UTANG':
      case 'PELUNASAN':
        balanceMap[tx.source_account_id] =
          (balanceMap[tx.source_account_id] ?? 0) - tx.amount;
        if (tx.target_account_id) {
          balanceMap[tx.target_account_id] =
            (balanceMap[tx.target_account_id] ?? 0) + tx.amount;
        }
        break;
    }
  }

  const categoryTotals: CategoryTotal[] = Object.entries(catMap)
    .map(([category, info]) => ({
      category,
      total: info.total,
      count: info.count,
      ratio: cycleExpense > 0 ? info.total / cycleExpense : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const accountsWithBalance: AccountWithBalance[] = accounts.map((acc) => ({
    ...acc,
    current_balance: balanceMap[acc.id] ?? acc.initial_balance,
    tx_count: txCountMap[acc.id] ?? 0,
  }));

  let bankTotal = 0;
  let ewalletTotal = 0;
  let cashTotal = 0;
  let piutangBalance = 0;

  for (const acc of accountsWithBalance) {
    if (acc.type === 'BANK') bankTotal += acc.current_balance;
    else if (acc.type === 'EWALLET') ewalletTotal += acc.current_balance;
    else if (acc.type === 'CASH') cashTotal += acc.current_balance;
    else if (acc.type === 'RECEIVABLE') piutangBalance += acc.current_balance;
  }

  const activeCash = bankTotal + ewalletTotal + cashTotal;
  const daysLeftToPayday = getDaysLeftToPayday(paydayDay);
  const dailySafeQuota = Math.floor(activeCash / daysLeftToPayday);
  const last7DaysAvg = Math.round(last7DaysExpense / 7);

  return {
    accounts: accountsWithBalance,
    activeCash,
    bankTotal,
    ewalletTotal,
    cashTotal,
    piutangBalance,
    daysLeftToPayday,
    dailySafeQuota,
    todayExpense,
    last7DaysExpense,
    last7DaysAvg,
    cycleStartDate,
    cycleExpense,
    categoryTotals,
    monthlyBudget,
    paydayDay,
    lastSyncAt: lastSyncRaw || null,
    autoLockSeconds: Number.isFinite(autoLockSeconds) ? autoLockSeconds : 60,
  };
}
