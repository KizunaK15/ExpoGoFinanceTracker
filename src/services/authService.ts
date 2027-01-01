import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const KEY_AUTH_ENABLED = 'auth_enabled';
const KEY_USERNAME = 'auth_username';
const KEY_PASSWORD_SALT = 'auth_password_salt';
const KEY_PASSWORD_HASH = 'auth_password_hash';
const KEY_PIN_SALT = 'auth_pin_salt';
const KEY_PIN_HASH = 'auth_pin_hash';
const KEY_HASH_VER = 'auth_hash_ver';
const KEY_FAILED_ATTEMPTS = 'auth_failed_attempts';
const KEY_LOCKED_UNTIL = 'auth_locked_until';

// Hardened iterated key stretching (mengurangi kecepatan brute-force offline)
const HASH_VERSION = 'v2';
const HASH_ROUNDS = 1200;

const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export interface AuthState {
  isRegistered: boolean;
  username: string;
  biometricAvailable: boolean;
  failedAttempts: number;
  lockedUntilMs: number;
}

export interface VerifyResult {
  ok: boolean;
  lockedUntilMs: number;
  failedAttempts: number;
  message?: string;
}

async function makeSalt(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashLegacyV1(secret: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${secret}`
  );
}

async function hashStretchedV2(secret: string, salt: string): Promise<string> {
  let digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${secret}`
  );
  // Iterated stretching; menjaga UX tetap responsif di Android sambil memperberat brute-force
  for (let i = 1; i < HASH_ROUNDS; i += 1) {
    digest = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${digest}:${salt}:${i}`
    );
  }
  return digest;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function computeLockoutDurationMs(attempts: number): number {
  if (attempts >= 15) return 10 * 60 * 1000; // 10 menit
  if (attempts >= 10) return 2 * 60 * 1000; // 2 menit
  if (attempts >= 5) return 30 * 1000; // 30 detik
  return 0;
}

async function getLockStatus(): Promise<{ failedAttempts: number; lockedUntilMs: number }> {
  const [attemptsRaw, lockedRaw] = await Promise.all([
    SecureStore.getItemAsync(KEY_FAILED_ATTEMPTS, SECURE_OPTS),
    SecureStore.getItemAsync(KEY_LOCKED_UNTIL, SECURE_OPTS),
  ]);
  return {
    failedAttempts: Number.parseInt(attemptsRaw ?? '0', 10) || 0,
    lockedUntilMs: Number.parseInt(lockedRaw ?? '0', 10) || 0,
  };
}

async function recordFailure(): Promise<{ failedAttempts: number; lockedUntilMs: number }> {
  const current = await getLockStatus();
  const nextAttempts = current.failedAttempts + 1;
  const duration = computeLockoutDurationMs(nextAttempts);
  const lockedUntilMs = duration > 0 ? Date.now() + duration : 0;

  await Promise.all([
    SecureStore.setItemAsync(KEY_FAILED_ATTEMPTS, String(nextAttempts), SECURE_OPTS),
    SecureStore.setItemAsync(KEY_LOCKED_UNTIL, String(lockedUntilMs), SECURE_OPTS),
  ]);
  return { failedAttempts: nextAttempts, lockedUntilMs };
}

async function resetFailures(): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(KEY_FAILED_ATTEMPTS, '0', SECURE_OPTS),
    SecureStore.setItemAsync(KEY_LOCKED_UNTIL, '0', SECURE_OPTS),
  ]);
}

export async function getAuthState(): Promise<AuthState> {
  const [enabled, username, hasHardware, isEnrolled, lock] = await Promise.all([
    SecureStore.getItemAsync(KEY_AUTH_ENABLED, SECURE_OPTS),
    SecureStore.getItemAsync(KEY_USERNAME, SECURE_OPTS),
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    getLockStatus(),
  ]);

  return {
    isRegistered: enabled === 'true',
    username: username ?? '',
    biometricAvailable: hasHardware && isEnrolled,
    failedAttempts: lock.failedAttempts,
    lockedUntilMs: lock.lockedUntilMs,
  };
}

export async function registerLocalAccount(params: {
  username: string;
  password: string;
  pin: string;
}): Promise<void> {
  const username = params.username.trim();
  const password = params.password;
  const pin = params.pin.trim();

  if (!username) {
    throw new Error('Nama panggilan / username wajib diisi.');
  }
  if (password.length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  if (!/^\d{6}$/.test(pin)) {
    throw new Error('PIN harus tepat 6 digit angka.');
  }

  const [passwordSalt, pinSalt] = await Promise.all([makeSalt(), makeSalt()]);
  const [passwordHash, pinHash] = await Promise.all([
    hashStretchedV2(password, passwordSalt),
    hashStretchedV2(pin, pinSalt),
  ]);

  await Promise.all([
    SecureStore.setItemAsync(KEY_USERNAME, username, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_PASSWORD_SALT, passwordSalt, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_PASSWORD_HASH, passwordHash, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_PIN_SALT, pinSalt, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_PIN_HASH, pinHash, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_HASH_VER, HASH_VERSION, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_AUTH_ENABLED, 'true', SECURE_OPTS),
  ]);
  await resetFailures();
}

async function verifySecretWithRateLimit(
  secret: string,
  saltKey: string,
  hashKey: string,
  label: string
): Promise<VerifyResult> {
  const lock = await getLockStatus();
  const now = Date.now();
  if (lock.lockedUntilMs > now) {
    const remainSec = Math.ceil((lock.lockedUntilMs - now) / 1000);
    return {
      ok: false,
      lockedUntilMs: lock.lockedUntilMs,
      failedAttempts: lock.failedAttempts,
      message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${remainSec} detik.`,
    };
  }

  const [salt, storedHash, hashVer] = await Promise.all([
    SecureStore.getItemAsync(saltKey, SECURE_OPTS),
    SecureStore.getItemAsync(hashKey, SECURE_OPTS),
    SecureStore.getItemAsync(KEY_HASH_VER, SECURE_OPTS),
  ]);

  if (!salt || !storedHash) {
    return {
      ok: false,
      lockedUntilMs: 0,
      failedAttempts: lock.failedAttempts,
      message: 'Kredensial lokal belum disiapkan.',
    };
  }

  const candidate =
    hashVer === HASH_VERSION
      ? await hashStretchedV2(secret, salt)
      : await hashLegacyV1(secret, salt);

  if (timingSafeEqual(candidate, storedHash)) {
    // Auto-upgrade hash v1 -> v2 saat berhasil login
    if (hashVer !== HASH_VERSION) {
      const upgradedSalt = await makeSalt();
      const upgradedHash = await hashStretchedV2(secret, upgradedSalt);
      await Promise.all([
        SecureStore.setItemAsync(saltKey, upgradedSalt, SECURE_OPTS),
        SecureStore.setItemAsync(hashKey, upgradedHash, SECURE_OPTS),
        SecureStore.setItemAsync(KEY_HASH_VER, HASH_VERSION, SECURE_OPTS),
      ]);
    }
    await resetFailures();
    return { ok: true, lockedUntilMs: 0, failedAttempts: 0 };
  }

  const next = await recordFailure();
  if (next.lockedUntilMs > Date.now()) {
    const remainSec = Math.ceil((next.lockedUntilMs - Date.now()) / 1000);
    return {
      ok: false,
      lockedUntilMs: next.lockedUntilMs,
      failedAttempts: next.failedAttempts,
      message: `${label} salah. Akun dikunci sementara selama ${remainSec} detik.`,
    };
  }

  const leftBeforeLock = 5 - (next.failedAttempts % 5);
  return {
    ok: false,
    lockedUntilMs: 0,
    failedAttempts: next.failedAttempts,
    message: `${label} salah. (${leftBeforeLock} percobaan lagi sebelum kunci sementara)`,
  };
}

