import {
  ACHIEVEMENTS,
  BUILDINGS,
  CHALLENGES,
  EXPEDITIONS,
  MILESTONE_LEVELS,
  RELICS,
  SKILLS,
  UPGRADES,
} from './content';
import {
  BuildingDef,
  ChallengeDef,
  DerivedStats,
  ExpeditionRewardReport,
  GameState,
  OfflineReport,
  RelicDef,
  RelicRarity,
  SkillNodeDef,
} from '../types/game';

export const SAVE_SCHEMA_VERSION = 2;
export const PRESTIGE_BASE_AETHER = 10_000_000;
export const PRESTIGE_EXPONENT = 0.37;
export const ASCENSION_BASE_SHARDS = 250;
export const ASCENSION_EXPONENT = 0.48;
export const BASE_CLICK_APS_RATIO = 0.015; // Clicking always pulls at least 1.5% of passive Mass/s

export function createInitialState(nowMs = Date.now()): GameState {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    aether: 0,
    runAether: 0,
    lifetimeAether: 0,
    shards: 0,
    totalShards: 0,
    essence: 0,
    totalEssence: 0,
    prestigeCount: 0,
    ascensionCount: 0,
    totalClicks: 0,
    totalCrits: 0,
    highestClickGain: 0,
    totalPlayTimeSec: 0,
    goldenStarsClicked: 0,
    offlineTotalAether: 0,
    buildings: {},
    upgrades: [],
    skills: { origin: 1 },
    achievements: [],
    relics: [],
    completedChallenges: [],
    activeChallengeId: null,
    autoBuyEnabled: {},
    expedition: null,
    expeditionsCompleted: 0,
    settings: {
      soundEnabled: true,
      numberFormat: 'de',
      particlesEnabled: true,
    },
    lastSavedAtMs: nowMs,
  };
}

