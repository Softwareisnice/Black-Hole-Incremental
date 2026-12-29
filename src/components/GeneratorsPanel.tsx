import { Lock } from 'lucide-react';
import { BUILDINGS, MILESTONE_LEVELS } from '../game/content';
import { calculateBulkCost, calculateMaxAffordable } from '../game/engine';
import { formatMultiplier, formatNumber, formatRate } from '../lib/format';
import { DerivedStats, GameState, NumberFormatMode } from '../types/game';
import { BuildingIcon } from './BuildingIcon';

export type BuyMode = 1 | 10 | 25 | 'max';

interface GeneratorsPanelProps {
  state: GameState;
  derived: DerivedStats;
  buyMode: BuyMode;
  onBuyModeChange: (mode: BuyMode) => void;
  onBuyBuilding: (buildingId: string, quantity: number, cost: number) => void;
  onToggleAutoBuy: (buildingId: string) => void;
  numberFormat: NumberFormatMode;
}

const BUY_MODES: { value: BuyMode; label: string }[] = [
  { value: 1, label: '×1' },
  { value: 10, label: '×10' },
  { value: 25, label: '×25' },
  { value: 'max', label: 'Max' },
];

export function GeneratorsPanel({
  state,
  derived,
  buyMode,
  onBuyModeChange,
  onBuyBuilding,
  onToggleAutoBuy,
  numberFormat,
}: GeneratorsPanelProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#f4efe6]">
            Matter Sources
          </h2>
          <p className="text-xs text-[#98a4b8] mt-0.5">
            Milestones at 10, 25, 50, 100... double a source&apos;s Mass output.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 rounded-lg bg-[#0b0f17]/80 border border-white/10"
          role="group"
          aria-label="Select buy quantity"
        >
          {BUY_MODES.map((m) => (
            <button
              key={String(m.value)}
              type="button"
              onClick={() => onBuyModeChange(m.value)}
              className={`px-3 py-1.5 text-xs font-mono-num font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                buyMode === m.value
                  ? 'bg-[#d4a24c] text-[#0b0f17]'
                  : 'text-[#9aa4b5] hover:text-[#f4efe6]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Generator Rows */}
      <div className="space-y-2.5 overflow-y-auto pr-1">
        {BUILDINGS.map((b) => {
          const owned = state.buildings[b.id] || 0;
          const isUnlocked = state.lifetimeAether >= b.unlockAtAether || owned > 0;
          const out = derived.buildingOutputs[b.id];
          const maxCap = derived.challengeMaxUnitsPerBuilding;
          const atCap = maxCap !== null && owned >= maxCap;
          const remainingCap = maxCap !== null ? Math.max(0, maxCap - owned) : null;

          const qtyInfo =
            buyMode === 'max'
              ? calculateMaxAffordable(state.aether, b, owned, derived.costDiscountMult, maxCap)
              : (() => {
                  const qty =
                    remainingCap !== null ? Math.min(buyMode, remainingCap) : buyMode;
                  return {
                    count: qty,
                    cost: qty > 0 ? calculateBulkCost(b, owned, qty, derived.costDiscountMult) : 0,
                  };
                })();

          const canAfford = !atCap && qtyInfo.count > 0 && state.aether >= qtyInfo.cost;
          const sharePct =
            derived.apsBase > 0 && out.total > 0 ? (out.total / derived.apsBase) * 100 : 0;

          const autoUnlocked = b.tier <= derived.autoBuyMaxTier;
          const autoOn = Boolean(state.autoBuyEnabled[b.id]);

          // Milestone progress bar
          const prevMilestone =
            MILESTONE_LEVELS.filter((m) => m <= owned).slice(-1)[0] || 0;
          const nextMilestone = out.nextMilestone;
          const milestonePct = nextMilestone
            ? Math.min(100, ((owned - prevMilestone) / (nextMilestone - prevMilestone)) * 100)
            : 100;

          if (!isUnlocked) {
            return (
              <div
                key={b.id}
                className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg bg-[#111826]/60 border border-white/5 opacity-60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-[#647084] shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#98a4b8] truncate">
                      Locked Source {b.tier}
                    </div>
                    <div className="text-xs text-[#647084] font-mono-num">
                      Unlocks at {formatNumber(b.unlockAtAether, numberFormat)} Mass
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={b.id}
              className={`rounded-lg border transition-colors p-3.5 sm:p-4 ${
                canAfford
                  ? 'bg-[#131c2b]/95 border-[#d4a24c]/30 hover:border-[#d4a24c]/60'
                  : 'bg-[#101724]/85 border-white/8'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border ${
                      canAfford
                        ? 'bg-[#d4a24c]/15 border-[#d4a24c]/35 text-[#e8be6c]'
                        : 'bg-white/5 border-white/10 text-[#9aa4b5]'
                    }`}
                  >
                    <BuildingIcon icon={b.icon} className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-semibold text-[#f4efe6] truncate">
                        {b.name}
                      </h3>
                      <span className="font-mono-num text-xs text-[#e8be6c]">
                        {owned}×{maxCap !== null ? ` / ${maxCap}` : ''}
                      </span>
                      {out.milestoneMult > 1 && (
                        <span className="font-mono-num text-xs text-[#56b4d3]">
                          {formatMultiplier(out.milestoneMult)} Milestone
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#9aa4b5] mt-0.5 truncate">{b.shortDesc}</p>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1.5 text-xs font-mono-num text-[#9aa4b5]">
                      <span>
                        Each: <strong className="text-[#f4efe6] font-normal">{formatRate(out.perUnit, numberFormat)}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Total: <strong className="text-[#e8be6c] font-normal">{formatRate(out.total, numberFormat)}</strong>
                      </span>
                      {sharePct >= 0.5 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{sharePct.toFixed(1)}%</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {autoUnlocked && (
                    <button
                      type="button"
                      onClick={() => onToggleAutoBuy(b.id)}
                      title={autoOn ? 'Pause auto-buy' : 'Enable auto-buy'}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        autoOn
                          ? 'bg-[#56b4d3]/20 border-[#56b4d3]/60 text-[#86d5ec]'
                          : 'bg-white/5 border-white/10 text-[#9aa4b5] hover:text-[#f4efe6]'
                      }`}
                    >
                      Auto {autoOn ? 'On' : 'Off'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyBuilding(b.id, qtyInfo.count, qtyInfo.cost)}
                    className={`min-w-[112px] px-3.5 py-2 rounded-lg text-right transition-colors whitespace-nowrap shrink-0 ${
                      canAfford
                        ? 'bg-[#d4a24c] text-[#0b0f17] hover:bg-[#e8be6c]'
                        : 'bg-white/5 text-[#6f7a8e] border border-white/10'
                    }`}
                  >
                    <div className="text-[11px] font-semibold leading-tight">
                      {atCap
                        ? 'Cap Reached'
                        : buyMode === 'max'
                          ? qtyInfo.count > 0
                            ? `Buy (+${qtyInfo.count})`
                            : 'Buy (+1)'
                          : `Buy (+${qtyInfo.count})`}
                    </div>
                    <div className="font-mono-num text-xs font-semibold leading-tight mt-0.5">
                      {atCap ? `Max ${maxCap}` : formatNumber(qtyInfo.cost, numberFormat)}
                    </div>
                  </button>
                </div>
              </div>

              {/* Next Milestone Progress */}
              {nextMilestone && (
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="h-1 flex-1 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className="h-full bg-[#d4a24c]/70 transition-all duration-200"
                      style={{ width: `${milestonePct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num text-[#7e899c] whitespace-nowrap">
                    Next bonus at {nextMilestone}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
