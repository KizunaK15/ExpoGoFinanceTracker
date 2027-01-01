import * as SecureStore from 'expo-secure-store';
import { setSetting } from '../db/queries';
import { PaymentMethod, Transaction, TxType } from '../types/finance';
import { generateTransactionsCsv } from './csvExport';

const KEY_TOKEN = 'gh_pat_token';
const KEY_OWNER = 'gh_repo_owner';
const KEY_REPO = 'gh_repo_name';
const KEY_PATH = 'gh_file_path';

const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export interface GitHubSyncConfig {
  token: string;
  owner: string;
  repo: string;
  path: string;
}

export async function getGitHubConfig(): Promise<GitHubSyncConfig> {
  const [token, owner, repo, path] = await Promise.all([
    SecureStore.getItemAsync(KEY_TOKEN, SECURE_OPTS),
    SecureStore.getItemAsync(KEY_OWNER, SECURE_OPTS),
    SecureStore.getItemAsync(KEY_REPO, SECURE_OPTS),
    SecureStore.getItemAsync(KEY_PATH, SECURE_OPTS),
  ]);

  return {
    token: token ?? '',
    owner: owner ?? '',
    repo: repo ?? '',
    path: path ?? 'data/keuangan.csv',
  };
}

export async function saveGitHubConfig(config: GitHubSyncConfig): Promise<void> {
  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const path = config.path.trim().replace(/^\/+/, '') || 'data/keuangan.csv';
  const token = config.token.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');

  if (!owner || !repo || !token) {
    throw new Error('Owner, nama repo private, dan Personal Access Token wajib diisi.');
  }

  await Promise.all([
    SecureStore.setItemAsync(KEY_TOKEN, token, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_OWNER, owner, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_REPO, repo, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_PATH, path, SECURE_OPTS),
  ]);
}

export async function clearGitHubConfig(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(KEY_TOKEN, SECURE_OPTS),
    SecureStore.deleteItemAsync(KEY_OWNER, SECURE_OPTS),
    SecureStore.deleteItemAsync(KEY_REPO, SECURE_OPTS),
    SecureStore.deleteItemAsync(KEY_PATH, SECURE_OPTS),
  ]);
}

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function utf8ToBase64(input: string): string {
  const utf8 = unescape(encodeURIComponent(input));
  const bytes = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) {
    bytes[i] = utf8.charCodeAt(i);
  }

  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;

    const c1 = b1 >> 2;
    const c2 = ((b1 & 3) << 4) | (b2 >> 4);
    const c3 = ((b2 & 15) << 2) | (b3 >> 6);
    const c4 = b3 & 63;

    output += BASE64_CHARS[c1] + BASE64_CHARS[c2];
    output += i + 1 < bytes.length ? BASE64_CHARS[c3] : '=';
    output += i + 2 < bytes.length ? BASE64_CHARS[c4] : '=';
  }
  return output;
}

function base64ToUtf8(base64: string): string {
  const cleaned = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i += 4) {
    const e1 = BASE64_CHARS.indexOf(cleaned[i]);
    const e2 = BASE64_CHARS.indexOf(cleaned[i + 1]);
    const e3 = cleaned[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(cleaned[i + 2]);
    const e4 = cleaned[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(cleaned[i + 3]);

    if (e1 < 0 || e2 < 0) continue;
    bytes.push((e1 << 2) | (e2 >> 4));
    if (e3 >= 0) bytes.push(((e2 & 15) << 4) | (e3 >> 2));
    if (e4 >= 0) bytes.push(((e3 & 3) << 6) | e4);
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return decodeURIComponent(escape(binary));
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

const VALID_TX_TYPES = new Set<TxType>([
  'MASUK',
  'KELUAR',
  'TRANSFER',
  'PIUTANG',
  'PELUNASAN',
]);
const VALID_METHODS = new Set<PaymentMethod>(['QR', 'TUNAI', 'TRANSFER', 'EWALLET']);

export function parseTransactionsCsv(csv: string): Transaction[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return [];

  const parsed: Transaction[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 8) continue;

    const txType = cols[3] as TxType;
    const method = cols[6] as PaymentMethod;
    const amount = Number.parseInt(cols[5], 10);

    if (!cols[0] || !VALID_TX_TYPES.has(txType) || !VALID_METHODS.has(method)) {
      continue;
    }
    if (!Number.isFinite(amount) || amount <= 0) continue;

    parsed.push({
      id: cols[0],
      date: cols[1],
      time: cols[2],
      tx_type: txType,
      category: cols[4] || 'Lainnya',
      amount,
      method,
      source_account_id: cols[7] || 'dompet',
      target_account_id: cols[8] ? cols[8] : null,
      note: cols[9] ? cols[9] : null,
    });
  }
  return parsed;
}

function formatCommitTimestamp(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function buildEndpointAndHeaders(config: GitHubSyncConfig) {
  const encodedPath = config.path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const endpoint = `https://api.github.com/repos/${encodeURIComponent(
    config.owner
  )}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`;

  const headers = {
    Authorization: `Bearer ${config.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
  return { endpoint, headers };
}

export async function syncCsvToGitHub(): Promise<{
  count: number;
  path: string;
  commitMessage: string;
}> {
  const config = await getGitHubConfig();
  if (!config.token || !config.owner || !config.repo) {
    throw new Error(
      'Konfigurasi GitHub belum lengkap. Isi opsional lewat tombol Settings di tab Riwayat.'
    );
  }

  const { endpoint, headers } = buildEndpointAndHeaders(config);

  let currentSha: string | undefined;
  const getRes = await fetch(endpoint, { method: 'GET', headers });
  if (getRes.ok) {
    const existing = (await getRes.json()) as { sha?: string };
    currentSha = existing.sha;
  } else if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`Gagal cek file GitHub (${getRes.status}): ${errText}`);
  }

  const { csv, count } = await generateTransactionsCsv();
  const timestamp = formatCommitTimestamp(new Date());
  const commitMessage = `sync: update ${timestamp}`;

  const putBody: { message: string; content: string; sha?: string } = {
    message: commitMessage,
    content: utf8ToBase64(csv),
  };
  if (currentSha) {
    putBody.sha = currentSha;
  }

  const putRes = await fetch(endpoint, {
    method: 'PUT',
    headers,
    body: JSON.stringify(putBody),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`Sync ke GitHub gagal (${putRes.status}): ${errText}`);
  }

  await setSetting('last_sync_at', timestamp);
  return { count, path: config.path, commitMessage };
}

export async function pullCsvFromGitHub(): Promise<{
  transactions: Transaction[];
  path: string;
}> {
  const config = await getGitHubConfig();
  if (!config.token || !config.owner || !config.repo) {
    throw new Error(
      'Konfigurasi GitHub belum lengkap. Isi lewat tombol Settings terlebih dahulu.'
    );
  }

  const { endpoint, headers } = buildEndpointAndHeaders(config);
  const res = await fetch(endpoint, { method: 'GET', headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal menarik CSV dari GitHub (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { content?: string };
  if (!data.content) {
    throw new Error('File CSV di GitHub kosong atau tidak dapat dibaca.');
  }

  const csv = base64ToUtf8(data.content);
  const transactions = parseTransactionsCsv(csv);
  await setSetting('last_sync_at', formatCommitTimestamp(new Date()));

  return { transactions, path: config.path };
}