function clampNonNeg(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

export function sanitizeGameState(
  raw: Partial<GameState> | null | undefined,
  nowMs = Date.now()
): GameState {
  const base = createInitialState(nowMs);
  if (!raw || typeof raw !== 'object') return base;

  const buildings: Record<string, number> = {};
  if (raw.buildings && typeof raw.buildings === 'object') {
    const validIds = new Set(BUILDINGS.map((b) => b.id));
    for (const [k, v] of Object.entries(raw.buildings)) {
      if (validIds.has(k)) {
        buildings[k] = Math.floor(clampNonNeg(v, 0));
      }
    }
  }

  const skills: Record<string, number> = { origin: 1 };
  if (raw.skills && typeof raw.skills === 'object') {
    const skillMap = new Map(SKILLS.map((s) => [s.id, s]));
    for (const [k, v] of Object.entries(raw.skills)) {
      const def = skillMap.get(k);
      if (def) {
        skills[k] = Math.min(def.maxRank, Math.floor(clampNonNeg(v, 0)));
      }
    }
    skills.origin = 1;
  }

  const autoBuyEnabled: Record<string, boolean> = {};
  if (raw.autoBuyEnabled && typeof raw.autoBuyEnabled === 'object') {
    const validIds = new Set(BUILDINGS.map((b) => b.id));
    for (const [k, v] of Object.entries(raw.autoBuyEnabled)) {
      if (validIds.has(k) && typeof v === 'boolean') {
        autoBuyEnabled[k] = v;
      }
    }
  }

  const validUpgrades = new Set(UPGRADES.map((u) => u.id));
  const upgrades = Array.isArray(raw.upgrades)
    ? Array.from(
        new Set(
          raw.upgrades.filter((id): id is string => typeof id === 'string' && validUpgrades.has(id))
        )
      ).slice(0, 300)
    : [];

  const validAchs = new Set(ACHIEVEMENTS.map((a) => a.id));
  const achievements = Array.isArray(raw.achievements)
    ? Array.from(
        new Set(
          raw.achievements.filter((id): id is string => typeof id === 'string' && validAchs.has(id))
        )
      ).slice(0, 150)
    : [];

  const validRelics = new Set(RELICS.map((r) => r.id));
  const relics = Array.isArray(raw.relics)
    ? Array.from(
        new Set(raw.relics.filter((id): id is string => typeof id === 'string' && validRelics.has(id)))
      ).slice(0, 80)
    : [];

  const validChallenges = new Set(CHALLENGES.map((c) => c.id));
  const completedChallenges = Array.isArray(raw.completedChallenges)
    ? Array.from(
        new Set(
          raw.completedChallenges.filter(
            (id): id is string => typeof id === 'string' && validChallenges.has(id)
          )
        )
      )
    : [];
  const activeChallengeId =
    typeof raw.activeChallengeId === 'string' && validChallenges.has(raw.activeChallengeId)
      ? raw.activeChallengeId
      : null;

  let expedition = null;
  if (raw.expedition && typeof raw.expedition === 'object') {
    const e = raw.expedition as { id?: unknown; startedAtMs?: unknown; durationSec?: unknown };
    const validExp = EXPEDITIONS.some((x) => x.id === e.id);
    if (validExp) {
      expedition = {
        id: String(e.id),
        startedAtMs: Math.min(4102444800000, clampNonNeg(e.startedAtMs, nowMs)),
        durationSec: Math.min(86400 * 2, Math.max(1, clampNonNeg(e.durationSec, 300))),
      };
    }
  }

  const s = raw.settings;
  const settings = {
    soundEnabled: typeof s?.soundEnabled === 'boolean' ? s.soundEnabled : true,
    particlesEnabled: typeof s?.particlesEnabled === 'boolean' ? s.particlesEnabled : true,
    numberFormat: s?.numberFormat === 'sci' ? ('sci' as const) : ('de' as const),
  };

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    aether: clampNonNeg(raw.aether, 0),
    runAether: clampNonNeg(raw.runAether, 0),
    lifetimeAether: clampNonNeg(raw.lifetimeAether, 0),
    shards: Math.floor(clampNonNeg(raw.shards, 0)),
    totalShards: Math.floor(clampNonNeg(raw.totalShards, 0)),
    essence: Math.floor(clampNonNeg(raw.essence, 0)),
    totalEssence: Math.floor(clampNonNeg(raw.totalEssence, 0)),
    prestigeCount: Math.floor(clampNonNeg(raw.prestigeCount, 0)),
    ascensionCount: Math.floor(clampNonNeg(raw.ascensionCount, 0)),
    totalClicks: Math.floor(clampNonNeg(raw.totalClicks, 0)),
    totalCrits: Math.floor(clampNonNeg(raw.totalCrits, 0)),
    highestClickGain: clampNonNeg(raw.highestClickGain, 0),
    totalPlayTimeSec: clampNonNeg(raw.totalPlayTimeSec, 0),
    goldenStarsClicked: Math.floor(clampNonNeg(raw.goldenStarsClicked, 0)),
    offlineTotalAether: clampNonNeg(raw.offlineTotalAether, 0),
    buildings,
    upgrades,
    skills,
    achievements,
    relics,
    completedChallenges,
    activeChallengeId,
    autoBuyEnabled,
    expedition,
    expeditionsCompleted: Math.floor(clampNonNeg(raw.expeditionsCompleted, 0)),
    settings,
    lastSavedAtMs: Math.min(4102444800000, clampNonNeg(raw.lastSavedAtMs, nowMs)),
  };
}

export function getSkillRank(state: GameState, id: string): number {
  return state.skills[id] || 0;
}

export function getSkillCost(skill: SkillNodeDef, currentRank: number): number {
  return Math.max(1, Math.round(skill.baseCost * Math.pow(skill.costFactor, currentRank)));
}

export function isSkillUnlocked(state: GameState, skill: SkillNodeDef): boolean {
  if (skill.requires.length === 0) return true;
  return skill.requires.every((reqId) => getSkillRank(state, reqId) > 0);
}

export function getActiveChallenge(state: GameState): ChallengeDef | null {
  if (!state.activeChallengeId) return null;
  return CHALLENGES.find((c) => c.id === state.activeChallengeId) || null;
}

export function getCompletableChallenge(state: GameState): ChallengeDef | null {
  const active = getActiveChallenge(state);
  if (!active) return null;
  if (state.runAether >= active.goalRunMass && !state.completedChallenges.includes(active.id)) {
    return active;
  }
  return null;
}

export function calculateBulkCost(
  building: BuildingDef,
  owned: number,
  quantity: number,
  costDiscountMult: number
): number {
  if (quantity <= 0) return 0;
  const r = building.costGrowth;
  const startCost = building.baseCost * costDiscountMult * Math.pow(r, owned);
  if (quantity === 1) return Math.ceil(startCost);
  const sum = startCost * ((Math.pow(r, quantity) - 1) / (r - 1));
  return Math.ceil(sum);
}

