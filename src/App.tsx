import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Save, UserCircle2 } from 'lucide-react';
import { AchievementsPanel } from './components/AchievementsPanel';
import { ActiveAbilityId, AetherCore, AetherCoreHandle } from './components/AetherCore';
import { AdminPanel } from './components/AdminPanel';
import { CometEvent } from './components/CometEvent';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpeditionsPanel } from './components/ExpeditionsPanel';
import { BuyMode, GeneratorsPanel } from './components/GeneratorsPanel';
import { AccountSettingsModal, ExpeditionRewardModal, OfflineModal } from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlinePanel } from './components/OnlinePanel';
import { PrestigePanel } from './components/PrestigePanel';
import { PreviewLauncher } from './components/PreviewLauncher';
import { RebirthCutscene } from './components/RebirthCutscene';
import { SkillTreeView } from './components/SkillTreeView';
import { UpgradesPanel } from './components/UpgradesPanel';
import { assetUrl } from './lib/assetUrl';
import { ACHIEVEMENTS, BUILDINGS, CHALLENGES, RELICS, SKILLS, UPGRADES } from './game/content';
import {
  applyAscension,
  applyPrestige,
  calculateBulkCost,
  checkNewAchievements,
  computeDerivedStats,
  computeOfflineReport,
  createInitialState,
  getCompletableChallenge,
  getSkillCost,
  getSkillRank,
  isSkillUnlocked,
  resolveExpeditionReward,
  startChallengeRun,
} from './game/engine';
import { formatNumber } from './lib/format';
import {
  clearLocalSave,
  getActiveLocalUser,
  importSaveCode,
  loadLocalSave,
  LocalUser,
  loginLocalAccount,
  logoutLocalAccount,
  persistLocalSave,
  registerLocalAccount,
} from './lib/localAccounts';
import { sound } from './lib/sound';
import {
  CutsceneData,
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
  { id: 'online', label: 'Profiles' },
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
  const [user, setUser] = useState<LocalUser | null>(() => getActiveLocalUser());
  const userRef = useRef<LocalUser | null>(user);
  userRef.current = user;

  const [state, setState] = useState<GameState>(
    () => loadLocalSave(getActiveLocalUser()?.id ?? null) || createInitialState()
  );
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  const [activeTab, setActiveTab] = useState<GameTab>('werk');
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Active temporary mechanics (not persisted)
  const [comboFill, setComboFill] = useState(0);
  const [rhythmHeat, setRhythmHeat] = useState(0);
  const [overdriveTimeLeft, setOverdriveTimeLeft] = useState(0);
  const [hawkingSurgeLeft, setHawkingSurgeLeft] = useState(0);
  const [eclipseLeft, setEclipseLeft] = useState(0);
  const [cometBuffTimeLeft, setCometBuffTimeLeft] = useState(0);
  const [welcomeBoostTimeLeft, setWelcomeBoostTimeLeft] = useState(0);
  const [timeWarpLeft, setTimeWarpLeft] = useState(0);
  const [abilityCooldowns, setAbilityCooldowns] = useState<Record<ActiveAbilityId, number>>({
    pulse: 0,
    warp: 0,
    surge: 0,
    nova: 0,
    eclipse: 0,
    rift: 0,
  });
  const [comet, setComet] = useState<GoldenComet | null>(null);
  const [cutscene, setCutscene] = useState<CutsceneData | null>(null);
  const coreRef = useRef<AetherCoreHandle | null>(null);

  // Modals & notifications
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [expeditionReport, setExpeditionReport] = useState<ExpeditionRewardReport | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const titleTapRef = useRef<{ count: number; lastMs: number }>({ count: 0, lastMs: 0 });
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Local account save status
  const [lastLocalSaveAtMs, setLastLocalSaveAtMs] = useState<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const dirtyRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const initialOfflineCheckedRef = useRef(false);

  // Ref mirrors for tick loop
  const overdriveRef = useRef(overdriveTimeLeft);
  overdriveRef.current = overdriveTimeLeft;
  const hawkingSurgeRef = useRef(hawkingSurgeLeft);
  hawkingSurgeRef.current = hawkingSurgeLeft;
  const eclipseRef = useRef(eclipseLeft);
  eclipseRef.current = eclipseLeft;
  const cometBuffRef = useRef(cometBuffTimeLeft);
  cometBuffRef.current = cometBuffTimeLeft;
  const welcomeRef = useRef(welcomeBoostTimeLeft);
  welcomeRef.current = welcomeBoostTimeLeft;
  const timeWarpRef = useRef(timeWarpLeft);
  timeWarpRef.current = timeWarpLeft;
  const rhythmHeatRef = useRef(rhythmHeat);
  rhythmHeatRef.current = rhythmHeat;
  const cometFreqRef = useRef(1);
  const cutsceneRef = useRef<CutsceneData | null>(null);
  cutsceneRef.current = cutscene;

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

  // Compute active buff & Gravity Rhythm multipliers
  const baseDerivedForBuff = useMemo(() => computeDerivedStats(state, 1, 1), [state]);
  const rhythmMultiplier = useMemo(() => {
    return 1 + rhythmHeat * (baseDerivedForBuff.rhythmMaxMultiplier - 1);
  }, [baseDerivedForBuff.rhythmMaxMultiplier, rhythmHeat]);

  const activeBuffMult = useMemo(() => {
    if (baseDerivedForBuff.challengeDisablesPassiveBuffs) return 1;
    let m = 1;
    if (overdriveTimeLeft > 0) m *= baseDerivedForBuff.overdriveMultiplier;
    if (hawkingSurgeLeft > 0) m *= baseDerivedForBuff.hawkingSurgeMultiplier;
    if (eclipseLeft > 0) m *= baseDerivedForBuff.eclipseMultiplier;
    if (cometBuffTimeLeft > 0) m *= 3;
    if (welcomeBoostTimeLeft > 0) m *= 2;
    if (timeWarpLeft > 0) m *= 3;
    return m;
  }, [
    baseDerivedForBuff.challengeDisablesPassiveBuffs,
    baseDerivedForBuff.eclipseMultiplier,
    baseDerivedForBuff.hawkingSurgeMultiplier,
    baseDerivedForBuff.overdriveMultiplier,
    cometBuffTimeLeft,
    eclipseLeft,
    hawkingSurgeLeft,
    overdriveTimeLeft,
    timeWarpLeft,
    welcomeBoostTimeLeft,
  ]);

  const derived = useMemo(
    () => computeDerivedStats(state, activeBuffMult, eclipseLeft > 0 ? baseDerivedForBuff.rhythmMaxMultiplier : rhythmMultiplier),
    [state, activeBuffMult, eclipseLeft, baseDerivedForBuff.rhythmMaxMultiplier, rhythmMultiplier]
  );
  cometFreqRef.current = derived.cometFreqMult;

  const abilityMaxCooldowns = useMemo<Record<ActiveAbilityId, number>>(
    () => ({
      pulse: Math.max(10, Math.round(40 * derived.abilityCooldownMult)),
      warp: Math.max(20, Math.round(85 * derived.abilityCooldownMult)),
      surge: Math.max(30, Math.round(120 * derived.abilityCooldownMult)),
      nova: Math.max(35, Math.round(120 * derived.abilityCooldownMult)),
      eclipse: Math.max(50, Math.round(180 * derived.abilityCooldownMult)),
      rift: Math.max(60, Math.round(240 * derived.abilityCooldownMult)),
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

  // Local save writer helper
  const performLocalSave = useCallback(
    (silent = true) => {
      const now = Date.now();
      const snapshot = { ...stateRef.current, lastSavedAtMs: now };
      persistLocalSave(snapshot, userRef.current?.id ?? null);
      dirtyRef.current = false;
      setLastLocalSaveAtMs(now);
      if (!silent) {
        pushToast('Progress Saved', 'Saved locally in your browser.', 'teal');
      }
    },
    [pushToast]
  );

  const scheduleLocalSave = useCallback(
    (delayMs = 1500) => {
      dirtyRef.current = true;
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = window.setTimeout(() => {
        performLocalSave(true);
      }, delayMs);
    },
    [performLocalSave]
  );

  // Offline check on initial boot
  useEffect(() => {
    if (initialOfflineCheckedRef.current) return;
    const saved = loadLocalSave(userRef.current?.id ?? null);
    if (saved) {
      const report = computeOfflineReport(saved, Date.now());
      if (report) setOfflineReport(report);
    }
    initialOfflineCheckedRef.current = true;
  }, []);

  // Periodic local save (5s) and flush on hide/close
  useEffect(() => {
    const localTimer = window.setInterval(() => {
      const now = Date.now();
      const snap = { ...stateRef.current, lastSavedAtMs: now };
      persistLocalSave(snap, userRef.current?.id ?? null);
      dirtyRef.current = false;
      setLastLocalSaveAtMs(now);
    }, 5000);

    const flushOnHide = () => {
      const snap = { ...stateRef.current, lastSavedAtMs: Date.now() };
      persistLocalSave(snap, userRef.current?.id ?? null);
    };

    document.addEventListener('visibilitychange', flushOnHide);
    window.addEventListener('pagehide', flushOnHide);
    return () => {
      window.clearInterval(localTimer);
      document.removeEventListener('visibilitychange', flushOnHide);
      window.removeEventListener('pagehide', flushOnHide);
    };
  }, []);

  // Main fixed 100ms game tick loop (pure state updater)
  useEffect(() => {
    let lastTick = performance.now();
    const id = window.setInterval(() => {
      const nowPerf = performance.now();
      const dt = Math.min(2, Math.max(0.01, (nowPerf - lastTick) / 1000));
      lastTick = nowPerf;
      setNowMs(Date.now());

      // Decay temporary buffs, Gravity Rhythm & ability cooldowns
      if (eclipseRef.current > 0) {
        setEclipseLeft((v) => Math.max(0, v - dt));
        setRhythmHeat(1);
      } else if (rhythmHeatRef.current > 0) {
        const curDecay = computeDerivedStats(stateRef.current, 1, 1).rhythmDecayRate;
        setRhythmHeat((v) => (v > 0 ? Math.max(0, v - dt * curDecay) : 0));
      }
      if (hawkingSurgeRef.current > 0) {
        setHawkingSurgeLeft((v) => Math.max(0, v - dt));
      }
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
        if (
          prev.pulse <= 0 &&
          prev.warp <= 0 &&
          prev.surge <= 0 &&
          prev.nova <= 0 &&
          prev.eclipse <= 0 &&
          prev.rift <= 0
        ) {
          return prev;
        }
        return {
          pulse: Math.max(0, prev.pulse - dt),
          warp: Math.max(0, prev.warp - dt),
          surge: Math.max(0, prev.surge - dt),
          nova: Math.max(0, prev.nova - dt),
          eclipse: Math.max(0, prev.eclipse - dt),
          rift: Math.max(0, prev.rift - dt),
        };
      });

      setState((prev) => {
        const baseD = computeDerivedStats(prev, 1, 1);
        const buff = baseD.challengeDisablesPassiveBuffs
          ? 1
          : (overdriveRef.current > 0 ? baseD.overdriveMultiplier : 1) *
            (hawkingSurgeRef.current > 0 ? baseD.hawkingSurgeMultiplier : 1) *
            (eclipseRef.current > 0 ? baseD.eclipseMultiplier : 1) *
            (cometBuffRef.current > 0 ? 3 : 1) *
            (welcomeRef.current > 0 ? 2 : 1) *
            (timeWarpRef.current > 0 ? 3 : 1);
        const curDerived = computeDerivedStats(prev, buff, 1);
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
        if (
          curDerived.challengeMaxUnitsPerBuilding !== null &&
          owned >= curDerived.challengeMaxUnitsPerBuilding
        ) {
          continue;
        }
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
  const handleCoreClick = useCallback(
    (isCrit: boolean, gain: number) => {
      sound.playClick(Math.max(comboFill / 100, rhythmHeatRef.current), isCrit);

      // Build Gravity Rhythm heat on every active tap
      setRhythmHeat((h) => Math.min(1, h + (isCrit ? 0.14 : 0.085)));

      // Cooldown Siphon: critical clicks shave time off active ability cooldowns
      if (isCrit && derived.clickCritCooldownShaveSec > 0) {
        const shave = derived.clickCritCooldownShaveSec;
        setAbilityCooldowns((prev) => ({
          pulse: Math.max(0, prev.pulse - shave),
          warp: Math.max(0, prev.warp - shave),
          surge: Math.max(0, prev.surge - shave),
          nova: Math.max(0, prev.nova - shave),
          eclipse: Math.max(0, prev.eclipse - shave),
          rift: Math.max(0, prev.rift - shave),
        }));
      }

      if (!derived.challengeDisablesPassiveBuffs) {
        if (overdriveTimeLeft > 0) {
          if (isCrit && derived.solarisKeystone) {
            setOverdriveTimeLeft((t) => t + 0.6);
          }
        } else {
          const bonus = isCrit && derived.solarisKeystone ? 5 : 0;
          const nextFill = comboFill + derived.comboGainPerClick + bonus;
          if (nextFill >= 100) {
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
      }

      dirtyRef.current = true;
      setState((prev) => ({
        ...prev,
        aether: prev.aether + gain,
        runAether: prev.runAether + gain,
        lifetimeAether: prev.lifetimeAether + gain,
        totalClicks: prev.totalClicks + 1,
        totalCrits: prev.totalCrits + (isCrit ? 1 : 0),
        highestClickGain: Math.max(prev.highestClickGain, gain),
      }));
    },
    [comboFill, derived, overdriveTimeLeft, pushToast]
  );

  // Secret Ctrl+Shift+A (or Cmd+Shift+A) shortcut for Owner Admin Panel
  useEffect(() => {
    const onAdminKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onAdminKey);
    return () => window.removeEventListener('keydown', onAdminKey);
  }, []);

  // Spacebar hotkey to click the black hole cleanly when on the Core tab
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      if (
        activeTab !== 'werk' ||
        cutsceneRef.current ||
        settingsOpen ||
        adminOpen ||
        offlineReport ||
        expeditionReport
      ) {
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      const isCrit = hawkingSurgeRef.current > 0 ? true : Math.random() < derived.critChance;
      const gain = derived.clickPower * (isCrit ? derived.critMultiplier : 1);
      coreRef.current?.triggerClickVisual(isCrit, gain);
      handleCoreClick(isCrit, gain);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, adminOpen, derived, expeditionReport, handleCoreClick, offlineReport, settingsOpen]);

  const handleUseAbility = (id: ActiveAbilityId) => {
    if (abilityCooldowns[id] > 0) return;

    setAbilityCooldowns((prev) => ({
      ...prev,
      [id]: abilityMaxCooldowns[id],
    }));

    // Sovereign keystone grants a free 15s Pulse echo on every non-Pulse ability cast
    const addEchoMass =
      id !== 'pulse' && derived.hasSovereignKeystone ? Math.round(derived.apsBase * 15) : 0;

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
      scheduleLocalSave(1800);
    } else if (id === 'warp') {
      const dur = Math.round(15 * derived.buffDurationMult);
      setTimeWarpLeft((t) => (t > 0 ? t + Math.round(10 * derived.buffDurationMult) : dur));
      if (addEchoMass > 0) {
        setState((prev) => ({
          ...prev,
          aether: prev.aether + addEchoMass,
          runAether: prev.runAether + addEchoMass,
          lifetimeAether: prev.lifetimeAether + addEchoMass,
        }));
      }
      coreRef.current?.triggerSupernova();
      sound.playSkillUnlock();
      pushToast('Time Warp Active', `×3 Mass & click speed for ${dur}s`, 'teal');
    } else if (id === 'surge') {
      const dur = derived.hawkingSurgeDurationSec;
      setHawkingSurgeLeft((t) => (t > 0 ? t + Math.round(dur * 0.6) : dur));
      if (addEchoMass > 0) {
        setState((prev) => ({
          ...prev,
          aether: prev.aether + addEchoMass,
          runAether: prev.runAether + addEchoMass,
          lifetimeAether: prev.lifetimeAether + addEchoMass,
        }));
      }
      coreRef.current?.triggerSupernova();
      sound.playPrestige();
      pushToast(
        'Hawking Surge Active',
        `×${derived.hawkingSurgeMultiplier} stackable Mass & 100% Crit for ${dur}s!`,
        'gold'
      );
    } else if (id === 'nova') {
      const burst = Math.round(
        Math.max(500, derived.apsBase * derived.novaSecondsReward + derived.clickPower * 40) +
          addEchoMass
      );
      coreRef.current?.triggerSupernova();
      sound.playChallengeComplete();
      dirtyRef.current = true;
      setState((prev) => ({
        ...prev,
        aether: prev.aether + burst,
        runAether: prev.runAether + burst,
        lifetimeAether: prev.lifetimeAether + burst,
      }));
      pushToast(
        'Supernova Beam',
        `+${formatNumber(burst, state.settings.numberFormat)} Mass detonated!`,
        'gold'
      );
      scheduleLocalSave(1500);
    } else if (id === 'eclipse') {
      const dur = derived.eclipseDurationSec;
      setEclipseLeft((t) => (t > 0 ? t + Math.round(dur * 0.5) : dur));
      setRhythmHeat(1);
      if (addEchoMass > 0) {
        setState((prev) => ({
          ...prev,
          aether: prev.aether + addEchoMass,
          runAether: prev.runAether + addEchoMass,
          lifetimeAether: prev.lifetimeAether + addEchoMass,
        }));
      }
      coreRef.current?.triggerSupernova();
      sound.playCutsceneAscension();
      pushToast(
        'Event Eclipse Active',
        `×${derived.eclipseMultiplier} Mass & Max Gravity Rhythm for ${dur}s!`,
        'teal'
      );
    } else if (id === 'rift') {
      const burst = Math.round(
        Math.max(5000, derived.apsBase * derived.riftSecondsReward) + addEchoMass
      );
      setState((prev) => ({
        ...prev,
        aether: prev.aether + burst,
        runAether: prev.runAether + burst,
        lifetimeAether: prev.lifetimeAether + burst,
      }));
      // Halve all other active ability cooldowns
      setAbilityCooldowns((prev) => ({
        ...prev,
        pulse: prev.pulse * 0.5,
        warp: prev.warp * 0.5,
        surge: prev.surge * 0.5,
        nova: prev.nova * 0.5,
        eclipse: prev.eclipse * 0.5,
      }));
      // Spawn a guaranteed drifting comet
      setComet({
        id: Date.now(),
        direction: Math.random() < 0.5 ? 'right' : 'left',
        startOffsetPct: 18 + Math.random() * 40,
      });
      coreRef.current?.triggerSupernova();
      sound.playCutsceneAscension();
      pushToast(
        'Quasar Rift Opened',
        `+${formatNumber(burst, state.settings.numberFormat)} Mass, Comet spawned & CDs halved!`,
        'teal'
      );
      scheduleLocalSave(1500);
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
      const dur = Math.round(20 * derived.buffDurationMult);
      setCometBuffTimeLeft((t) => (t > 0 ? t + Math.round(12 * derived.buffDurationMult) : dur));
      setState((prev) => ({ ...prev, goldenStarsClicked: prev.goldenStarsClicked + 1 }));
      pushToast('Comet Surge', `×3 Mass & click power for ${dur}s!`, 'teal');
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
    scheduleLocalSave(1800);
  };

  const handleBuyBuilding = (buildingId: string, quantity: number, cost: number) => {
    const def = BUILDINGS.find((b) => b.id === buildingId);
    if (!def || quantity <= 0) return;
    setState((prev) => {
      if (prev.aether < cost) return prev;
      const owned = prev.buildings[buildingId] || 0;
      const cap = computeDerivedStats(prev, 1).challengeMaxUnitsPerBuilding;
      if (cap !== null && owned + quantity > cap) return prev;
      sound.playBuy();
      return {
        ...prev,
        aether: prev.aether - cost,
        buildings: {
          ...prev.buildings,
          [buildingId]: owned + quantity,
        },
      };
    });
    scheduleLocalSave(2500);
  };

  const handleToggleAutoBuy = (buildingId: string) => {
    setState((prev) => ({
      ...prev,
      autoBuyEnabled: {
        ...prev.autoBuyEnabled,
        [buildingId]: !prev.autoBuyEnabled[buildingId],
      },
    }));
    scheduleLocalSave(2000);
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
    scheduleLocalSave(1800);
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
    scheduleLocalSave(1800);
  };

  const handleUnlockSkill = (skillId: string) => {
    const def = SKILLS.find((s) => s.id === skillId);
    if (!def) return;
    setState((prev) => {
      const rank = getSkillRank(prev, skillId);
      if (rank >= def.maxRank || !isSkillUnlocked(prev, def)) return prev;
      const cost = getSkillCost(def, rank);
      const isEssence = def.currency === 'essence';
      if (isEssence ? prev.essence < cost : prev.shards < cost) return prev;
      sound.playSkillUnlock();
      pushToast(`${def.name} upgraded`, `Rank ${rank + 1} / ${def.maxRank}`, isEssence ? 'teal' : 'gold');
      return {
        ...prev,
        shards: isEssence ? prev.shards : prev.shards - cost,
        essence: isEssence ? prev.essence - cost : prev.essence,
        skills: {
          ...prev.skills,
          [skillId]: rank + 1,
        },
      };
    });
    scheduleLocalSave(1200);
  };

  const handlePrestige = () => {
    const current = stateRef.current;
    const curDerived = computeDerivedStats(current, 1);
    if (curDerived.pendingShards <= 0) return;
    const completedCh = getCompletableChallenge(current);
    const next = applyPrestige(current);
    setState(next);
    persistLocalSave(next, userRef.current?.id ?? null);
    setComboFill(0);
    setRhythmHeat(0);
    setOverdriveTimeLeft(0);
    setCometBuffTimeLeft(0);
    setTimeWarpLeft(0);
    setCutscene({
      type: 'collapse',
      rewardAmount: curDerived.pendingShards,
      cycleNumber: next.prestigeCount,
      completedChallengeName: completedCh?.name,
      completedChallengeReward: completedCh?.rewardLabel,
    });
    sound.playCutsceneCollapse();
    if (completedCh) {
      sound.playChallengeComplete();
    }
    scheduleLocalSave(600);
  };

  const handleAscend = () => {
    const current = stateRef.current;
    const curDerived = computeDerivedStats(current, 1);
    if (curDerived.pendingEssence <= 0) return;
    const next = applyAscension(current);
    setState(next);
    persistLocalSave(next, userRef.current?.id ?? null);
    setComboFill(0);
    setRhythmHeat(0);
    setOverdriveTimeLeft(0);
    setCometBuffTimeLeft(0);
    setTimeWarpLeft(0);
    setCutscene({
      type: 'ascension',
      rewardAmount: curDerived.pendingEssence,
      cycleNumber: next.ascensionCount,
    });
    sound.playCutsceneAscension();
    scheduleLocalSave(600);
  };

  const handleStartChallenge = (challengeId: string) => {
    const ch = CHALLENGES.find((c) => c.id === challengeId);
    if (!ch) return;
    const next = startChallengeRun(stateRef.current, challengeId);
    setState(next);
    persistLocalSave(next, userRef.current?.id ?? null);
    setComboFill(0);
    setRhythmHeat(0);
    setOverdriveTimeLeft(0);
    setCometBuffTimeLeft(0);
    setTimeWarpLeft(0);
    sound.playPrestige();
    pushToast(`Challenge Started: ${ch.name}`, ch.restrictionLabel, 'warn');
    setActiveTab('werk');
  };

  const handleAbandonChallenge = () => {
    setState((prev) => ({ ...prev, activeChallengeId: null }));
    pushToast('Challenge Abandoned', 'Standard rules restored.', 'teal');
    scheduleLocalSave(800);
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
    scheduleLocalSave(1200);
  };

  const handleClaimExpedition = () => {
    const res = resolveExpeditionReward(stateRef.current);
    if (!res.report) return;
    setState(res.updated);
    persistLocalSave(res.updated, userRef.current?.id ?? null);
    setExpeditionReport(res.report);
    sound.playSkillUnlock();
    scheduleLocalSave(1000);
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
    scheduleLocalSave(1000);
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
    scheduleLocalSave(1500);
  };

  const handleRegister = async (username: string, password: string) => {
    setAuthError(null);
    const res = await registerLocalAccount(username, password);
    if (!res.user) {
      setAuthError(res.error || 'Could not create profile.');
      return;
    }
    const snap = { ...stateRef.current, lastSavedAtMs: Date.now() };
    persistLocalSave(snap, res.user.id);
    setUser(res.user);
    setLastLocalSaveAtMs(snap.lastSavedAtMs);
    pushToast('Profile Created', `Welcome, ${res.user.username}!`, 'teal');
  };

  const handleLogin = async (username: string, password: string) => {
    setAuthError(null);
    const res = await loginLocalAccount(username, password);
    if (!res.user) {
      setAuthError(res.error || 'Invalid username or password.');
      return;
    }
    const loaded = loadLocalSave(res.user.id) || createInitialState();
    setUser(res.user);
    setState(loaded);
    setLastLocalSaveAtMs(Date.now());
    const report = computeOfflineReport(loaded, Date.now());
    if (report) setOfflineReport(report);
    pushToast('Signed In', `Welcome back, ${res.user.username}!`, 'teal');
  };

  const handleSignOut = () => {
    const snap = { ...stateRef.current, lastSavedAtMs: Date.now() };
    persistLocalSave(snap, userRef.current?.id ?? null);
    logoutLocalAccount();
    setUser(null);
    const guestSave = loadLocalSave(null) || createInitialState();
    setState(guestSave);
    pushToast('Signed Out', 'Switched back to guest save.', 'teal');
  };

  const handleImportSave = (rawCode: string): { ok: boolean; error?: string } => {
    const res = importSaveCode(rawCode);
    if (!res.state) {
      return { ok: false, error: res.error };
    }
    const imported = { ...res.state, lastSavedAtMs: Date.now() };
    setState(imported);
    persistLocalSave(imported, userRef.current?.id ?? null);
    setLastLocalSaveAtMs(imported.lastSavedAtMs);
    pushToast('Save Loaded', 'Your imported progress is now active.', 'teal');
    return { ok: true };
  };

  const handleHardReset = () => {
    const fresh = createInitialState();
    clearLocalSave(userRef.current?.id ?? null);
    setState(fresh);
    setComboFill(0);
    setRhythmHeat(0);
    setOverdriveTimeLeft(0);
    setHawkingSurgeLeft(0);
    setEclipseLeft(0);
    setCometBuffTimeLeft(0);
    setWelcomeBoostTimeLeft(0);
    setTimeWarpLeft(0);
    setAbilityCooldowns({ pulse: 0, warp: 0, surge: 0, nova: 0, eclipse: 0, rift: 0 });
    setLastLocalSaveAtMs(null);
    pushToast('Progress Reset', 'A new cycle begins.', 'warn');
  };

  // Hidden 7-tap trigger on brand wordmark (mobile-friendly Admin access)
  const handleTitleClick = () => {
    const now = Date.now();
    const ref = titleTapRef.current;
    if (now - ref.lastMs > 1800) {
      ref.count = 1;
    } else {
      ref.count += 1;
    }
    ref.lastMs = now;
    if (ref.count >= 7) {
      ref.count = 0;
      setAdminOpen(true);
      return;
    }
    setActiveTab('werk');
  };

  // Owner Admin actions
  const adminAddMass = (amount: number) => {
    setState((prev) => ({
      ...prev,
      aether: prev.aether + amount,
      runAether: prev.runAether + amount,
      lifetimeAether: prev.lifetimeAether + amount,
    }));
    scheduleLocalSave(400);
  };

  const adminAddShards = (amount: number) => {
    setState((prev) => ({
      ...prev,
      shards: prev.shards + amount,
      totalShards: prev.totalShards + amount,
    }));
    scheduleLocalSave(400);
  };

  const adminAddEssence = (amount: number) => {
    setState((prev) => ({
      ...prev,
      essence: prev.essence + amount,
      totalEssence: prev.totalEssence + amount,
    }));
    scheduleLocalSave(400);
  };

  const adminResetCooldowns = () => {
    setAbilityCooldowns({ pulse: 0, warp: 0, surge: 0, nova: 0, eclipse: 0, rift: 0 });
    pushToast('Admin', 'All cooldowns reset.', 'teal');
  };

  const adminSpawnComet = () => {
    setComet({
      id: Date.now(),
      direction: Math.random() < 0.5 ? 'right' : 'left',
      startOffsetPct: 18 + Math.random() * 40,
    });
    setAdminOpen(false);
  };

  const adminInstantExpedition = () => {
    setState((prev) =>
      prev.expedition
        ? { ...prev, expedition: { ...prev.expedition, startedAtMs: Date.now() - prev.expedition.durationSec * 1000 } }
        : prev
    );
    pushToast('Admin', 'Active expedition ready to claim.', 'teal');
  };

  const adminAddAllBuildings = (count: number) => {
    setState((prev) => {
      const nextB = { ...prev.buildings };
      for (const b of BUILDINGS) {
        nextB[b.id] = (nextB[b.id] || 0) + count;
      }
      return { ...prev, buildings: nextB };
    });
    scheduleLocalSave(400);
  };

  const adminUnlockAllUpgrades = () => {
    setState((prev) => ({ ...prev, upgrades: UPGRADES.map((u) => u.id) }));
    scheduleLocalSave(400);
  };

  const adminUnlockAllRelics = () => {
    setState((prev) => ({ ...prev, relics: RELICS.map((r) => r.id) }));
    scheduleLocalSave(400);
  };

  const adminUnlockAllAchievements = () => {
    setState((prev) => ({ ...prev, achievements: ACHIEVEMENTS.map((a) => a.id) }));
    scheduleLocalSave(400);
  };

  const adminUnlockAllChallenges = () => {
    setState((prev) => ({ ...prev, completedChallenges: CHALLENGES.map((c) => c.id), activeChallengeId: null }));
    scheduleLocalSave(400);
  };

  const adminMaxAllSkills = () => {
    setState((prev) => {
      const nextSkills: Record<string, number> = {};
      for (const s of SKILLS) nextSkills[s.id] = s.maxRank;
      return { ...prev, skills: nextSkills };
    });
    scheduleLocalSave(400);
  };

  const adminPreviewCutscene = (type: 'collapse' | 'ascension') => {
    setAdminOpen(false);
    setCutscene({
      type,
      rewardAmount: type === 'collapse' ? Math.max(1, derived.pendingShards || 42) : Math.max(1, derived.pendingEssence || 5),
      cycleNumber: type === 'collapse' ? Math.max(1, state.prestigeCount + 1) : Math.max(1, state.ascensionCount + 1),
    });
    if (type === 'collapse') sound.playCutsceneCollapse();
    else sound.playCutsceneAscension();
  };

  const accountButtonIcon = () => {
    if (user) {
      return <Save className="w-3.5 h-3.5 text-[#56b4d3]" />;
    }
    return <UserCircle2 className="w-3.5 h-3.5" />;
  };

  const accountButtonLabel = user ? user.username : 'Account';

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
              onClick={handleTitleClick}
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

            {/* Zone 3: Local Account Action */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#131c2b] border border-white/15 hover:border-[#d4a24c]/55 text-xs font-medium text-[#f4efe6] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {accountButtonIcon()}
              <span>{accountButtonLabel}</span>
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
                  rhythmHeat={rhythmHeat}
                  rhythmMultiplier={eclipseLeft > 0 ? derived.rhythmMaxMultiplier : rhythmMultiplier}
                  overdriveTimeLeft={overdriveTimeLeft}
                  hawkingSurgeLeft={hawkingSurgeLeft}
                  eclipseLeft={eclipseLeft}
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
                  onOpenSkillTree={() => setActiveTab('skilltree')}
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
              onStartChallenge={handleStartChallenge}
              onAbandonChallenge={handleAbandonChallenge}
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

          {activeTab === 'online' && (
            <OnlinePanel
              user={user}
              state={state}
              numberFormat={state.settings.numberFormat}
              authError={authError}
              onRegister={handleRegister}
              onLogin={handleLogin}
              onSignOut={handleSignOut}
              onImportSave={handleImportSave}
              onToast={pushToast}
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
          Black Hole Incremental · Progress saves automatically in your browser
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
            state={state}
            lastSaveAtMs={lastLocalSaveAtMs}
            authError={authError}
            settings={state.settings}
            onClose={() => setSettingsOpen(false)}
            onRegister={handleRegister}
            onLogin={handleLogin}
            onSignOut={handleSignOut}
            onSaveNow={() => performLocalSave(false)}
            onImportSave={handleImportSave}
            onUpdateSettings={handleUpdateSettings}
            onHardReset={handleHardReset}
          />
        )}

        {cutscene && (
          <RebirthCutscene
            data={cutscene}
            numberFormat={state.settings.numberFormat}
            onComplete={() => setCutscene(null)}
          />
        )}

        {adminOpen && (
          <AdminPanel
            state={state}
            unlocked={adminUnlocked}
            numberFormat={state.settings.numberFormat}
            onUnlock={() => setAdminUnlocked(true)}
            onLock={() => setAdminUnlocked(false)}
            onClose={() => setAdminOpen(false)}
            onAddMass={adminAddMass}
            onAddShards={adminAddShards}
            onAddEssence={adminAddEssence}
            onResetCooldowns={adminResetCooldowns}
            onSpawnComet={adminSpawnComet}
            onInstantExpedition={adminInstantExpedition}
            onAddAllBuildings={adminAddAllBuildings}
            onUnlockAllUpgrades={adminUnlockAllUpgrades}
            onUnlockAllRelics={adminUnlockAllRelics}
            onUnlockAllAchievements={adminUnlockAllAchievements}
            onUnlockAllChallenges={adminUnlockAllChallenges}
            onMaxAllSkills={adminMaxAllSkills}
            onPreviewCutscene={adminPreviewCutscene}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
