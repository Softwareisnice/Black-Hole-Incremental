export type NumberFormatMode = 'de' | 'sci';

export type GameTab =
  | 'werk'
  | 'verbesserungen'
  | 'skilltree'
  | 'prestige'
  | 'expedition'
  | 'online'
  | 'erfolge';

export type SkillBranch =
  | 'origin'
  | 'kinetik'
  | 'industrie'
  | 'chronos'
  | 'alchemie'
  | 'faehigkeiten';

export type RelicRarity = 'gewöhnlich' | 'selten' | 'episch' | 'legendär';

export interface ActiveExpedition {
  id: string;
  startedAtMs: number;
  durationSec: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  numberFormat: NumberFormatMode;
  particlesEnabled: boolean;
}

export interface GameState {
  schemaVersion: number;
  aether: number;
  runAether: number;
  lifetimeAether: number;
  shards: number; // Singularity Cores (Tier 1 Prestige currency)
  totalShards: number;
  essence: number; // Quasar Essence (Tier 2 Ascension currency)
  totalEssence: number;
  prestigeCount: number;
  ascensionCount: number;
  totalClicks: number;
  totalCrits: number;
  highestClickGain: number;
  totalPlayTimeSec: number;
  goldenStarsClicked: number;
  offlineTotalAether: number;
  buildings: Record<string, number>;
  upgrades: string[];
  skills: Record<string, number>;
  achievements: string[];
  relics: string[];
  completedChallenges: string[];
  activeChallengeId: string | null;
  autoBuyEnabled: Record<string, boolean>;
  expedition: ActiveExpedition | null;
  expeditionsCompleted: number;
  settings: GameSettings;
  lastSavedAtMs: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  shortDesc: string;
  baseCost: number;
  costGrowth: number;
  baseProduction: number;
  unlockAtAether: number;
  tier: number;
  icon:
    | 'pendulum'
    | 'sundial'
    | 'valve'
    | 'turbine'
    | 'astrolabe'
    | 'sextant'
    | 'comet'
    | 'condenser'
    | 'foundry'
    | 'organ'
    | 'clock'
    | 'sphere'
    | 'supercluster'
    | 'filament'
    | 'attractor'
    | 'omega'
    | 'hypervoid'
    | 'multiverse'
    | 'chronocore'
    | 'horizon';
}

export type UpgradeCategory = 'klick' | 'werk' | 'synergie' | 'global';

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  category: UpgradeCategory;
  cost: number;
  requirementLabel: string;
  isUnlocked: (state: GameState) => boolean;
  buildingId?: string;
  multiplier?: number;
  clickMultiplier?: number;
  apsToClickRatio?: number;
  globalMultiplier?: number;
  synergy?: {
    sourceBuildingId: string;
    targetBuildingId: string | 'global' | 'click';
    bonusPerUnit: number;
  };
  retainOnPrestigeRank?: number; // kept if skill 'alc_memory' >= rank
}

export interface SkillNodeDef {
  id: string;
  name: string;
  branch: SkillBranch;
  description: (rank: number) => string;
  effectLabel: (rank: number) => string;
  maxRank: number;
  baseCost: number;
  costFactor: number;
  requires: string[];
  // Coordinates inside the 1000 x 720 constellation canvas
  x: number;
  y: number;
  isKeystone?: boolean;
  currency?: 'shards' | 'essence';
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  category: 'klick' | 'aether' | 'werke' | 'prestige' | 'skill' | 'zeit' | 'entdeckung';
  isMet: (state: GameState, totalBuildings: number) => boolean;
}

export interface RelicDef {
  id: string;
  name: string;
  description: string;
  rarity: RelicRarity;
  effect: {
    globalMult?: number;
    clickMult?: number;
    clickApsRatio?: number;
    offlineEff?: number;
    shardGain?: number;
    costDiscount?: number;
    cometBonus?: number;
    expeditionSpeed?: number;
    essenceGain?: number;
  };
}

export interface ExpeditionDef {
  id: string;
  name: string;
  description: string;
  durationSec: number;
  aetherSecondsReward: number;
  minAetherReward: number;
  shardChance: number;
  shardBaseReward: number;
  relicChance: number;
  minRarity: RelicRarity;
  color: string;
}

export interface ChallengeDef {
  id: string;
  name: string;
  tagline: string;
  restrictionLabel: string;
  rewardLabel: string;
  goalRunMass: number;
  unlockPrestigeCount: number;
  restriction: {
    costMult?: number;
    sourceOutputMult?: number;
    disablePassiveBuffs?: boolean;
    maxUnitsPerBuilding?: number;
  };
  reward: {
    globalMultBonus?: number;
    clickApsBonus?: number;
    critMultBonus?: number;
    costDiscountBonus?: number;
    shardGainBonus?: number;
    essenceGainBonus?: number;
    achBonusExtra?: number;
  };
}

export interface OfflineReport {
  elapsedSec: number;
  cappedSec: number;
  wasCapped: boolean;
  efficiency: number;
  aetherEarned: number;
  cometsFound: number;
  cometAetherBonus: number;
  expeditionReady: boolean;
  welcomeBoostSec: number;
}

export interface ExpeditionRewardReport {
  expeditionName: string;
  aether: number;
  shards: number;
  relic: RelicDef | null;
  duplicateRelicShardBonus: number;
}

export interface CutsceneData {
  type: 'collapse' | 'ascension';
  rewardAmount: number;
  cycleNumber: number;
  completedChallengeName?: string;
  completedChallengeReward?: string;
}

export interface DerivedStats {
  aps: number;
  apsBase: number;
  clickPower: number;
  clickApsRatio: number;
  clickCritCooldownShaveSec: number;
  rhythmMaxMultiplier: number;
  rhythmDecayRate: number;
  critChance: number;
  critMultiplier: number;
  overdriveDurationSec: number;
  overdriveMultiplier: number;
  hawkingSurgeDurationSec: number;
  hawkingSurgeMultiplier: number;
  eclipseDurationSec: number;
  eclipseMultiplier: number;
  novaSecondsReward: number;
  riftSecondsReward: number;
  hasNovaAbility: boolean;
  hasEclipseAbility: boolean;
  hasRiftAbility: boolean;
  hasSovereignKeystone: boolean;
  buffDurationMult: number;
  comboGainPerClick: number;
  globalMultiplier: number;
  shardPassiveBonusPct: number;
  achievementMultiplier: number;
  relicMultiplier: number;
  skillMultiplier: number;
  essenceMultiplier: number;
  challengeGlobalMult: number;
  activeChallenge: ChallengeDef | null;
  challengeCostMult: number;
  challengeMaxUnitsPerBuilding: number | null;
  challengeDisablesPassiveBuffs: boolean;
  buildingOutputs: Record<
    string,
    { perUnit: number; total: number; milestoneMult: number; nextMilestone: number | null }
  >;
  costDiscountMult: number;
  offlineCapSec: number;
  offlineEfficiency: number;
  offlineCometChance: number;
  welcomeBoostSec: number;
  cometFreqMult: number;
  cometRewardMult: number;
  expeditionSpeedMult: number;
  autoBuyMaxTier: number; // 0 = none, 6 = first 6, 20 = all 20
  abilityCooldownMult: number;
  abilityPowerMult: number;
  pendingShards: number;
  nextShardAtAether: number;
  pendingEssence: number;
  nextEssenceAtShards: number;
  shardGainMult: number;
  essenceGainMult: number;
  keepClickUpgradesCount: number;
  totalBuildings: number;
  totalSkillRanks: number;
  offlineCountsForPrestige: boolean;
  solarisKeystone: boolean;
}
