import { Compass, Gift, Lock } from 'lucide-react';
import { EXPEDITIONS, RELICS } from '../game/content';
import { formatDuration, formatNumber, formatPercent } from '../lib/format';
import { DerivedStats, ExpeditionDef, GameState, NumberFormatMode, RelicRarity } from '../types/game';

interface ExpeditionsPanelProps {
  state: GameState;
  derived: DerivedStats;
  nowMs: number;
  numberFormat: NumberFormatMode;
  onStartExpedition: (exp: ExpeditionDef) => void;
  onClaimExpedition: () => void;
}

const RARITY_COLOR: Record<RelicRarity, string> = {
  gewöhnlich: '#9aa4b5',
  selten: '#56b4d3',
  episch: '#d9845b',
  legendär: '#e8be6c',
};

const RARITY_LABEL: Record<RelicRarity, string> = {
  gewöhnlich: 'Common',
  selten: 'Rare',
  episch: 'Epic',
  legendär: 'Legendary',
};

export function ExpeditionsPanel({
  state,
  derived,
  nowMs,
  numberFormat,
  onStartExpedition,
  onClaimExpedition,
}: ExpeditionsPanelProps) {
  const active = state.expedition;
  const activeDef = active ? EXPEDITIONS.find((e) => e.id === active.id) : null;
  const activeElapsedSec = active ? Math.max(0, (nowMs - active.startedAtMs) / 1000) : 0;
  const activeRemainSec = active ? Math.max(0, active.durationSec - activeElapsedSec) : 0;
  const activePct = active ? Math.min(100, (activeElapsedSec / Math.max(1, active.durationSec)) * 100) : 0;
  const activeReady = active !== null && activeRemainSec <= 0;

  return (
    <div className="max-w-6xl mx-auto space-y-10">
      {/* Header */}
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6]">
          Expeditions &amp; Artifacts
        </h2>
        <p className="text-sm text-[#98a4b8] mt-1">
          Send probes into distant sectors — flight timers continue automatically while you are offline.
        </p>
      </div>

      {/* Active Expedition Banner */}
      {active && activeDef && (
        <section
          className={`rounded-xl p-6 border ${
            activeReady
              ? 'bg-[#d4a24c]/12 border-[#d4a24c]/55'
              : 'bg-[#121b2b] border-[#56b4d3]/35'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#56b4d3] mb-1">
                {activeReady ? 'Ready to Claim' : 'Active Expedition'}
              </div>
              <h3 className="font-display text-xl font-semibold text-[#f4efe6]">
                {activeDef.name}
              </h3>
              <p className="text-xs text-[#9aa4b5] mt-1 font-mono-num">
                {activeReady
                  ? 'Your probe has returned with recovered finds.'
                  : `Remaining: ${formatDuration(activeRemainSec)} (${Math.floor(activePct)}%)`}
              </p>
            </div>

            {activeReady && (
              <button
                type="button"
                onClick={onClaimExpedition}
                className="px-5 py-3 rounded-lg bg-[#d4a24c] text-[#0b0f17] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#e8be6c] transition-colors"
              >
                <Gift className="w-4 h-4" />
                Claim Reward
              </button>
            )}
          </div>

          <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-4">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${activePct}%`,
                backgroundColor: activeReady ? '#e8be6c' : '#56b4d3',
              }}
            />
          </div>
        </section>
      )}

      {/* Expedition Cards */}
      <section>
        <h3 className="text-sm font-semibold text-[#f4efe6] mb-3">
          Available Routes
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXPEDITIONS.map((exp) => {
            const actualDurationSec = Math.max(60, Math.round(exp.durationSec * derived.expeditionSpeedMult));
            const estAether = Math.max(exp.minAetherReward, Math.round(derived.apsBase * exp.aetherSecondsReward));
            const disabled = active !== null;

            return (
              <div
                key={exp.id}
                className="rounded-xl bg-[#111826]/95 border border-white/10 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span style={{ color: exp.color }} className="font-medium inline-flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5" />
                      Duration: {formatDuration(actualDurationSec)}
                    </span>
                    <span className="text-[#9aa4b5]">
                      Min. Rarity: <strong style={{ color: RARITY_COLOR[exp.minRarity] }}>{RARITY_LABEL[exp.minRarity]}</strong>
                    </span>
                  </div>

                  <h4 className="font-display text-lg font-semibold text-[#f4efe6] mb-1.5">
                    {exp.name}
                  </h4>
                  <p className="text-xs text-[#9aa4b5] leading-relaxed mb-4">
                    {exp.description}
                  </p>

                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono-num text-[#98a4b8] mb-5">
                    <span>Mass: <strong className="text-[#f4efe6]">~{formatNumber(estAether, numberFormat)}</strong></span>
                    <span aria-hidden="true">·</span>
                    <span>Cores: <strong className="text-[#f2be6b]">{formatPercent(exp.shardChance)}</strong></span>
                    <span aria-hidden="true">·</span>
                    <span>Artifact: <strong className="text-[#59c0e6]">{formatPercent(Math.min(1, exp.relicChance * (1 + (state.skills.alc_relic || 0) * 0.25)))}</strong></span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onStartExpedition(exp)}
                  className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors ${
                    disabled
                      ? 'bg-white/5 text-[#6f7a8e] border border-white/10'
                      : 'bg-[#1a263b] border border-[#d4a24c]/40 text-[#f4efe6] hover:bg-[#d4a24c] hover:text-[#0b0f17]'
                  }`}
                >
                  {disabled ? 'An expedition is already running' : 'Start Expedition'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Relic Collection */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#f4efe6]">
            Artifact Collection
          </h3>
          <span className="text-xs font-mono-num text-[#98a4b8]">
            Discovered: <strong className="text-[#f2be6b]">{state.relics.length}</strong> / {RELICS.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {RELICS.map((rel) => {
            const owned = state.relics.includes(rel.id);
            const rColor = RARITY_COLOR[rel.rarity];
            return (
              <div
                key={rel.id}
                className={`rounded-xl p-4 border ${
                  owned
                    ? 'bg-[#101726]/95 border-white/15'
                    : 'bg-[#0b101a]/65 border-white/5 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span style={{ color: rColor }} className="font-medium">
                    {RARITY_LABEL[rel.rarity]}
                  </span>
                  {!owned && <Lock className="w-3.5 h-3.5 text-[#647084]" />}
                </div>
                <div className="text-sm font-semibold text-[#f4efe6]">
                  {owned ? rel.name : 'Undiscovered Artifact'}
                </div>
                <div className="text-xs text-[#98a4b8] mt-1">
                  {owned ? rel.description : 'Found on deep-space expeditions.'}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