export function calculateMaxAffordable(
  aether: number,
  building: BuildingDef,
  owned: number,
  costDiscountMult: number,
  maxCap: number | null = null
): { count: number; cost: number } {
  const remainingCap = maxCap !== null ? Math.max(0, maxCap - owned) : 500;
  const r = building.costGrowth;
  const startCost = building.baseCost * costDiscountMult * Math.pow(r, owned);
  if (remainingCap <= 0) return { count: 0, cost: 0 };
  if (aether < Math.ceil(startCost)) return { count: 0, cost: Math.ceil(startCost) };

  let estimate = Math.floor(Math.log(1 + (aether * (r - 1)) / startCost) / Math.log(r));
  estimate = Math.max(1, Math.min(remainingCap, estimate));

  while (estimate > 0 && calculateBulkCost(building, owned, estimate, costDiscountMult) > aether) {
    estimate -= 1;
  }
  while (
    estimate < remainingCap &&
    calculateBulkCost(building, owned, estimate + 1, costDiscountMult) <= aether
  ) {
    estimate += 1;
  }

  return {
    count: estimate,
    cost: calculateBulkCost(building, owned, estimate, costDiscountMult),
  };
}

export function computeDerivedStats(
  state: GameState,
  activeBuffMult = 1,
  rhythmMult = 1
): DerivedStats {
  const ownedUpgrades = new Set(state.upgrades);
  const ownedRelics = new Set(state.relics);
  const completedChallenges = new Set(state.completedChallenges);
  const activeChallenge = getActiveChallenge(state);

  // Challenge mastery skill amplifies all permanent challenge rewards
  const challengeRewardAmp = 1 + getSkillRank(state, 'alc_challenge') * 0.25;

  let challengeGlobalBonus = 0;
  let challengeClickApsBonus = 0;
  let challengeCritMultBonus = 0;
  let challengeCostDiscountBonus = 0;
  let challengeShardGainBonus = 0;
  let challengeEssenceGainBonus = 0;
  let challengeAchBonusExtra = 0;

  for (const ch of CHALLENGES) {
    if (!completedChallenges.has(ch.id)) continue;
    challengeGlobalBonus += (ch.reward.globalMultBonus || 0) * challengeRewardAmp;
    challengeClickApsBonus += (ch.reward.clickApsBonus || 0) * challengeRewardAmp;
    challengeCritMultBonus += (ch.reward.critMultBonus || 0) * challengeRewardAmp;
    challengeCostDiscountBonus += (ch.reward.costDiscountBonus || 0) * challengeRewardAmp;
    challengeShardGainBonus += (ch.reward.shardGainBonus || 0) * challengeRewardAmp;
    challengeEssenceGainBonus += (ch.reward.essenceGainBonus || 0) * challengeRewardAmp;
    challengeAchBonusExtra += (ch.reward.achBonusExtra || 0) * challengeRewardAmp;
  }

  const challengeGlobalMult = 1 + challengeGlobalBonus;
  const challengeCostMult = activeChallenge?.restriction.costMult ?? 1;
  const challengeOutputMult = activeChallenge?.restriction.sourceOutputMult ?? 1;
  const challengeMaxUnitsPerBuilding = activeChallenge?.restriction.maxUnitsPerBuilding ?? null;
  const challengeDisablesPassiveBuffs = Boolean(activeChallenge?.restriction.disablePassiveBuffs);

  // Relics aggregation
  let relicGlobalBonus = 0;
  let relicClickBonus = 0;
  let relicClickApsBonus = 0;
  let relicOfflineBonus = 0;
  let relicShardBonus = 0;
  let relicCostDiscount = 0;
  let relicCometBonus = 0;
  let relicExpSpeedBonus = 0;
  let relicEssenceBonus = 0;

  for (const r of RELICS) {
    if (!ownedRelics.has(r.id)) continue;
    relicGlobalBonus += r.effect.globalMult || 0;
    relicClickBonus += r.effect.clickMult || 0;
    relicClickApsBonus += r.effect.clickApsRatio || 0;
    relicOfflineBonus += r.effect.offlineEff || 0;
    relicShardBonus += r.effect.shardGain || 0;
    relicCostDiscount += r.effect.costDiscount || 0;
    relicCometBonus += r.effect.cometBonus || 0;
    relicExpSpeedBonus += r.effect.expeditionSpeed || 0;
    relicEssenceBonus += r.effect.essenceGain || 0;
  }

  // Skills aggregation
  const totalSkillRanks = Object.values(state.skills).reduce((sum, r) => sum + r, 0);
  const totalBuildings = Object.values(state.buildings).reduce((sum, c) => sum + c, 0);

  const originMult = getSkillRank(state, 'origin') > 0 ? 1.25 : 1;
  const indCastMult = 1 + getSkillRank(state, 'ind_cast') * 0.3;
  const indScaleMult = 1 + state.upgrades.length * (getSkillRank(state, 'ind_scale') * 0.02);
  const indSynergyMult =
    1 + Math.floor(totalBuildings / 10) * (getSkillRank(state, 'ind_synergy') * 0.03);
  const indAuto2Mult = getSkillRank(state, 'ind_auto2') > 0 ? 1.25 : 1;
  const chrTempoMult = 1 + getSkillRank(state, 'chr_tempo') * 0.2;
  const chrOverclockMult = 1 + getSkillRank(state, 'chr_overclock') * 0.12;
  const eternalMult = getSkillRank(state, 'alc_eternal') > 0 ? 1 + totalSkillRanks * 0.1 : 1;
  const apexKeystone = getSkillRank(state, 'alc_apex') > 0;
  const apexMult = apexKeystone ? 1.5 : 1;

  // Abilities branch unlock & sovereign passive bonus
  const abiRootRank = getSkillRank(state, 'abi_root');
  const abiNovaRank = getSkillRank(state, 'abi_nova');
  const abiSurgeRank = getSkillRank(state, 'abi_surge');
  const abiEclipseRank = getSkillRank(state, 'abi_eclipse');
  const abiCdrRank = getSkillRank(state, 'abi_cdr');
  const abiRiftRank = getSkillRank(state, 'abi_rift');
  const hasSovereignKeystone = getSkillRank(state, 'abi_sovereign') > 0;
  const unlockedRebirthAbilities =
    (abiNovaRank > 0 ? 1 : 0) + (abiEclipseRank > 0 ? 1 : 0) + (abiRiftRank > 0 ? 1 : 0);
  const sovereignMult = hasSovereignKeystone ? 1 + unlockedRebirthAbilities * 0.25 : 1;

  const skillMultiplier =
    originMult *
    indCastMult *
    indScaleMult *
    indSynergyMult *
    indAuto2Mult *
    chrTempoMult *
    chrOverclockMult *
    eternalMult *
    apexMult *
    sovereignMult;

  // Achievement multiplier (+5% per achievement + challenge bonus)
  const achievementMultiplier = 1 + state.achievements.length * (0.05 + challengeAchBonusExtra);

  // Shard passive bonus (+12% per unspent shard + skill bonus)
  const shardPassiveBonusPct = 0.12 + getSkillRank(state, 'alc_bind') * 0.06;
  const shardPassiveMult = 1 + state.shards * shardPassiveBonusPct;

  // Essence multiplier (+50% per unspent essence + boosts shard gain)
  const essenceMultiplier = 1 + state.essence * 0.5;
  const relicMultiplier = 1 + relicGlobalBonus;

  // Upgrades: global, click, synergy
  let upgradeGlobalMult = 1;
  let upgradeClickMult = 1;
  let upgradeApsToClick = 0;
  const buildingUpgradeMults: Record<string, number> = {};

  for (const u of UPGRADES) {
    if (!ownedUpgrades.has(u.id)) continue;
    if (u.buildingId && u.multiplier) {
      buildingUpgradeMults[u.buildingId] = (buildingUpgradeMults[u.buildingId] || 1) * u.multiplier;
    }
    if (u.globalMultiplier) {
      upgradeGlobalMult *= u.globalMultiplier;
    }
    if (u.clickMultiplier) {
      upgradeClickMult *= u.clickMultiplier;
    }
    if (u.apsToClickRatio) {
      upgradeApsToClick += u.apsToClickRatio;
    }
    if (u.synergy) {
      const srcCount = state.buildings[u.synergy.sourceBuildingId] || 0;
      const bonusMult = 1 + srcCount * u.synergy.bonusPerUnit;
      if (u.synergy.targetBuildingId === 'global') {
        upgradeGlobalMult *= bonusMult;
      } else if (u.synergy.targetBuildingId === 'click') {
        upgradeClickMult *= bonusMult;
      } else {
        buildingUpgradeMults[u.synergy.targetBuildingId] =
          (buildingUpgradeMults[u.synergy.targetBuildingId] || 1) * bonusMult;
      }
    }
  }

  const globalMultiplier =
    shardPassiveMult *
    essenceMultiplier *
    achievementMultiplier *
    relicMultiplier *
    skillMultiplier *
    upgradeGlobalMult *
    challengeGlobalMult;

  const milestoneFactor = 2 + getSkillRank(state, 'ind_milestone') * 0.25;
  const darkHarvestMult = 1 + getSkillRank(state, 'ind_bulk') * 0.3;
  const deepHorizonMult = 1 + getSkillRank(state, 'ind_deep') * 0.45;

  const buildingOutputs: DerivedStats['buildingOutputs'] = {};
  let apsBase = 0;

  for (const b of BUILDINGS) {
    const owned = state.buildings[b.id] || 0;
    let milestonesHit = 0;
    let nextMilestone: number | null = null;
    for (const m of MILESTONE_LEVELS) {
      if (owned >= m) milestonesHit += 1;
      else if (nextMilestone === null) nextMilestone = m;
    }
    const milestoneMult = Math.pow(milestoneFactor, milestonesHit);
    const upgMult = buildingUpgradeMults[b.id] || 1;
    const tierBonusMult =
      (b.tier >= 11 ? darkHarvestMult : 1) * (b.tier >= 17 ? deepHorizonMult : 1);
    const perUnit =
      b.baseProduction *
      milestoneMult *
      upgMult *
      tierBonusMult *
      globalMultiplier *
      challengeOutputMult;
    const total = perUnit * owned;
    buildingOutputs[b.id] = { perUnit, total, milestoneMult, nextMilestone };
    apsBase += total;
  }

  const effectiveBuffMult = challengeDisablesPassiveBuffs ? 1 : activeBuffMult;
  const aps = apsBase * effectiveBuffMult;

  // Click power — now receives full globalMultiplier + generous baseline Mass/s share + Rhythm combo!
  const kinPulseMult = 1 + getSkillRank(state, 'kin_pulse') * 0.5;
  const kinPulse2Rank = getSkillRank(state, 'kin_pulse2');
  const kinPulse2Mult = 1 + kinPulse2Rank * 0.35;
  const kinWaveRatio = getSkillRank(state, 'kin_wave') * 0.025;
  const apexClickRatio = apexKeystone ? 0.03 : 0;

  const clickApsRatio =
    BASE_CLICK_APS_RATIO +
    upgradeApsToClick +
    kinWaveRatio +
    apexClickRatio +
    relicClickApsBonus +
    challengeClickApsBonus;

  const baseClick =
    1 *
    upgradeClickMult *
    kinPulseMult *
    kinPulse2Mult *
    (1 + relicClickBonus) *
    globalMultiplier;

  const clickPower = (baseClick + apsBase * clickApsRatio) * effectiveBuffMult * rhythmMult;

  const kinRhythmRank = getSkillRank(state, 'kin_rhythm');
  const rhythmMaxMultiplier = 4 + kinRhythmRank * 0.75;
  const rhythmDecayRate = Math.max(0.14, 0.28 - kinRhythmRank * 0.03);
  const clickCritCooldownShaveSec = getSkillRank(state, 'kin_siphon') * 0.15 + abiCdrRank * 0.1;

  const critChance = Math.min(0.8, 0.04 + getSkillRank(state, 'kin_crit') * 0.06);
  const critMultiplier = 4 + kinPulse2Rank * 2 + challengeCritMultBonus;
  const overdriveDurationSec = 14 + getSkillRank(state, 'kin_overdrive') * 4;
  const overdriveMultiplier = 2.5 + getSkillRank(state, 'kin_overdrive') * 0.25;
  const buffDurationMult = 1 + getSkillRank(state, 'chr_echo') * 0.2;
  const comboGainPerClick = 6.5 * (1 + getSkillRank(state, 'kin_combo') * 0.35);

  // Hawking Surge is now its OWN distinct, stackable power with guaranteed crits!
  const hawkingSurgeMultiplier = 5 + abiSurgeRank * 1.5;
  const hawkingSurgeDurationSec = Math.round((12 + abiSurgeRank * 3) * buffDurationMult);
  const eclipseMultiplier = abiEclipseRank > 0 ? 3 + abiEclipseRank : 4;
  const eclipseDurationSec = Math.round(
    (15 + Math.max(1, abiEclipseRank) * 3) * buffDurationMult
  );

  // Cost discount (capped at 60% discount), then multiplied by active challenge penalty
  const rawDiscount =
    getSkillRank(state, 'ind_discount') * 0.05 + relicCostDiscount + challengeCostDiscountBonus;
  const costDiscountMult = Math.max(0.4, 1 - rawDiscount) * challengeCostMult;

  // Offline progression stats
  const hasAnchor = getSkillRank(state, 'chr_anchor') > 0;
  const offlineCapHours = hasAnchor ? 72 : 8 + getSkillRank(state, 'chr_cap') * 4;
  const offlineCapSec = offlineCapHours * 3600;
  const offlineEfficiency = Math.min(
    1.5,
    0.5 + getSkillRank(state, 'chr_eff') * 0.12 + relicOfflineBonus
  );
  const offlineCometChance = getSkillRank(state, 'chr_comet');
  const welcomeBoostSec = Math.round(getSkillRank(state, 'chr_wake') * 120 * buffDurationMult);

  // Comets & Expeditions
  const cometFreqMult = 1 + getSkillRank(state, 'kin_comet') * 0.2;
  const cometRewardMult = 1 + getSkillRank(state, 'kin_comet') * 0.4 + relicCometBonus;
  const expeditionSpeedMult = Math.max(
    0.3,
    1 - getSkillRank(state, 'chr_exp') * 0.15 - relicExpSpeedBonus
  );

  // Auto-buy tier unlock & Active Abilities
  const autoBuyMaxTier =
    getSkillRank(state, 'ind_auto2') > 0 ? 20 : getSkillRank(state, 'ind_auto1') > 0 ? 6 : 0;
  const abilityCooldownMult = Math.max(
    0.3,
    1 - getSkillRank(state, 'chr_warp') * 0.12 - abiRootRank * 0.05 - abiCdrRank * 0.08
  );
  const abilityPowerMult = 1 + getSkillRank(state, 'alc_nova') * 0.25 + abiRootRank * 0.25;
  const novaSecondsReward = (abiNovaRank > 0 ? 120 + (abiNovaRank - 1) * 60 : 120) * abilityPowerMult;
  const riftSecondsReward = (abiRiftRank > 0 ? 300 + (abiRiftRank - 1) * 120 : 300) * abilityPowerMult;

  // Prestige & Ascension pending currencies
  const shardGainMult =
    (1 + getSkillRank(state, 'alc_gain') * 0.25 + relicShardBonus + challengeShardGainBonus) *
    (1 + state.essence * 0.45);
  const pendingShards =
    state.runAether >= PRESTIGE_BASE_AETHER
      ? Math.max(
          0,
          Math.floor(Math.pow(state.runAether / PRESTIGE_BASE_AETHER, PRESTIGE_EXPONENT) * shardGainMult)
        )
      : 0;
  const nextShardTarget = pendingShards + 1;
  const nextShardAtAether =
    PRESTIGE_BASE_AETHER * Math.pow(nextShardTarget / shardGainMult, 1 / PRESTIGE_EXPONENT);

  const essenceGainMult =
    1 + getSkillRank(state, 'alc_essence') * 0.3 + relicEssenceBonus + challengeEssenceGainBonus;
  const pendingEssence =
    state.totalShards >= ASCENSION_BASE_SHARDS
      ? Math.max(
          0,
          Math.floor(
            Math.pow(state.totalShards / ASCENSION_BASE_SHARDS, ASCENSION_EXPONENT) * essenceGainMult
          )
        )
      : 0;
  const nextEssenceTarget = pendingEssence + 1;
  const nextEssenceAtShards =
    ASCENSION_BASE_SHARDS * Math.pow(nextEssenceTarget / essenceGainMult, 1 / ASCENSION_EXPONENT);

  return {
    aps,
    apsBase,
    clickPower,
    clickApsRatio,
    clickCritCooldownShaveSec,
    rhythmMaxMultiplier,
    rhythmDecayRate,
    critChance,
    critMultiplier,
    overdriveDurationSec,
    overdriveMultiplier,
    hawkingSurgeDurationSec,
    hawkingSurgeMultiplier,
    eclipseDurationSec,
    eclipseMultiplier,
    novaSecondsReward,
    riftSecondsReward,
    hasNovaAbility: abiNovaRank > 0,
    hasEclipseAbility: abiEclipseRank > 0,
    hasRiftAbility: abiRiftRank > 0,
    hasSovereignKeystone,
    buffDurationMult,
    comboGainPerClick,
    globalMultiplier,
    shardPassiveBonusPct,
    achievementMultiplier,
    relicMultiplier,
    skillMultiplier,
    essenceMultiplier,
    challengeGlobalMult,
    activeChallenge,
    challengeCostMult,
    challengeMaxUnitsPerBuilding,
    challengeDisablesPassiveBuffs,
    buildingOutputs,
    costDiscountMult,
    offlineCapSec,
    offlineEfficiency,
    offlineCometChance,
    welcomeBoostSec,
    cometFreqMult,
    cometRewardMult,
    expeditionSpeedMult,
    autoBuyMaxTier,
    abilityCooldownMult,
    abilityPowerMult,
    pendingShards,
    nextShardAtAether,
    pendingEssence,
    nextEssenceAtShards,
    shardGainMult,
    essenceGainMult,
    keepClickUpgradesCount: getSkillRank(state, 'alc_memory'),
    totalBuildings,
    totalSkillRanks,
    offlineCountsForPrestige: hasAnchor,
    solarisKeystone: getSkillRank(state, 'kin_solaris') > 0,
  };
}

