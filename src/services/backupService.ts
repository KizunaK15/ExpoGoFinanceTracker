import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getAccounts, getAllTransactions, getSetting } from '../db/queries';
import type { Account, Transaction } from '../types/finance';

export interface BackupPayload {
  app: 'DailyInThisEconomy';
  schemaVersion: 2;
  exportedAt: string;
  settings: {
    payday_day: string;
    monthly_budget: string;
    auto_lock_seconds: string;
    theme_mode: string;
  };
  accounts: Account[];
  transactions: Transaction[];
}

export interface BackupEnvelope extends BackupPayload {
  checksumSha256: string;
}

function getBackupFilename(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `dailyinthiseconomy_backup_${yyyy}-${mm}-${dd}.json`;
}

/**
 * Ekspor backup lengkap database lokal (tanpa kredensial/token rahasia)
 * disertai checksum SHA-256 untuk verifikasi integritas sebelum restore.
 */
export async function exportFullBackupJsonAndShare(): Promise<{
  fileName: string;
  accountCount: number;
  txCount: number;
}> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
  }

  const [accounts, transactions, paydayDay, monthlyBudget, autoLock, themeMode] =
    await Promise.all([
      getAccounts(),
      getAllTransactions(),
      getSetting('payday_day', '25'),
      getSetting('monthly_budget', '1900000'),
      getSetting('auto_lock_seconds', '60'),
      getSetting('theme_mode', 'system'),
    ]);

  const sortedTransactions = [...transactions].sort((a, b) =>
    `${a.date} ${a.time} ${a.id}`.localeCompare(`${b.date} ${b.time} ${b.id}`)
  );

  const payload: BackupPayload = {
    app: 'DailyInThisEconomy',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    settings: {
      payday_day: paydayDay,
      monthly_budget: monthlyBudget,
      auto_lock_seconds: autoLock,
      theme_mode: themeMode,
    },
    accounts,
    transactions: sortedTransactions,
  };

  const checksumSha256 = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    JSON.stringify(payload)
  );

  const envelope: BackupEnvelope = {
    ...payload,
    checksumSha256,
  };

  const fileName = getBackupFilename();
  const file = new File(Paths.document, fileName);
  file.write(JSON.stringify(envelope, null, 2));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Backup Lengkap DailyInThisEconomy (JSON)',
  });

  return {
    fileName,
    accountCount: accounts.length,
    txCount: sortedTransactions.length,
  };
}
