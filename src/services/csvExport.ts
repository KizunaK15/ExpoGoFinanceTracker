import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getAllTransactions } from '../db/queries';
import { Transaction } from '../types/finance';

const CSV_HEADER =
  'id,date,time,tx_type,category,amount,method,source_account_id,target_account_id,note';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatTransactionsToCsv(transactions: Transaction[]): string {
  const rows = transactions.map((tx) =>
    [
      tx.id,
      tx.date,
      tx.time,
      tx.tx_type,
      tx.category,
      tx.amount,
      tx.method,
      tx.source_account_id,
      tx.target_account_id ?? '',
      tx.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [CSV_HEADER, ...rows].join('\n');
}

export async function generateTransactionsCsv(): Promise<{
  csv: string;
  count: number;
}> {
  const transactions = await getAllTransactions();
  const sorted = [...transactions].sort((a, b) =>
    `${a.date} ${a.time} ${a.id}`.localeCompare(`${b.date} ${b.time} ${b.id}`)
  );
  return {
    csv: formatTransactionsToCsv(sorted),
    count: sorted.length,
  };
}

function getTodayFilename(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `keuangan_${yyyy}-${mm}-${dd}.csv`;
}

export async function exportTransactionsCsvAndShare(): Promise<{
  fileName: string;
  count: number;
}> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
  }

  const { csv, count } = await generateTransactionsCsv();
  const fileName = getTodayFilename();
  const file = new File(Paths.document, fileName);

  file.write(csv);

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export Data Keuangan (CSV)',
    UTI: 'public.comma-separated-values-text',
  });

  return { fileName, count };
}