export function computeOfflineReport(state: GameState, nowMs = Date.now()): OfflineReport | null {
  if (!state.lastSavedAtMs || state.lastSavedAtMs <= 0) return null;
  const elapsedSec = Math.floor((nowMs - state.lastSavedAtMs) / 1000);
  if (elapsedSec < 30) return null;

  const derived = computeDerivedStats(state, 1);
  if (derived.apsBase <= 0 && !state.expedition) return null;

  const cappedSec = Math.min(elapsedSec, derived.offlineCapSec);
  const wasCapped = elapsedSec > derived.offlineCapSec;
  const aetherEarned = cappedSec * derived.apsBase * derived.offlineEfficiency;

  let cometsFound = 0;
  let cometAetherBonus = 0;
  if (derived.offlineCometChance > 0 && derived.apsBase > 0) {
    const hoursAway = cappedSec / 3600;
    cometsFound = Math.floor(hoursAway * derived.offlineCometChance);
    cometAetherBonus = cometsFound * derived.apsBase * 60 * derived.cometRewardMult;
  }

  const expeditionReady =
    state.expedition !== null &&
    nowMs >= state.expedition.startedAtMs + state.expedition.durationSec * 1000;

  const welcomeBoostSec =
    !derived.challengeDisablesPassiveBuffs && elapsedSec >= 900 && derived.welcomeBoostSec > 0
      ? derived.welcomeBoostSec
      : 0;

  if (aetherEarned < 1 && !expeditionReady && cometsFound === 0) return null;

  return {
    elapsedSec,
    cappedSec,
    wasCapped,
    efficiency: derived.offlineEfficiency,
    aetherEarned,
    cometsFound,
    cometAetherBonus,
    expeditionReady,
    welcomeBoostSec,
  };
}

