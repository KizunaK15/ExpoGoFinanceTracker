import * as SQLite from 'expo-sqlite';

const DB_NAME = 'personal_finance.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbInstance;
}

async function migrateAccountsTableIfNeeded(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ sql: string }>(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'accounts'`
  );
  if (!row?.sql || (row.sql.includes("'EWALLET'") && row.sql.includes("'DEBT'"))) {
    return;
  }

  // Migrasi aman tanpa menghapus transaksi/saldo lama untuk mendukung EWALLET & DEBT (Utang)
  await db.execAsync(`
    PRAGMA foreign_keys = OFF;
    BEGIN TRANSACTION;
    CREATE TABLE accounts_new (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('BANK', 'EWALLET', 'CASH', 'RECEIVABLE', 'DEBT')),
      initial_balance INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO accounts_new (id, name, type, initial_balance)
      SELECT id, name, type, initial_balance FROM accounts;
    DROP TABLE accounts;
    ALTER TABLE accounts_new RENAME TO accounts;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

async function migrateTransactionsTableIfNeeded(
  db: SQLite.SQLiteDatabase
): Promise<void> {
  const row = await db.getFirstAsync<{ sql: string }>(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'transactions'`
  );
  if (!row?.sql || (row.sql.includes("'EWALLET'") && row.sql.includes("'UTANG'"))) {
    return;
  }

  await db.execAsync(`
    PRAGMA foreign_keys = OFF;
    BEGIN TRANSACTION;
    CREATE TABLE transactions_new (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      tx_type TEXT NOT NULL CHECK (tx_type IN ('MASUK', 'KELUAR', 'TRANSFER', 'PIUTANG', 'UTANG', 'PELUNASAN')),
      category TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      method TEXT NOT NULL CHECK (method IN ('QR', 'TUNAI', 'TRANSFER', 'EWALLET')),
      source_account_id TEXT NOT NULL,
      target_account_id TEXT,
      note TEXT,
      FOREIGN KEY (source_account_id) REFERENCES accounts(id),
      FOREIGN KEY (target_account_id) REFERENCES accounts(id)
    );
    INSERT INTO transactions_new
      (id, date, time, tx_type, category, amount, method, source_account_id, target_account_id, note)
      SELECT id, date, time, tx_type, category, amount, method, source_account_id, target_account_id, note
      FROM transactions;
    DROP TABLE transactions;
    ALTER TABLE transactions_new RENAME TO transactions;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

export async function initDatabase(): Promise<void> {
  const db = await getDatabase();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('BANK', 'EWALLET', 'CASH', 'RECEIVABLE', 'DEBT')),
      initial_balance INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      tx_type TEXT NOT NULL CHECK (tx_type IN ('MASUK', 'KELUAR', 'TRANSFER', 'PIUTANG', 'UTANG', 'PELUNASAN')),
      category TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      method TEXT NOT NULL CHECK (method IN ('QR', 'TUNAI', 'TRANSFER', 'EWALLET')),
      source_account_id TEXT NOT NULL,
      target_account_id TEXT,
      note TEXT,
      FOREIGN KEY (source_account_id) REFERENCES accounts(id),
      FOREIGN KEY (target_account_id) REFERENCES accounts(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  await migrateAccountsTableIfNeeded(db);
  await migrateTransactionsTableIfNeeded(db);

  // Seed hanya jika tabel accounts benar-benar kosong (pengguna baru)
  const countRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) as cnt FROM accounts'
  );
  if ((countRow?.cnt ?? 0) === 0) {
    await db.execAsync(`
      INSERT OR IGNORE INTO accounts (id, name, type, initial_balance) VALUES
        ('mandiri', 'Mandiri', 'BANK', 0),
        ('dompet', 'Dompet Tunai', 'CASH', 0),
        ('piutang', 'Piutang', 'RECEIVABLE', 0),
        ('utang', 'Utang', 'DEBT', 0);
    `);
  }

  await db.execAsync(`
    INSERT OR IGNORE INTO settings (key, value) VALUES
      ('payday_day', '25'),
      ('monthly_budget', '1900000'),
      ('auto_lock_seconds', '60');
  `);
}
