const ADMIN_LOCK_STORAGE_KEY = 'bhi_admin_lock_v1';
const ADMIN_ITERATIONS = 120_000;

interface StoredAdminLock {
  saltHex: string;
  hashHex: string;
  updatedAtMs: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function deriveHashHex(passphrase: string, salt: Uint8Array): Promise<string> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: ADMIN_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function getBuildTimeLock(): StoredAdminLock | null {
  const raw = import.meta.env.VITE_ADMIN_KEY_HASH as string | undefined;
  if (!raw || !raw.includes(':')) return null;
  const [saltHex, hashHex] = raw.trim().split(':');
  if (!hexToBytes(saltHex) || !hexToBytes(hashHex)) return null;
  return { saltHex, hashHex, updatedAtMs: 0 };
}

function getLocalStoredLock(): StoredAdminLock | null {
  try {
    const raw = localStorage.getItem(ADMIN_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAdminLock>;
    if (typeof parsed.saltHex !== 'string' || typeof parsed.hashHex !== 'string') return null;
    if (!hexToBytes(parsed.saltHex) || !hexToBytes(parsed.hashHex)) return null;
    return {
      saltHex: parsed.saltHex,
      hashHex: parsed.hashHex,
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : 0,
    };
  } catch {
    return null;
  }
}

export function getAdminLockSource(): 'build' | 'local' | 'none' {
  if (getBuildTimeLock()) return 'build';
  if (getLocalStoredLock()) return 'local';
  return 'none';
}

export function hasAdminPassphrase(): boolean {
  return getAdminLockSource() !== 'none';
}

export async function setLocalAdminPassphrase(
  passphrase: string
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 4) {
    return { ok: false, error: 'Passphrase must be at least 4 characters long.' };
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashHex = await deriveHashHex(trimmed, salt);
  const record: StoredAdminLock = {
    saltHex: bytesToHex(salt),
    hashHex,
    updatedAtMs: Date.now(),
  };
  localStorage.setItem(ADMIN_LOCK_STORAGE_KEY, JSON.stringify(record));
  return { ok: true };
}

export async function verifyAdminPassphrase(passphrase: string): Promise<boolean> {
  const lock = getBuildTimeLock() || getLocalStoredLock();
  if (!lock) return false;
  const salt = hexToBytes(lock.saltHex);
  if (!salt) return false;
  const candidate = await deriveHashHex(passphrase.trim(), salt);
  return timingSafeEqual(candidate, lock.hashHex);
}

export function clearLocalAdminPassphrase(): void {
  localStorage.removeItem(ADMIN_LOCK_STORAGE_KEY);
}