export function startChallengeRun(state: GameState, challengeId: string): GameState {
  const challenge = CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) return state;

  const starterRank = getSkillRank(state, 'ind_starter');
  const keepRank = getSkillRank(state, 'alc_memory');

  const keptUpgrades = state.upgrades.filter((uid) => {
    const def = UPGRADES.find((u) => u.id === uid);
    return def?.retainOnPrestigeRank !== undefined && keepRank >= def.retainOnPrestigeRank;
  });

  const buildings: Record<string, number> = {};
  if (starterRank > 0) {
    const maxCap = challenge.restriction.maxUnitsPerBuilding ?? 9999;
    buildings.pendel = Math.min(maxCap, starterRank * 3);
    buildings.sonnenuhr = Math.min(maxCap, starterRank);
  }

  return {
    ...state,
    aether: starterRank > 0 ? starterRank * 150 : 0,
    runAether: 0,
    activeChallengeId: challenge.id,
    buildings,
    upgrades: keptUpgrades,
    lastSavedAtMs: Date.now(),
  };
}

export function applyPrestige(state: GameState): GameState {
  const derived = computeDerivedStats(state, 1);
  if (derived.pendingShards <= 0) return state;

  const completable = getCompletableChallenge(state);
  const completedChallenges =
    completable && !state.completedChallenges.includes(completable.id)
      ? [...state.completedChallenges, completable.id]
      : state.completedChallenges;

  const starterRank = getSkillRank(state, 'ind_starter');
  const keepRank = getSkillRank(state, 'alc_memory');

  const keptUpgrades = state.upgrades.filter((uid) => {
    const def = UPGRADES.find((u) => u.id === uid);
    return def?.retainOnPrestigeRank !== undefined && keepRank >= def.retainOnPrestigeRank;
  });

  const buildings: Record<string, number> = {};
  if (starterRank > 0) {
    buildings.pendel = starterRank * 3;
    buildings.sonnenuhr = starterRank;
  }

  return {
    ...state,
    aether: starterRank > 0 ? starterRank * 150 : 0,
    runAether: 0,
    shards: state.shards + derived.pendingShards,
    totalShards: state.totalShards + derived.pendingShards,
    prestigeCount: state.prestigeCount + 1,
    completedChallenges,
    activeChallengeId: null,
    buildings,
    upgrades: keptUpgrades,
    lastSavedAtMs: Date.now(),
  };
}

