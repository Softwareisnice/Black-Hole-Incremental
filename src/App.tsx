import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Cloud, CloudCheck, CloudOff, Loader2 } from 'lucide-react';
import { AchievementsPanel } from './components/AchievementsPanel';
import { ActiveAbilityId, AetherCore, AetherCoreHandle } from './components/AetherCore';
import { CometEvent } from './components/CometEvent';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpeditionsPanel } from './components/ExpeditionsPanel';
import { BuyMode, GeneratorsPanel } from './components/GeneratorsPanel';
import { AccountSettingsModal, ExpeditionRewardModal, OfflineModal } from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrestigePanel } from './components/PrestigePanel';
import { PreviewLauncher } from './components/PreviewLauncher';
import { SkillTreeView } from './components/SkillTreeView';
import { UpgradesPanel } from './components/UpgradesPanel';
import { assetUrl } from './lib/assetUrl';
import { ACHIEVEMENTS, BUILDINGS, SKILLS, UPGRADES } from './game/content';
import {
  applyAscension,
  applyPrestige,
  calculateBulkCost,
  checkNewAchievements,
  computeDerivedStats,
  computeOfflineReport,
  createInitialState,
  getSkillCost,
  getSkillRank,
  isSkillUnlocked,
  resolveExpeditionReward,
} from './game/engine';
import {
  clearLocalSave,
  deleteCloudSave,
  loadCloudSave,
  loadLocalSave,
  persistLocalSave,
  saveCloudState,
} from './lib/cloudSave';
import { auth, googleProvider, testConnection } from './lib/firebase';
import { formatNumber } from './lib/format';
import { sound } from './lib/sound';
import {
  CloudSyncState,
  ExpeditionDef,
  ExpeditionRewardReport,
  GameSettings,
  GameState,
  GameTab,
  OfflineReport,
} from './types/game';

interface Toast {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'gold' | 'teal' | 'warn';
}

interface GoldenComet {
  id: number;
  direction: 'right' | 'left';
  startOffsetPct: number;
}

const NAV_TABS: { id: GameTab; label: string }[] = [
  { id: 'werk', label: 'Core' },
  { id: 'verbesserungen', label: 'Upgrades' },
  { id: 'skilltree', label: 'Skill Tree' },
  { id: 'prestige', label: 'Collapse' },
  { id: 'expedition', label: 'Expeditions' },
  { id: 'erfolge', label: 'Stats' },
];

function isIframeWithoutPlay(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('play') === '1') return false;
    return window.self !== window.top;
  } catch {
    return false;
  }
}

function buildLaunchUrl(): string {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('play', '1');
    return url.toString();
  } catch {
    return '?play=1';
  }
}

export default function App() {
  const [showLauncher, setShowLauncher] = useState<boolean>(() => isIframeWithoutPlay());
  const launchUrl = useMemo(() => buildLaunchUrl(), []);

  if (showLauncher) {
    return (
      <PreviewLauncher
        launchUrl={launchUrl}
        onPlayInline={() => setShowLauncher(false)}
      />
    );
  }

  return <EventHorizonGame />;
}

