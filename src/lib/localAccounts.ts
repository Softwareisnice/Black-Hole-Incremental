import { sanitizeGameState } from '../game/engine';
import { GameState } from '../types/game';

export const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/;

const ACCOUNTS_KEY = 'bhi_local_accounts_v1';
const ACTIVE_USER_KEY = 'bhi_active_account_v1';
const LEGACY_GUEST_SAVE_KEY = 'aetherwerk_save_v1';
const ACCOUNT_SAVE_PREFIX = 'bhi_save_';

export interface LocalAccountRecord {
  id: string; // normalized lowercase username
  username: string; // display casing chosen by user
  saltHex: string;
  passwordHashHex: string;
  createdAtMs: number;
}

export interface LocalUser {
  id: string;
  username: string;
  createdAtMs: number;
}

export function validateUsername(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 20) return 'Username must be at most 20 characters.';
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, underscores (_), or hyphens (-).';
  }
  return null;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function derivePasswordHashHex(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function readAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is LocalAccountRecord =>
        typeof r === 'object' &&
        r !== null &&
        typeof (r as LocalAccountRecord).id === 'string' &&
        typeof (r as LocalAccountRecord).username === 'string' &&
        typeof (r as LocalAccountRecord).saltHex === 'string' &&
        typeof (r as LocalAccountRecord).passwordHashHex === 'string'
    );
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalAccountRecord[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota issues
  }
}

export function getActiveLocalUser(): LocalUser | null {
  try {
    const id = localStorage.getItem(ACTIVE_USER_KEY);
    if (!id) return null;
    const found = readAccounts().find((a) => a.id === id);
    if (!found) {
      localStorage.removeItem(ACTIVE_USER_KEY);
      return null;
    }
    return {
      id: found.id,
      username: found.username,
      createdAtMs: found.createdAtMs,
    };
  } catch {
    return null;
  }
}

export function listLocalAccountNames(): string[] {
  return readAccounts().map((a) => a.username);
}

export async function registerLocalAccount(
  rawUsername: string,
  password: string
): Promise<{ user?: LocalUser; error?: string }> {
  const err = validateUsername(rawUsername);
  if (err) return { error: err };
  if (password.length < 4) {
    return { error: 'Password must be at least 4 characters.' };
  }

  const username = rawUsername.trim();
  const id = username.toLowerCase();
  const accounts = readAccounts();
  if (accounts.some((a) => a.id === id)) {
    return { error: 'That username already exists on this device. Try signing in.' };
  }

  try {
    const saltHex = randomSaltHex();
    const passwordHashHex = await derivePasswordHashHex(password, saltHex);
    const record: LocalAccountRecord = {
      id,
      username,
      saltHex,
      passwordHashHex,
      createdAtMs: Date.now(),
    };
    writeAccounts([...accounts, record]);
    localStorage.setItem(ACTIVE_USER_KEY, id);
    return {
      user: {
        id: record.id,
        username: record.username,
        createdAtMs: record.createdAtMs,
      },
    };
  } catch {
    return { error: 'Could not create local account in this browser.' };
  }
}

export async function loginLocalAccount(
  rawUsername: string,
  password: string
): Promise<{ user?: LocalUser; error?: string }> {
  const id = rawUsername.trim().toLowerCase();
  if (!id || !password) {
    return { error: 'Please enter both username and password.' };
  }

  const found = readAccounts().find((a) => a.id === id);
  if (!found) {
    return { error: 'Invalid username or password.' };
  }

  try {
    const computed = await derivePasswordHashHex(password, found.saltHex);
    if (!timingSafeHexEqual(computed, found.passwordHashHex)) {
      return { error: 'Invalid username or password.' };
    }
    localStorage.setItem(ACTIVE_USER_KEY, found.id);
    return {
      user: {
        id: found.id,
        username: found.username,
        createdAtMs: found.createdAtMs,
      },
    };
  } catch {
    return { error: 'Sign-in failed in this browser.' };
  }
}

export function logoutLocalAccount(): void {
  try {
    localStorage.removeItem(ACTIVE_USER_KEY);
  } catch {
    // Ignore
  }
}

function saveKeyFor(accountId: string | null): string {
  return accountId ? `${ACCOUNT_SAVE_PREFIX}${accountId}` : LEGACY_GUEST_SAVE_KEY;
}

export function loadLocalSave(accountId: string | null = null): GameState | null {
  try {
    const raw = localStorage.getItem(saveKeyFor(accountId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    return sanitizeGameState(parsed, Date.now());
  } catch {
    return null;
  }
}

export function persistLocalSave(state: GameState, accountId: string | null = null): void {
  try {
    localStorage.setItem(saveKeyFor(accountId), JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearLocalSave(accountId: string | null = null): void {
  try {
    localStorage.removeItem(saveKeyFor(accountId));
  } catch {
    // Ignore
  }
}

export function exportSaveCode(state: GameState): string {
  const safe = sanitizeGameState(state, Date.now());
  const payload = JSON.stringify({ v: 1, s: safe });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `BHI1-${b64}`;
}

export function importSaveCode(rawCode: string): { state?: GameState; error?: string } {
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith('BHI1-')) {
    return { error: 'Invalid save code. Make sure it starts with "BHI1-".' };
  }
  try {
    let b64 = trimmed.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { v?: number; s?: Partial<GameState> };
    if (!parsed || !parsed.s || typeof parsed.s !== 'object') {
      return { error: 'Save code is corrupted or incomplete.' };
    }
    return { state: sanitizeGameState(parsed.s, Date.now()) };
  } catch {
    return { error: 'Could not read save code. Check that you copied all of it.' };
  }
}