export function applyAscension(state: GameState): GameState {
  const derived = computeDerivedStats(state, 1);
  if (derived.pendingEssence <= 0) return state;

  return {
    ...state,
    aether: 0,
    runAether: 0,
    shards: 0,
    totalShards: 0,
    essence: state.essence + derived.pendingEssence,
    totalEssence: state.totalEssence + derived.pendingEssence,
    ascensionCount: state.ascensionCount + 1,
    prestigeCount: 0,
    activeChallengeId: null,
    buildings: {},
    upgrades: [],
    skills: { origin: 1 },
    autoBuyEnabled: {},
    lastSavedAtMs: Date.now(),
  };
}

export function checkNewAchievements(state: GameState): { newIds: string[]; updated: GameState } {
  const owned = new Set(state.achievements);
  const totalBuildings = Object.values(state.buildings).reduce((sum, c) => sum + c, 0);
  const newIds: string[] = [];

  for (const ach of ACHIEVEMENTS) {
    if (!owned.has(ach.id) && ach.isMet(state, totalBuildings)) {
      newIds.push(ach.id);
    }
  }

  if (newIds.length === 0) return { newIds, updated: state };
  return {
    newIds,
    updated: {
      ...state,
      achievements: [...state.achievements, ...newIds],
    },
  };
}

