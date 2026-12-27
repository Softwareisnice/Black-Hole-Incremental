import { useMemo, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { UPGRADES } from '../game/content';
import { formatNumber } from '../lib/format';
import { GameState, NumberFormatMode, UpgradeCategory } from '../types/game';

interface UpgradesPanelProps {
  state: GameState;
  numberFormat: NumberFormatMode;
  onBuyUpgrade: (upgradeId: string) => void;
  onBuyAllAffordable: () => void;
}

const CATEGORIES: { id: 'alle' | UpgradeCategory; label: string }[] = [
  { id: 'alle', label: 'All' },
  { id: 'klick', label: 'Click' },
  { id: 'werk', label: 'Sources' },
  { id: 'synergie', label: 'Synergy' },
  { id: 'global', label: 'Global' },
];

const CAT_LABEL: Record<UpgradeCategory, string> = {
  klick: 'Click',
  werk: 'Source',
  synergie: 'Synergy',
  global: 'Global',
};

export function UpgradesPanel({
  state,
  numberFormat,
  onBuyUpgrade,
  onBuyAllAffordable,
}: UpgradesPanelProps) {
  const [filter, setFilter] = useState<'alle' | UpgradeCategory>('alle');
  const [showOwned, setShowOwned] = useState(false);

  const ownedSet = useMemo(() => new Set(state.upgrades), [state.upgrades]);

  const { visible, affordableCount, totalUnlocked } = useMemo(() => {
    const filtered = UPGRADES.filter((u) => filter === 'alle' || u.category === filter);
    const unlockedNotOwned = UPGRADES.filter((u) => !ownedSet.has(u.id) && u.isUnlocked(state));
    const affordable = unlockedNotOwned.filter((u) => state.aether >= u.cost);

    const list = filtered
      .filter((u) => (showOwned ? ownedSet.has(u.id) : !ownedSet.has(u.id)))
      .sort((a, b) => {
        const aUnl = a.isUnlocked(state) ? 0 : 1;
        const bUnl = b.isUnlocked(state) ? 0 : 1;
        if (aUnl !== bUnl) return aUnl - bUnl;
        return a.cost - b.cost;
      });

    return {
      visible: list,
      affordableCount: affordable.length,
      totalUnlocked: unlockedNotOwned.length,
    };
  }, [filter, ownedSet, showOwned, state]);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6]">
            Upgrades
          </h2>
          <p className="text-sm text-[#9aa4b5] mt-1">
            Owned: <span className="font-mono-num text-[#e8be6c]">{state.upgrades.length}</span> /{' '}
            <span className="font-mono-num">{UPGRADES.length}</span>
            <span aria-hidden="true" className="mx-2 text-[#4f596b]">·</span>
            Available: <span className="font-mono-num text-[#f4efe6]">{totalUnlocked}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!showOwned && affordableCount > 0 && (
            <button
              type="button"
              onClick={onBuyAllAffordable}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#d4a24c] text-[#0b0f17] hover:bg-[#e8be6c] transition-colors whitespace-nowrap shrink-0"
            >
              Buy All Affordable ({affordableCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowOwned((v) => !v)}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#131c2b] border border-white/12 text-[#f4efe6] hover:border-[#d4a24c]/50 transition-colors whitespace-nowrap shrink-0"
          >
            {showOwned ? 'Show Open' : 'Show Owned'}
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b0f17]/80 border border-white/10 w-fit mb-6 overflow-x-auto max-w-full">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === c.id
                ? 'bg-[#d4a24c] text-[#0b0f17]'
                : 'text-[#9aa4b5] hover:text-[#f4efe6]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl bg-[#111826]/70 border border-white/8 p-10 text-center text-sm text-[#9aa4b5]">
          {showOwned
            ? 'No upgrades purchased in this category yet.'
            : 'All currently unlocked upgrades in this category have been purchased.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((u) => {
            const owned = ownedSet.has(u.id);
            const unlocked = u.isUnlocked(state);
            const canAfford = !owned && unlocked && state.aether >= u.cost;

            return (
              <div
                key={u.id}
                className={`rounded-xl p-5 border flex flex-col justify-between transition-colors ${
                  owned
                    ? 'bg-[#111826]/65 border-[#56b4d3]/25'
                    : canAfford
                      ? 'bg-[#141e2f] border-[#d4a24c]/45 hover:border-[#d4a24c]/80'
                      : unlocked
                        ? 'bg-[#111826]/90 border-white/10'
                        : 'bg-[#0e141f]/75 border-white/5 opacity-65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#9aa4b5] mb-2">
                    <span>{CAT_LABEL[u.category]}</span>
                    {owned ? (
                      <span className="inline-flex items-center gap-1 text-[#56b4d3]">
                        <Check className="w-3.5 h-3.5" /> Owned
                      </span>
                    ) : !unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[#6f7a8e]">
                        <Lock className="w-3 h-3" /> {u.requirementLabel}
                      </span>
                    ) : (
                      <span className="font-mono-num text-[#9aa4b5]">{u.requirementLabel}</span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-[#f4efe6] mb-1.5">{u.name}</h3>
                  <p className="text-xs text-[#9aa4b5] leading-relaxed">{u.description}</p>
                  {u.retainOnPrestigeRank && !owned && (
                    <p className="text-[11px] text-[#56b4d3] mt-2">
                      Kept across Collapse with Star Map node &ldquo;Retained Memory {u.retainOnPrestigeRank}&rdquo;.
                    </p>
                  )}
                </div>

                {!owned && (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(u.id)}
                    className={`mt-4 w-full py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
                      canAfford
                        ? 'bg-[#d4a24c] text-[#0b0f17] hover:bg-[#e8be6c]'
                        : 'bg-white/5 text-[#6f7a8e] border border-white/10'
                    }`}
                  >
                    <span>{unlocked ? 'Buy' : 'Locked'}</span>
                    <span className="font-mono-num">{formatNumber(u.cost, numberFormat)} Mass</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