function EventHorizonGame() {
  const [state, setState] = useState<GameState>(() => loadLocalSave() || createInitialState());
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  const [activeTab, setActiveTab] = useState<GameTab>('werk');
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Active temporary mechanics (not persisted)
  const [comboFill, setComboFill] = useState(0);
  const [overdriveTimeLeft, setOverdriveTimeLeft] = useState(0);
  const [cometBuffTimeLeft, setCometBuffTimeLeft] = useState(0);
  const [welcomeBoostTimeLeft, setWelcomeBoostTimeLeft] = useState(0);
  const [timeWarpLeft, setTimeWarpLeft] = useState(0);
  const [abilityCooldowns, setAbilityCooldowns] = useState<Record<ActiveAbilityId, number>>({
    pulse: 0,
    warp: 0,
    surge: 0,
  });
  const [comet, setComet] = useState<GoldenComet | null>(null);
  const coreRef = useRef<AetherCoreHandle | null>(null);

  // Modals & notifications
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [expeditionReport, setExpeditionReport] = useState<ExpeditionRewardReport | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Firebase Auth & Cloud Sync state
  const [user, setUser] = useState<User | null>(null);
  const [cloudState, setCloudState] = useState<CloudSyncState>('guest');
  const [lastCloudSaveAtMs, setLastCloudSaveAtMs] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const cloudDocExistsRef = useRef(false);
  const dirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const initialOfflineCheckedRef = useRef(false);

  // Ref mirrors for tick loop
  const overdriveRef = useRef(overdriveTimeLeft);
  overdriveRef.current = overdriveTimeLeft;
  const cometBuffRef = useRef(cometBuffTimeLeft);
  cometBuffRef.current = cometBuffTimeLeft;
  const welcomeRef = useRef(welcomeBoostTimeLeft);
  welcomeRef.current = welcomeBoostTimeLeft;
  const timeWarpRef = useRef(timeWarpLeft);
  timeWarpRef.current = timeWarpLeft;
  const cometFreqRef = useRef(1);

  const pushToast = useCallback(
    (title: string, subtitle?: string, tone: Toast['tone'] = 'gold') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-3), { id, title, subtitle, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Sync audio enabled flag
  useEffect(() => {
    sound.setEnabled(state.settings.soundEnabled);
  }, [state.settings.soundEnabled]);

  // Compute active buff multiplier
  const baseDerivedForBuff = useMemo(() => computeDerivedStats(state, 1), [state]);
  const activeBuffMult = useMemo(() => {
    let m = 1;
    if (overdriveTimeLeft > 0) m *= baseDerivedForBuff.overdriveMultiplier;
    if (cometBuffTimeLeft > 0) m *= 3;
    if (welcomeBoostTimeLeft > 0) m *= 2;
    if (timeWarpLeft > 0) m *= 3;
    return m;
  }, [
    baseDerivedForBuff.overdriveMultiplier,
    cometBuffTimeLeft,
    overdriveTimeLeft,
    timeWarpLeft,
    welcomeBoostTimeLeft,
  ]);

  const derived = useMemo(() => computeDerivedStats(state, activeBuffMult), [state, activeBuffMult]);
  cometFreqRef.current = derived.cometFreqMult;

  const abilityMaxCooldowns = useMemo<Record<ActiveAbilityId, number>>(
    () => ({
      pulse: Math.max(12, Math.round(40 * derived.abilityCooldownMult)),
      warp: Math.max(25, Math.round(90 * derived.abilityCooldownMult)),
      surge: Math.max(40, Math.round(140 * derived.abilityCooldownMult)),
    }),
    [derived.abilityCooldownMult]
  );

  // Pure achievement checker effect (keeps state updaters side-effect free)
  useEffect(() => {
    const achRes = checkNewAchievements(state);
    if (achRes.newIds.length > 0) {
      setState(achRes.updated);
      achRes.newIds.forEach((aid) => {
        const def = ACHIEVEMENTS.find((a) => a.id === aid);
        if (def) {
          pushToast(`Achievement: ${def.name}`, '+5% Mass gain permanently', 'gold');
        }
      });
      sound.playAchievement();
      dirtyRef.current = true;
    }
  }, [state, pushToast]);

  // Action counts for quiet nav hints
  const affordableUpgradesCount = useMemo(() => {
    const owned = new Set(state.upgrades);
    return UPGRADES.filter((u) => !owned.has(u.id) && u.isUnlocked(state) && state.aether >= u.cost).length;
  }, [state]);

  const expeditionReady =
    state.expedition !== null &&
    nowMs >= state.expedition.startedAtMs + state.expedition.durationSec * 1000;

  // Startup connection check
  useEffect(() => {
    testConnection().then((online) => {
      if (!online) setCloudState('offline');
    });
  }, []);

  // Cloud save writer helper
  const performCloudSave = useCallback(
    async (silent = true) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified || isSavingRef.current) return;
      isSavingRef.current = true;
      if (!silent) setCloudState('saving');
      setCloudError(null);
      try {
        const snapshot = { ...stateRef.current, lastSavedAtMs: Date.now() };
        persistLocalSave(snapshot);
        const res = await saveCloudState(currentUser.uid, snapshot, cloudDocExistsRef.current);
        cloudDocExistsRef.current = res.exists;
        dirtyRef.current = false;
        setLastCloudSaveAtMs(res.savedAtMs);
        setCloudState('synced');
        if (!silent) {
          pushToast('Cloud Saved', 'Your progress has been synced.', 'teal');
        }
      } catch (err) {
        setCloudState('error');
        const msg = err instanceof Error ? err.message : 'Save failed.';
        if (msg.includes('Quota exceeded')) {
          setCloudError('Daily cloud save quota reached. Your progress is still saved locally.');
        } else {
          setCloudError('Automatic cloud save failed. Progress saved locally.');
        }
      } finally {
        isSavingRef.current = false;
      }
    },
    [pushToast]
  );

  const scheduleCloudSave = useCallback(
    (delayMs = 2000) => {
      dirtyRef.current = true;
      if (!auth.currentUser) return;
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = window.setTimeout(() => {
        performCloudSave(true);
      }, delayMs);
    },
    [performCloudSave]
  );

  // Offline check on initial local boot (for guests)
  useEffect(() => {
    if (initialOfflineCheckedRef.current) return;
    const saved = loadLocalSave();
    if (saved) {
      const report = computeOfflineReport(saved, Date.now());
      if (report) setOfflineReport(report);
    }
    initialOfflineCheckedRef.current = true;
  }, []);

  // Auth listener & initial cloud hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        cloudDocExistsRef.current = false;
        setCloudState('guest');
        setLastCloudSaveAtMs(null);
        return;
      }

      setCloudState('loading');
      setCloudError(null);
      try {
        const result = await loadCloudSave(nextUser.uid);
        cloudDocExistsRef.current = result.exists;
        if (result.state) {
          const local = stateRef.current;
          // Prefer whichever save has significantly more progress, or cloud if timestamps are newer
          const cloudIsBetter =
            result.state.lifetimeAether > local.lifetimeAether ||
            result.state.totalShards > local.totalShards ||
            result.state.totalEssence > local.totalEssence ||
            (result.state.lifetimeAether === local.lifetimeAether &&
              result.state.lastSavedAtMs >= local.lastSavedAtMs);

          if (cloudIsBetter) {
            setState(result.state);
            persistLocalSave(result.state);
            const report = computeOfflineReport(result.state, Date.now());
            if (report) setOfflineReport(report);
            pushToast('Cloud Save Loaded', 'Sync complete.', 'teal');
          } else if (nextUser.emailVerified) {
            // Local save is ahead — push to cloud!
            await saveCloudState(nextUser.uid, local, true);
            pushToast('Local Progress Uploaded', 'Synced to the cloud.', 'teal');
          }
          setLastCloudSaveAtMs(Date.now());
          setCloudState('synced');
        } else if (nextUser.emailVerified) {
          // First time signing in — create initial cloud save document
          const res = await saveCloudState(nextUser.uid, stateRef.current, false);
          cloudDocExistsRef.current = res.exists;
          setLastCloudSaveAtMs(res.savedAtMs);
          setCloudState('synced');
          pushToast('Cloud Save Enabled', 'Your progress now syncs automatically.', 'teal');
        } else {
          setCloudState('error');
          setCloudError('Please verify your email address to use cloud saves.');
        }
      } catch (err) {
        setCloudState('error');
        setCloudError('Could not load cloud save.');
        console.error(err);
      }
    });
    return unsubscribe;
  }, [pushToast]);

  // Periodic local save (5s) & dirty cloud save (18s)
  useEffect(() => {
    const localTimer = window.setInterval(() => {
      const snap = { ...stateRef.current, lastSavedAtMs: Date.now() };
      persistLocalSave(snap);
    }, 5000);

    const cloudTimer = window.setInterval(() => {
      if (auth.currentUser && dirtyRef.current) {
        performCloudSave(true);
      }
    }, 18000);

    const flushOnHide = () => {
      const snap = { ...stateRef.current, lastSavedAtMs: Date.now() };
      persistLocalSave(snap);
      if (auth.currentUser && dirtyRef.current && document.visibilityState === 'hidden') {
        performCloudSave(true);
      }
    };

    document.addEventListener('visibilitychange', flushOnHide);
    window.addEventListener('pagehide', flushOnHide);
    return () => {
      window.clearInterval(localTimer);
      window.clearInterval(cloudTimer);
      document.removeEventListener('visibilitychange', flushOnHide);
      window.removeEventListener('pagehide', flushOnHide);
    };
  }, [performCloudSave]);

  // Main fixed 100ms game tick loop (pure state updater)
  useEffect(() => {
    let lastTick = performance.now();
    const id = window.setInterval(() => {
      const nowPerf = performance.now();
      const dt = Math.min(2, Math.max(0.01, (nowPerf - lastTick) / 1000));
      lastTick = nowPerf;
      setNowMs(Date.now());

      // Decay temporary buffs & ability cooldowns
      if (overdriveRef.current > 0) {
        setOverdriveTimeLeft((v) => Math.max(0, v - dt));
      } else {
        setComboFill((v) => (v > 0 ? Math.max(0, v - dt * 4.2) : 0));
      }
      if (cometBuffRef.current > 0) {
        setCometBuffTimeLeft((v) => Math.max(0, v - dt));
      }
      if (welcomeRef.current > 0) {
        setWelcomeBoostTimeLeft((v) => Math.max(0, v - dt));
      }
      if (timeWarpRef.current > 0) {
        setTimeWarpLeft((v) => Math.max(0, v - dt));
      }
      setAbilityCooldowns((prev) => {
        if (prev.pulse <= 0 && prev.warp <= 0 && prev.surge <= 0) return prev;
        return {
          pulse: Math.max(0, prev.pulse - dt),
          warp: Math.max(0, prev.warp - dt),
          surge: Math.max(0, prev.surge - dt),
        };
      });

      setState((prev) => {
        const buff =
          (overdriveRef.current > 0 ? computeDerivedStats(prev, 1).overdriveMultiplier : 1) *
          (cometBuffRef.current > 0 ? 3 : 1) *
          (welcomeRef.current > 0 ? 2 : 1) *
          (timeWarpRef.current > 0 ? 3 : 1);
        const curDerived = computeDerivedStats(prev, buff);
        const earned = curDerived.aps * dt;

        if (earned > 0.01) {
          dirtyRef.current = true;
        }

        return {
          ...prev,
          aether: prev.aether + earned,
          runAether: prev.runAether + earned,
          lifetimeAether: prev.lifetimeAether + earned,
          totalPlayTimeSec: prev.totalPlayTimeSec + dt,
          lastSavedAtMs: Date.now(),
        };
      });
    }, 100);

    return () => window.clearInterval(id);
  }, []);

  // Auto-buy tick (every 650ms for buildings toggled on)
  useEffect(() => {
    const id = window.setInterval(() => {
      const prev = stateRef.current;
      const curDerived = computeDerivedStats(prev, 1);
      if (curDerived.autoBuyMaxTier <= 0) return;

      let aether = prev.aether;
      let changed = false;
      const buildings = { ...prev.buildings };

      for (const b of BUILDINGS) {
        if (b.tier > curDerived.autoBuyMaxTier) continue;
        if (!prev.autoBuyEnabled[b.id]) continue;
        const owned = buildings[b.id] || 0;
        const cost = calculateBulkCost(b, owned, 1, curDerived.costDiscountMult);
        if (aether >= cost) {
          aether -= cost;
          buildings[b.id] = owned + 1;
          changed = true;
        }
      }

      if (changed) {
        dirtyRef.current = true;
        setState((s) => ({
          ...s,
          aether,
          buildings,
        }));
      }
    }, 650);
    return () => window.clearInterval(id);
  }, []);

  // Golden Comet random spawns (uses live cometFreqRef)
  useEffect(() => {
    let active = true;
    let spawnTimer: number;
    let clearTimer: number;

    const scheduleNext = () => {
      if (!active) return;
      const baseMs = (38 + Math.random() * 36) * 1000;
      const adjusted = Math.max(15000, baseMs / Math.max(1, cometFreqRef.current));
      spawnTimer = window.setTimeout(() => {
        if (!active) return;
        const direction: 'right' | 'left' = Math.random() < 0.5 ? 'right' : 'left';
        setComet({
          id: Date.now(),
          direction,
          startOffsetPct: 14 + Math.random() * 44,
        });
        clearTimer = window.setTimeout(() => {
          if (active) setComet(null);
        }, 10800);
        scheduleNext();
      }, adjusted);
    };
    scheduleNext();
    return () => {
      active = false;
      window.clearTimeout(spawnTimer);
      window.clearTimeout(clearTimer);
    };
  }, []);

  // Handlers
  const handleCoreClick = (isCrit: boolean, gain: number) => {
    sound.playClick(comboFill / 100, isCrit);

    if (overdriveTimeLeft > 0) {
      if (isCrit && derived.solarisKeystone) {
        setOverdriveTimeLeft((t) => t + 0.6);
      }
    } else {
      const bonus = isCrit && derived.solarisKeystone ? 5 : 0;
      const nextFill = comboFill + derived.comboGainPerClick + bonus;
      if (nextFill >= 100) {
        // Automatically activate Accretion Surge when hitting 100%
        setComboFill(0);
        setOverdriveTimeLeft(derived.overdriveDurationSec);
        sound.playComet();
        pushToast(
          'Accretion Surge Active',
          `×${derived.overdriveMultiplier.toFixed(2)} for ${derived.overdriveDurationSec}s`,
          'gold'
        );
      } else {
        setComboFill(nextFill);
      }
    }

    dirtyRef.current = true;
    setState((prev) => ({
      ...prev,
      aether: prev.aether + gain,
      runAether: prev.runAether + gain,
      lifetimeAether: prev.lifetimeAether + gain,
      totalClicks: prev.totalClicks + 1,
    }));
  };

  const handleUseAbility = (id: ActiveAbilityId) => {
    if (abilityCooldowns[id] > 0) return;

    setAbilityCooldowns((prev) => ({
      ...prev,
      [id]: abilityMaxCooldowns[id],
    }));

    if (id === 'pulse') {
      const burst = Math.round(
        Math.max(20, derived.apsBase * 30 * derived.abilityPowerMult + derived.clickPower * 12)
      );
      coreRef.current?.triggerSupernova();
      sound.playComet();
      dirtyRef.current = true;
      setState((prev) => ({
        ...prev,
        aether: prev.aether + burst,
        runAether: prev.runAether + burst,
        lifetimeAether: prev.lifetimeAether + burst,
      }));
      pushToast('Gravity Pulse', `+${formatNumber(burst, state.settings.numberFormat)} Mass pulled in`, 'gold');
      scheduleCloudSave(1800);
    } else if (id === 'warp') {
      setTimeWarpLeft((t) => (t > 0 ? t + 10 : 15));
      coreRef.current?.triggerSupernova();
      sound.playSkillUnlock();
      pushToast('Time Warp Active', '×3 Mass & click speed for 15s', 'teal');
    } else if (id === 'surge') {
      setComboFill(0);
      setOverdriveTimeLeft(derived.overdriveDurationSec);
      coreRef.current?.triggerSupernova();
      sound.playPrestige();
      pushToast(
        'Hawking Surge',
        `Accretion Boost ×${derived.overdriveMultiplier.toFixed(2)} triggered!`,
        'gold'
      );
    }
  };

  const handleClickComet = () => {
    if (!comet) return;
    setComet(null);
    coreRef.current?.triggerSupernova();
    sound.playComet();

    const roll = Math.random();
    const apsRef = Math.max(10, derived.apsBase);

    if (roll < 0.55) {
      const burst = Math.round(apsRef * 45 * derived.cometRewardMult + derived.clickPower * 15);
      setState((prev) => ({
        ...prev,
        aether: prev.aether + burst,
        runAether: prev.runAether + burst,
        lifetimeAether: prev.lifetimeAether + burst,
        goldenStarsClicked: prev.goldenStarsClicked + 1,
      }));
      pushToast(
        'Comet Absorbed',
        `+${formatNumber(burst, state.settings.numberFormat)} Mass`,
        'gold'
      );
    } else if (roll < 0.85) {
      setCometBuffTimeLeft((t) => (t > 0 ? t + 12 : 20));
      setState((prev) => ({ ...prev, goldenStarsClicked: prev.goldenStarsClicked + 1 }));
      pushToast('Comet Surge', '×3 Mass & click power active!', 'teal');
    } else {
      const shardBonus = Math.max(1, Math.round(1 * derived.cometRewardMult));
      setState((prev) => ({
        ...prev,
        shards: prev.shards + shardBonus,
        totalShards: prev.totalShards + shardBonus,
        goldenStarsClicked: prev.goldenStarsClicked + 1,
      }));
      pushToast(
        'Rare Comet Core',
        `+${shardBonus} Singularity Core${shardBonus > 1 ? 's' : ''} recovered!`,
        'gold'
      );
    }
    scheduleCloudSave(1800);
  };

  const handleBuyBuilding = (buildingId: string, quantity: number, cost: number) => {
    const def = BUILDINGS.find((b) => b.id === buildingId);
    if (!def || quantity <= 0) return;
    setState((prev) => {
      if (prev.aether < cost) return prev;
      sound.playBuy();
      return {
        ...prev,
        aether: prev.aether - cost,
        buildings: {
          ...prev.buildings,
          [buildingId]: (prev.buildings[buildingId] || 0) + quantity,
        },
      };
    });
    scheduleCloudSave(2500);
  };

  const handleToggleAutoBuy = (buildingId: string) => {
    setState((prev) => ({
      ...prev,
      autoBuyEnabled: {
        ...prev.autoBuyEnabled,
        [buildingId]: !prev.autoBuyEnabled[buildingId],
      },
    }));
    scheduleCloudSave(2000);
  };

  const handleBuyUpgrade = (upgradeId: string) => {
    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return;
    setState((prev) => {
      if (prev.upgrades.includes(upgradeId) || !def.isUnlocked(prev) || prev.aether < def.cost) {
        return prev;
      }
      sound.playBuy();
      return {
        ...prev,
        aether: prev.aether - def.cost,
        upgrades: [...prev.upgrades, upgradeId],
      };
    });
    scheduleCloudSave(1800);
  };

  const handleBuyAllUpgrades = () => {
    setState((prev) => {
      let aether = prev.aether;
      const owned = new Set(prev.upgrades);
      const added: string[] = [];
      const sorted = UPGRADES.filter((u) => !owned.has(u.id) && u.isUnlocked(prev)).sort(
        (a, b) => a.cost - b.cost
      );
      for (const u of sorted) {
        if (aether >= u.cost) {
          aether -= u.cost;
          added.push(u.id);
        }
      }
      if (added.length === 0) return prev;
      sound.playBuy();
      pushToast(`Bought ${added.length} upgrade${added.length > 1 ? 's' : ''}`, undefined, 'gold');
      return { ...prev, aether, upgrades: [...prev.upgrades, ...added] };
    });
    scheduleCloudSave(1800);
  };

  const handleUnlockSkill = (skillId: string) => {
    const def = SKILLS.find((s) => s.id === skillId);
    if (!def) return;
    setState((prev) => {
      const rank = getSkillRank(prev, skillId);
      if (rank >= def.maxRank || !isSkillUnlocked(prev, def)) return prev;
      const cost = getSkillCost(def, rank);
      if (prev.shards < cost) return prev;
      sound.playSkillUnlock();
      pushToast(`${def.name} upgraded`, `Rank ${rank + 1} / ${def.maxRank}`, 'gold');
      return {
        ...prev,
        shards: prev.shards - cost,
        skills: {
          ...prev.skills,
          [skillId]: rank + 1,
        },
      };
    });
    scheduleCloudSave(1200);
  };

  const handlePrestige = () => {
    const curDerived = computeDerivedStats(stateRef.current, 1);
    if (curDerived.pendingShards <= 0) return;
    const next = applyPrestige(stateRef.current);
    setState(next);
    persistLocalSave(next);
    setComboFill(0);
    setOverdriveTimeLeft(0);
    sound.playPrestige();
    pushToast(
      'Collapse Complete',
      `+${formatNumber(curDerived.pendingShards, next.settings.numberFormat)} Singularity Cores gained`,
      'gold'
    );
    scheduleCloudSave(600);
  };

  const handleAscend = () => {
    const curDerived = computeDerivedStats(stateRef.current, 1);
    if (curDerived.pendingEssence <= 0) return;
    const next = applyAscension(stateRef.current);
    setState(next);
    persistLocalSave(next);
    setComboFill(0);
    setOverdriveTimeLeft(0);
    sound.playPrestige();
    pushToast(
      'Quasar Birth Complete',
      `+${formatNumber(curDerived.pendingEssence, next.settings.numberFormat)} Quasar Essence gained`,
      'teal'
    );
    scheduleCloudSave(600);
  };

  const handleStartExpedition = (exp: ExpeditionDef) => {
    if (state.expedition) return;
    const dur = Math.max(60, Math.round(exp.durationSec * derived.expeditionSpeedMult));
    setState((prev) => ({
      ...prev,
      expedition: {
        id: exp.id,
        startedAtMs: Date.now(),
        durationSec: dur,
      },
    }));
    sound.playBuy();
    pushToast('Expedition Launched', exp.name, 'teal');
    scheduleCloudSave(1200);
  };

  const handleClaimExpedition = () => {
    const res = resolveExpeditionReward(stateRef.current);
    if (!res.report) return;
    setState(res.updated);
    persistLocalSave(res.updated);
    setExpeditionReport(res.report);
    sound.playSkillUnlock();
    scheduleCloudSave(1000);
  };

  const handleClaimOffline = () => {
    if (!offlineReport) return;
    const total = offlineReport.aetherEarned + offlineReport.cometAetherBonus;
    setState((prev) => ({
      ...prev,
      aether: prev.aether + total,
      runAether: derived.offlineCountsForPrestige ? prev.runAether + total : prev.runAether,
      lifetimeAether: prev.lifetimeAether + total,
      offlineTotalAether: prev.offlineTotalAether + total,
      goldenStarsClicked: prev.goldenStarsClicked + offlineReport.cometsFound,
      lastSavedAtMs: Date.now(),
    }));
    if (offlineReport.welcomeBoostSec > 0) {
      setWelcomeBoostTimeLeft(offlineReport.welcomeBoostSec);
    }
    setOfflineReport(null);
    sound.playAchievement();
    scheduleCloudSave(1000);
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
    scheduleCloudSave(1500);
  };

  const handleSignIn = async () => {
    setCloudError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setCloudError('Sign-in was canceled or failed.');
      console.error(err);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    pushToast('Signed Out', 'Progress continues to save locally.', 'teal');
  };

  const handleHardReset = async () => {
    const fresh = createInitialState();
    clearLocalSave();
    setState(fresh);
    setComboFill(0);
    setOverdriveTimeLeft(0);
    setCometBuffTimeLeft(0);
    setWelcomeBoostTimeLeft(0);
    setTimeWarpLeft(0);
    setAbilityCooldowns({ pulse: 0, warp: 0, surge: 0 });
    if (auth.currentUser && auth.currentUser.emailVerified) {
      try {
        await deleteCloudSave(auth.currentUser.uid);
        cloudDocExistsRef.current = false;
        setLastCloudSaveAtMs(null);
      } catch (err) {
        console.error(err);
      }
    }
    pushToast('Progress Reset', 'A new cycle begins.', 'warn');
  };

  const cloudButtonIcon = () => {
    if (cloudState === 'saving' || cloudState === 'loading') {
      return <Loader2 className="w-3.5 h-3.5 animate-spin" />;
    }
    if (cloudState === 'synced') {
      return <CloudCheck className="w-3.5 h-3.5 text-[#56b4d3]" />;
    }
    if (cloudState === 'error' || cloudState === 'offline') {
      return <CloudOff className="w-3.5 h-3.5 text-[#d9845b]" />;
    }
    return <Cloud className="w-3.5 h-3.5" />;
  };

  const cloudButtonLabel =
    cloudState === 'saving'
      ? 'Saving'
      : cloudState === 'synced'
        ? 'Cloud Synced'
        : cloudState === 'loading'
          ? 'Loading'
          : user
            ? 'Cloud'
            : 'Sign In';

  return (
    <ErrorBoundary>
      <div className="min-h-screen relative flex flex-col bg-[#05070e] text-[#f4efe6] overflow-x-hidden">
        {/* Clean Deep Space Starfield Backdrop */}
        <div className="fixed inset-0 z-0 pointer-events-none">
          <img
            src={assetUrl('src/assets/images/star_map_bg_1798382582221.jpg')}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 space-starfield" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#05070e]/75 via-[#05070e]/55 to-[#05070e]/88" />
        </div>

        {/* Realistic Diagonal Comet Event */}
        {comet && (
          <CometEvent
            id={comet.id}
            direction={comet.direction}
            startOffsetPct={comet.startOffsetPct}
            onCatch={handleClickComet}
          />
        )}

        {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
        <header className="sticky top-0 z-30 bg-[#05070e]/88 backdrop-blur-md border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-5">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('werk')}
              className="font-display text-lg sm:text-xl font-semibold tracking-wide text-[#f2be6b] whitespace-nowrap shrink-0"
            >
              Black Hole Incremental
            </button>

            {/* Zone 2: Clean Typography Nav Links (Desktop) */}
            <nav className="hidden lg:flex items-center gap-5 text-sm font-medium" aria-label="Main navigation">
              {NAV_TABS.map((t) => {
                const isActive = activeTab === t.id;
                let suffix = '';
                if (t.id === 'verbesserungen' && affordableUpgradesCount > 0) {
                  suffix = ` · ${affordableUpgradesCount}`;
                } else if (t.id === 'prestige' && derived.pendingShards > 0) {
                  suffix = ` · +${formatNumber(derived.pendingShards, state.settings.numberFormat)}`;
                } else if (t.id === 'expedition' && expeditionReady) {
                  suffix = ' · Ready';
                }

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-[#d4a24c] text-[#f4efe6]'
                        : 'border-transparent text-[#9aa4b5] hover:text-[#f4efe6]'
                    }`}
                  >
                    {t.label}
                    {suffix && (
                      <span className="font-mono-num text-xs text-[#e8be6c]">{suffix}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Single Cloud Account Action */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#131c2b] border border-white/15 hover:border-[#d4a24c]/55 text-xs font-medium text-[#f4efe6] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {cloudButtonIcon()}
              <span>{cloudButtonLabel}</span>
            </button>
          </div>

          {/* Compact Mobile Tab Row (fits cleanly within 15% mobile cap) */}
          <nav
            className="lg:hidden flex items-center gap-1 overflow-x-auto px-3 py-1.5 border-t border-white/8"
            aria-label="Mobile navigation"
          >
            {NAV_TABS.map((t) => {
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#d4a24c] text-[#0b0f17]'
                      : 'text-[#9aa4b5] hover:text-[#f4efe6]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Subtle Secondary Prestige Resource Line (unboxed text) */}
        {(state.shards > 0 || state.totalShards > 0 || state.essence > 0) && (
          <div className="relative z-10 border-b border-white/6 bg-[#05070e]/45">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs font-mono-num text-[#98a4b8]">
              <span>
                Singularity Cores:{' '}
                <strong className="text-[#f2be6b] font-semibold">
                  {formatNumber(state.shards, state.settings.numberFormat)}
                </strong>
              </span>
              {state.essence > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#4b566b]">·</span>
                  <span>
                    Quasar Essence:{' '}
                    <strong className="text-[#59c0e6] font-semibold">
                      {formatNumber(state.essence, state.settings.numberFormat)}
                    </strong>
                  </span>
                </>
              )}
              {derived.pendingShards > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#4b566b]">·</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('prestige')}
                    className="text-[#f2be6b] hover:underline"
                  >
                    Collapse ready (+{formatNumber(derived.pendingShards, state.settings.numberFormat)})
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Main Active View */}
        <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8">
          {activeTab === 'werk' && (
            <div className="grid grid-cols-1 lg:grid-cols-[448px_1fr] gap-8 items-start">
              <div className="lg:sticky lg:top-24 rounded-2xl bg-[#0b101b]/75 border border-white/8 p-5 sm:p-6">
                <AetherCore
                  ref={coreRef}
                  aether={state.aether}
                  runAether={state.runAether}
                  lifetimeAether={state.lifetimeAether}
                  derived={derived}
                  numberFormat={state.settings.numberFormat}
                  comboFill={comboFill}
                  overdriveTimeLeft={overdriveTimeLeft}
                  cometBuffTimeLeft={cometBuffTimeLeft}
                  welcomeBoostTimeLeft={welcomeBoostTimeLeft}
                  timeWarpLeft={timeWarpLeft}
                  abilityCooldowns={abilityCooldowns}
                  abilityMaxCooldowns={abilityMaxCooldowns}
                  particlesEnabled={state.settings.particlesEnabled}
                  prestigeCount={state.prestigeCount}
                  onCoreClick={handleCoreClick}
                  onUseAbility={handleUseAbility}
                  onOpenPrestige={() => setActiveTab('prestige')}
                />
              </div>

              <div className="rounded-2xl bg-[#101724]/75 border border-white/8 p-5 sm:p-6">
                <GeneratorsPanel
                  state={state}
                  derived={derived}
                  buyMode={buyMode}
                  onBuyModeChange={setBuyMode}
                  onBuyBuilding={handleBuyBuilding}
                  onToggleAutoBuy={handleToggleAutoBuy}
                  numberFormat={state.settings.numberFormat}
                />
              </div>
            </div>
          )}

          {activeTab === 'verbesserungen' && (
            <UpgradesPanel
              state={state}
              numberFormat={state.settings.numberFormat}
              onBuyUpgrade={handleBuyUpgrade}
              onBuyAllAffordable={handleBuyAllUpgrades}
            />
          )}

          {activeTab === 'skilltree' && (
            <SkillTreeView
              state={state}
              numberFormat={state.settings.numberFormat}
              onUnlockSkill={handleUnlockSkill}
            />
          )}

          {activeTab === 'prestige' && (
            <PrestigePanel
              state={state}
              derived={derived}
              numberFormat={state.settings.numberFormat}
              onPrestige={handlePrestige}
              onAscend={handleAscend}
              onOpenSkillTree={() => setActiveTab('skilltree')}
            />
          )}

          {activeTab === 'expedition' && (
            <ExpeditionsPanel
              state={state}
              derived={derived}
              nowMs={nowMs}
              numberFormat={state.settings.numberFormat}
              onStartExpedition={handleStartExpedition}
              onClaimExpedition={handleClaimExpedition}
            />
          )}

          {activeTab === 'erfolge' && (
            <AchievementsPanel
              state={state}
              derived={derived}
              numberFormat={state.settings.numberFormat}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="relative z-10 border-t border-white/6 py-4 px-6 text-center text-xs text-[#6f7a8e]">
          Black Hole Incremental · Progress saves {user ? 'automatically to the cloud & locally' : 'locally in your browser'}
        </footer>

        <OfflineIndicator />

        {/* Toasts */}
        {toasts.length > 0 && (
          <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-xs pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`rounded-lg px-4 py-3 border shadow-xl bg-[#121a28]/95 backdrop-blur-sm ${
                  t.tone === 'teal'
                    ? 'border-[#56b4d3]/45'
                    : t.tone === 'warn'
                      ? 'border-[#d9845b]/45'
                      : 'border-[#d4a24c]/45'
                }`}
              >
                <div className="text-sm font-semibold text-[#f4efe6]">{t.title}</div>
                {t.subtitle && <div className="text-xs text-[#9aa4b5] mt-0.5">{t.subtitle}</div>}
              </div>
            ))}
          </div>
        )}

        {/* Modals */}
        {offlineReport && (
          <OfflineModal
            report={offlineReport}
            numberFormat={state.settings.numberFormat}
            onClaim={handleClaimOffline}
          />
        )}

        {expeditionReport && (
          <ExpeditionRewardModal
            report={expeditionReport}
            numberFormat={state.settings.numberFormat}
            onClose={() => setExpeditionReport(null)}
          />
        )}

        {settingsOpen && (
          <AccountSettingsModal
            user={user}
            cloudState={cloudState}
            lastCloudSaveAtMs={lastCloudSaveAtMs}
            cloudError={cloudError}
            settings={state.settings}
            onClose={() => setSettingsOpen(false)}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSaveNow={() => performCloudSave(false)}
            onUpdateSettings={handleUpdateSettings}
            onHardReset={handleHardReset}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