const RARITY_ORDER: Record<RelicRarity, number> = {
  gewöhnlich: 0,
  selten: 1,
  episch: 2,
  legendär: 3,
};

export function resolveExpeditionReward(state: GameState): {
  updated: GameState;
  report: ExpeditionRewardReport | null;
} {
  if (!state.expedition) return { updated: state, report: null };
  const def = EXPEDITIONS.find((e) => e.id === state.expedition!.id);
  if (!def) {
    return { updated: { ...state, expedition: null }, report: null };
  }

  const derived = computeDerivedStats(state, 1);
  const aether = Math.max(def.minAetherReward, Math.round(derived.apsBase * def.aetherSecondsReward));

  let shards = 0;
  if (Math.random() <= def.shardChance) {
    shards = Math.max(
      1,
      Math.round(def.shardBaseReward * (1 + getSkillRank(state, 'alc_gain') * 0.15))
    );
  }

  let relic: RelicDef | null = null;
  let duplicateRelicShardBonus = 0;
  const relicChance = Math.min(1, def.relicChance * (1 + getSkillRank(state, 'alc_relic') * 0.25));

  if (Math.random() <= relicChance) {
    const owned = new Set(state.relics);
    const minOrder = RARITY_ORDER[def.minRarity];
    const unownedPool = RELICS.filter((r) => !owned.has(r.id) && RARITY_ORDER[r.rarity] >= minOrder);
    const fallbackPool = RELICS.filter((r) => !owned.has(r.id));

    const pool = unownedPool.length > 0 ? unownedPool : fallbackPool;
    if (pool.length > 0) {
      relic = pool[Math.floor(Math.random() * pool.length)];
    } else {
      duplicateRelicShardBonus = 6;
      shards += duplicateRelicShardBonus;
    }
  }

  const updated: GameState = {
    ...state,
    aether: state.aether + aether,
    runAether: state.runAether + aether,
    lifetimeAether: state.lifetimeAether + aether,
    shards: state.shards + shards,
    totalShards: state.totalShards + shards,
    relics: relic ? [...state.relics, relic.id] : state.relics,
    expedition: null,
    expeditionsCompleted: state.expeditionsCompleted + 1,
    lastSavedAtMs: Date.now(),
  };

  return {
    updated,
    report: {
      expeditionName: def.name,
      aether,
      shards,
      relic,
      duplicateRelicShardBonus,
    },
  };
}