export async function verifyPin(pin: string): Promise<VerifyResult> {
  return verifySecretWithRateLimit(pin.trim(), KEY_PIN_SALT, KEY_PIN_HASH, 'PIN');
}

export async function verifyPassword(password: string): Promise<VerifyResult> {
  return verifySecretWithRateLimit(
    password,
    KEY_PASSWORD_SALT,
    KEY_PASSWORD_HASH,
    'Password'
  );
}

export async function authenticateWithBiometric(): Promise<boolean> {
  const lock = await getLockStatus();
  if (lock.lockedUntilMs > Date.now()) {
    return false;
  }

  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  if (!hasHardware || !isEnrolled) return false;

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Buka DailyInThisEconomy',
    cancelLabel: 'Gunakan PIN',
    fallbackLabel: 'Gunakan PIN',
  });
  if (result.success) {
    await resetFailures();
  }
  return result.success;
}

export async function updatePinWithPassword(
  password: string,
  newPin: string
): Promise<void> {
  const res = await verifyPassword(password);
  if (!res.ok) {
    throw new Error(res.message ?? 'Password lokal salah.');
  }
  if (!/^\d{6}$/.test(newPin.trim())) {
    throw new Error('PIN baru harus tepat 6 digit angka.');
  }
  const pinSalt = await makeSalt();
  const pinHash = await hashStretchedV2(newPin.trim(), pinSalt);
  await Promise.all([
    SecureStore.setItemAsync(KEY_PIN_SALT, pinSalt, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_PIN_HASH, pinHash, SECURE_OPTS),
    SecureStore.setItemAsync(KEY_HASH_VER, HASH_VERSION, SECURE_OPTS),
  ]);
}
