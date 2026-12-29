import { Award, Check } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/content';
import { formatDuration, formatMultiplier, formatNumber, formatPercent } from '../lib/format';
import { DerivedStats, GameState, NumberFormatMode } from '../types/game';

interface AchievementsPanelProps {
  state: GameState;
  derived: DerivedStats;
  numberFormat: NumberFormatMode;
}

export function AchievementsPanel({ state, derived, numberFormat }: AchievementsPanelProps) {
  const ownedSet = new Set(state.achievements);

  return (
    <div className="max-w-6xl mx-auto space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6]">
            Achievements &amp; Stats
          </h2>
          <p className="text-sm text-[#98a4b8] mt-1">
            Each unlocked achievement permanently boosts Mass gain by +5%.
          </p>
        </div>

        <div className="text-sm font-mono-num text-[#e8be6c]">
          {state.achievements.length} / {ACHIEVEMENTS.length} · Bonus {formatMultiplier(derived.achievementMultiplier)}
        </div>
      </div>

      {/* Achievements Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = ownedSet.has(ach.id);
          return (
            <div
              key={ach.id}
              className={`rounded-xl p-4 border transition-colors ${
                unlocked
                  ? 'bg-[#131c2b]/95 border-[#d4a24c]/35'
                  : 'bg-[#0e141f]/75 border-white/6 opacity-65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#f4efe6]">{ach.name}</h3>
                {unlocked ? (
                  <Check className="w-4 h-4 text-[#e8be6c] shrink-0" />
                ) : (
                  <Award className="w-4 h-4 text-[#535e72] shrink-0" />
                )}
              </div>
              <p className="text-xs text-[#9aa4b5] mt-1.5">{ach.description}</p>
            </div>
          );
        })}
      </div>

      {/* Lifetime Stats Table */}
      <section className="rounded-xl bg-[#0e1522]/90 border border-white/10 p-6">
        <h3 className="font-display text-lg font-semibold text-[#f4efe6] mb-4">
          Black Hole Stats
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-5 text-sm">
          <div>
            <div className="text-xs text-[#7e899c]">Lifetime Mass</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {formatNumber(state.lifetimeAether, numberFormat)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Run Mass</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {formatNumber(state.runAether, numberFormat)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Gained Offline</div>
            <div className="font-mono-num text-[#59c0e6] font-medium mt-0.5">
              {formatNumber(state.offlineTotalAether, numberFormat)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Active Playtime</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {formatDuration(state.totalPlayTimeSec)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Manual Clicks</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {formatNumber(state.totalClicks, numberFormat)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Comets Caught</div>
            <div className="font-mono-num text-[#f2be6b] font-medium mt-0.5">
              {state.goldenStarsClicked}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Collapses / Ascensions</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {state.prestigeCount} / {state.ascensionCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Offline Cap / Efficiency</div>
            <div className="font-mono-num text-[#59c0e6] font-medium mt-0.5">
              {Math.round(derived.offlineCapSec / 3600)}h · {formatPercent(derived.offlineEfficiency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Matter Sources</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {derived.totalBuildings}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Skill Tree Ranks</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {derived.totalSkillRanks}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Expeditions Done</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {state.expeditionsCompleted}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Artifacts Found</div>
            <div className="font-mono-num text-[#f2be6b] font-medium mt-0.5">
              {state.relics.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Critical Clicks</div>
            <div className="font-mono-num text-[#ffe5a3] font-medium mt-0.5">
              {formatNumber(state.totalCrits, numberFormat)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Highest Single Click</div>
            <div className="font-mono-num text-[#f2be6b] font-medium mt-0.5">
              {formatNumber(state.highestClickGain, numberFormat)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Click Share of Mass/s</div>
            <div className="font-mono-num text-[#59c0e6] font-medium mt-0.5">
              {(derived.clickApsRatio * 100).toFixed(1)}% / click
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7e899c]">Challenges Completed</div>
            <div className="font-mono-num text-[#f4efe6] font-medium mt-0.5">
              {state.completedChallenges.length} / 5
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
