import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { SAVE_SCHEMA_VERSION, sanitizeGameState } from '../game/engine';
import { GameState } from '../types/game';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_STORAGE_KEY = 'aetherwerk_save_v1';
const COLLECTION_NAME = 'gameSaves';

export function loadLocalSave(): GameState | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    return sanitizeGameState(parsed, Date.now());
  } catch {
    return null;
  }
}

export function persistLocalSave(state: GameState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearLocalSave(): void {
  try {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function buildPayload(uid: string, state: GameState, isCreate: boolean) {
  const safe = sanitizeGameState(state, Date.now());
  const basePayload = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    aether: Number.isFinite(safe.aether) ? Math.max(0, safe.aether) : 0,
    runAether: Number.isFinite(safe.runAether) ? Math.max(0, safe.runAether) : 0,
    lifetimeAether: Number.isFinite(safe.lifetimeAether) ? Math.max(0, safe.lifetimeAether) : 0,
    shards: Math.max(0, Math.floor(safe.shards)),
    totalShards: Math.max(0, Math.floor(safe.totalShards)),
    essence: Math.max(0, Math.floor(safe.essence)),
    totalEssence: Math.max(0, Math.floor(safe.totalEssence)),
    prestigeCount: Math.max(0, Math.floor(safe.prestigeCount)),
    ascensionCount: Math.max(0, Math.floor(safe.ascensionCount)),
    totalClicks: Math.max(0, Math.floor(safe.totalClicks)),
    totalPlayTimeSec: Number.isFinite(safe.totalPlayTimeSec) ? Math.max(0, safe.totalPlayTimeSec) : 0,
    goldenStarsClicked: Math.max(0, Math.floor(safe.goldenStarsClicked)),
    offlineTotalAether: Number.isFinite(safe.offlineTotalAether) ? Math.max(0, safe.offlineTotalAether) : 0,
    buildings: safe.buildings,
    upgrades: safe.upgrades.slice(0, 200),
    skills: safe.skills,
    achievements: safe.achievements.slice(0, 120),
    relics: safe.relics.slice(0, 60),
    autoBuyEnabled: safe.autoBuyEnabled,
    expedition: safe.expedition
      ? {
          id: safe.expedition.id.slice(0, 64),
          startedAtMs: Math.min(4102444800000, Math.max(0, Math.floor(safe.expedition.startedAtMs))),
          durationSec: Math.min(86400, Math.max(1, Math.floor(safe.expedition.durationSec))),
        }
      : {},
    expeditionsCompleted: Math.max(0, Math.floor(safe.expeditionsCompleted)),
    settings: {
      soundEnabled: Boolean(safe.settings.soundEnabled),
      numberFormat: safe.settings.numberFormat === 'sci' ? 'sci' : 'de',
      particlesEnabled: Boolean(safe.settings.particlesEnabled),
    },
    lastSavedAtMs: Math.min(4102444800000, Math.max(0, Date.now())),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ...basePayload,
      ownerId: uid,
      createdAt: serverTimestamp(),
    };
  }
  return basePayload;
}

export async function loadCloudSave(uid: string): Promise<{ state: GameState | null; exists: boolean }> {
  const path = `${COLLECTION_NAME}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAME, uid));
    if (!snap.exists()) {
      return { state: null, exists: false };
    }
    const data = snap.data() as Record<string, unknown>;
    const rawExpedition =
      data.expedition &&
      typeof data.expedition === 'object' &&
      Object.keys(data.expedition as object).length === 3
        ? data.expedition
        : null;
    const state = sanitizeGameState(
      {
        ...(data as Partial<GameState>),
        expedition: rawExpedition as GameState['expedition'],
      },
      Date.now()
    );
    return { state, exists: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudState(
  uid: string,
  state: GameState,
  cloudDocExists: boolean
): Promise<{ savedAtMs: number; exists: boolean }> {
  const path = `${COLLECTION_NAME}/${uid}`;
  const ref = doc(db, COLLECTION_NAME, uid);
  const nowMs = Date.now();
  try {
    if (!cloudDocExists) {
      await setDoc(ref, buildPayload(uid, state, true));
    } else {
      await updateDoc(ref, buildPayload(uid, state, false));
    }
    return { savedAtMs: nowMs, exists: true };
  } catch (error) {
    handleFirestoreError(error, cloudDocExists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCloudSave(uid: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${uid}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
