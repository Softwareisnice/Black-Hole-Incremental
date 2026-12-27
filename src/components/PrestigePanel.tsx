import { useState } from 'react';
import { ArrowUpRight, RotateCcw, Sparkles } from 'lucide-react';
import { ASCENSION_BASE_SHARDS, PRESTIGE_BASE_AETHER } from '../game/engine';
import { assetUrl } from '../lib/assetUrl';
import { formatMultiplier, formatNumber, formatPercent } from '../lib/format';
import { DerivedStats, GameState, NumberFormatMode } from '../types/game';

interface PrestigePanelProps {
  state: GameState;
  derived: DerivedStats;
  numberFormat: NumberFormatMode;
  onPrestige: () => void;
  onAscend: () => void;
  onOpenSkillTree: () => void;
}

export function PrestigePanel({
  state,
  derived,
  numberFormat,
  onPrestige,
  onAscend,
  onOpenSkillTree,
}: PrestigePanelProps) {
  const [confirmPrestige, setConfirmPrestige] = useState(false);
  const [confirmAscend, setConfirmAscend] = useState(false);

  const canPrestige = derived.pendingShards > 0;
  const canAscend = derived.pendingEssence > 0;

  const prestigeProgress = canPrestige
    ? Math.min(100, (state.runAether / derived.nextShardAtAether) * 100)
    : Math.min(100, (state.runAether / PRESTIGE_BASE_AETHER) * 100);

  const ascensionProgress = canAscend
    ? Math.min(100, (state.totalShards / derived.nextEssenceAtShards) * 100)
    : Math.min(100, (state.totalShards / ASCENSION_BASE_SHARDS) * 100);

  const currentShardBonusPct = state.shards * derived.shardPassiveBonusPct;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6]">
          Collapse &amp; Ascend
        </h2>
        <p className="text-sm text-[#98a4b8] mt-1">
          Trigger a gravitational collapse to earn permanent Singularity Cores and Quasar Essence.
        </p>
      </div>

      {/* Tier 1: Prestige */}
      <section className="rounded-2xl bg-[#101726]/95 border border-[#e09f45]/30 overflow-hidden grid grid-cols-1 md:grid-cols-[240px_1fr]">
        <div className="relative bg-[#05070e] flex items-center justify-center p-6 min-h-[220px]">
          <img
            src={assetUrl('src/assets/images/singularity_relic_1798382583304.jpg')}
            alt="Glowing singularity core with gravitational lensing"
            referrerPolicy="no-referrer"
            className="w-48 h-48 object-contain"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98a4b8] mb-2">
              <span className="text-[#f2be6b] font-medium">Tier 1 · Singularity Cores</span>
              <span className="font-mono-num">
                Collapses: {state.prestigeCount}
              </span>
            </div>

            <h3 className="font-display text-2xl font-semibold text-[#f4efe6] mb-2">
              Trigger Collapse
            </h3>

            <p className="text-sm text-[#98a4b8] leading-relaxed mb-5">
              Each unspent Singularity Core permanently boosts your Mass gain by{' '}
              <strong className="text-[#f4efe6] font-mono-num">
                +{Math.round(derived.shardPassiveBonusPct * 100)}%
              </strong>
              . Currently active:{' '}
              <strong className="text-[#f2be6b] font-mono-num">
                {formatPercent(currentShardBonusPct, true)}
              </strong>{' '}
              from {formatNumber(state.shards, numberFormat)} Cores.
            </p>

            {/* Pending Reward & Progress */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div className="rounded-lg bg-[#0b0f17]/70 border border-white/8 p-4">
                <div className="text-xs text-[#9aa4b5]">You will gain</div>
                <div className="font-mono-num text-2xl font-semibold text-[#e8be6c] mt-1">
                  +{formatNumber(derived.pendingShards, numberFormat)}
                </div>
                <div className="text-[11px] text-[#7e899c] mt-0.5">
                  Multiplier: {formatMultiplier(derived.shardGainMult)}
                </div>
              </div>

              <div className="rounded-lg bg-[#05070e]/70 border border-white/8 p-4">
                <div className="text-xs text-[#98a4b8]">Next Core at</div>
                <div className="font-mono-num text-lg font-semibold text-[#f4efe6] mt-1">
                  {formatNumber(canPrestige ? derived.nextShardAtAether : PRESTIGE_BASE_AETHER, numberFormat)} Mass
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mt-2.5">
                  <div
                    className="h-full bg-[#e09f45] transition-all duration-200"
                    style={{ width: `${prestigeProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Reset vs Keep */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#98a4b8] mb-6">
              <div>
                <div className="text-[#d97a54] font-medium mb-1">Resets</div>
                <p>Current Mass, Run Mass, Matter Sources, and Upgrades (except protected click tiers).</p>
              </div>
              <div>
                <div className="text-[#59c0e6] font-medium mb-1">Kept Forever</div>
                <p>Singularity Cores, Skill Tree, Quasar Essence, Artifacts, Achievements, and active expedition.</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!confirmPrestige ? (
              <button
                type="button"
                disabled={!canPrestige}
                onClick={() => setConfirmPrestige(true)}
                className={`px-6 py-3 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                  canPrestige
                    ? 'bg-[#d4a24c] text-[#0b0f17] hover:bg-[#e8be6c]'
                    : 'bg-white/5 text-[#6f7a8e] border border-white/10'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                {canPrestige
                  ? `Collapse (+${formatNumber(derived.pendingShards, numberFormat)} Cores)`
                  : `Requires ${formatNumber(PRESTIGE_BASE_AETHER, numberFormat)} Run Mass`}
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onPrestige();
                    setConfirmPrestige(false);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#d97a54] text-[#05070e] text-sm font-semibold hover:brightness-110 transition-all"
                >
                  Confirm Collapse
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmPrestige(false)}
                  className="px-4 py-2.5 rounded-lg bg-white/5 border border-white/15 text-sm text-[#f4efe6] hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenSkillTree}
              className="px-4 py-3 rounded-lg bg-[#192437] border border-white/12 text-sm text-[#f4efe6] hover:border-[#e09f45]/50 inline-flex items-center gap-1.5 transition-colors"
            >
              Open Star Map <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Tier 2: Ascension */}
      <section className="rounded-2xl bg-[#0e1522]/95 border border-[#59c0e6]/25 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98a4b8] mb-2">
          <span className="text-[#59c0e6] font-medium inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Tier 2 · Quasar Essence
          </span>
          <span className="font-mono-num">
            Ascensions: {state.ascensionCount} · Active: {formatNumber(state.essence, numberFormat)} Essence
          </span>
        </div>

        <h3 className="font-display text-2xl font-semibold text-[#f4efe6] mb-2">
          Quasar Birth
        </h3>
        <p className="text-sm text-[#98a4b8] leading-relaxed mb-5 max-w-3xl">
          Resets Matter Sources, Upgrades, Singularity Cores, and Skill Tree. In return, each{' '}
          <strong className="text-[#f4efe6]">Quasar Essence</strong> permanently grants{' '}
          <strong className="text-[#59c0e6] font-mono-num">+50% Mass gain</strong> and{' '}
          <strong className="text-[#f2be6b] font-mono-num">+45% more Singularity Cores</strong>.
          Artifacts, Achievements, and Lifetime Mass are kept forever.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div className="rounded-lg bg-[#05070e]/70 border border-white/8 p-4">
            <div className="text-xs text-[#98a4b8]">Essence on Ascend</div>
            <div className="font-mono-num text-2xl font-semibold text-[#59c0e6] mt-1">
              +{formatNumber(derived.pendingEssence, numberFormat)} Essence
            </div>
            <div className="text-[11px] text-[#7e899c] mt-0.5">
              Current Essence bonus: {formatMultiplier(derived.essenceMultiplier)}
            </div>
          </div>

          <div className="rounded-lg bg-[#05070e]/70 border border-white/8 p-4">
            <div className="text-xs text-[#98a4b8]">Next Essence at</div>
            <div className="font-mono-num text-lg font-semibold text-[#f4efe6] mt-1">
              {formatNumber(canAscend ? derived.nextEssenceAtShards : ASCENSION_BASE_SHARDS, numberFormat)} total Cores
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mt-2.5">
              <div
                className="h-full bg-[#59c0e6] transition-all duration-200"
                style={{ width: `${ascensionProgress}%` }}
              />
            </div>
          </div>
        </div>

        {!confirmAscend ? (
          <button
            type="button"
            disabled={!canAscend}
            onClick={() => setConfirmAscend(true)}
            className={`px-6 py-3 rounded-lg text-sm font-semibold transition-colors ${
              canAscend
                ? 'bg-[#59c0e6] text-[#05070e] hover:brightness-110'
                : 'bg-white/5 text-[#6f7a8e] border border-white/10'
            }`}
          >
            {canAscend
              ? `Ascend (+${formatNumber(derived.pendingEssence, numberFormat)} Essence)`
              : `Requires ${ASCENSION_BASE_SHARDS} total Singularity Cores (${state.totalShards}/${ASCENSION_BASE_SHARDS})`}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onAscend();
                setConfirmAscend(false);
              }}
              className="px-5 py-2.5 rounded-lg bg-[#56b4d3] text-[#0b0f17] text-sm font-semibold hover:brightness-110 transition-all"
            >
              Confirm Ascension
            </button>
            <button
              type="button"
              onClick={() => setConfirmAscend(false)}
              className="px-4 py-2.5 rounded-lg bg-white/5 border border-white/15 text-sm text-[#f4efe6] hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
