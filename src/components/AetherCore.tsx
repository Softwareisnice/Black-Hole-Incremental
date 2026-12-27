import React, { useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Clock, Flame, Zap } from 'lucide-react';
import { PRESTIGE_BASE_AETHER } from '../game/engine';
import { formatMultiplier, formatNumber, formatPercent, formatRate } from '../lib/format';
import { DerivedStats, NumberFormatMode } from '../types/game';
import { BlackHoleCanvas, BlackHoleCanvasHandle } from './BlackHoleCanvas';

export interface AetherCoreHandle {
  triggerSupernova: () => void;
}

interface FloatingPop {
  id: number;
  x: number;
  y: number;
  text: string;
  isCrit: boolean;
}

export type ActiveAbilityId = 'pulse' | 'warp' | 'surge';

interface AetherCoreProps {
  aether: number;
  runAether: number;
  lifetimeAether: number;
  derived: DerivedStats;
  numberFormat: NumberFormatMode;
  comboFill: number;
  overdriveTimeLeft: number;
  cometBuffTimeLeft: number;
  welcomeBoostTimeLeft: number;
  timeWarpLeft: number;
  abilityCooldowns: Record<ActiveAbilityId, number>;
  abilityMaxCooldowns: Record<ActiveAbilityId, number>;
  particlesEnabled: boolean;
  prestigeCount: number;
  onCoreClick: (isCrit: boolean, gain: number) => void;
  onUseAbility: (id: ActiveAbilityId) => void;
  onOpenPrestige: () => void;
}

const STAGES = [
  { min: 0, label: 'Micro Singularity', unit: 'km', mult: 3, base: 1 },
  { min: 1_000, label: 'Stellar Black Hole', unit: 'km', mult: 8, base: 18 },
  { min: 100_000, label: 'Intermediate Black Hole', unit: 'K km', mult: 1.4, base: 0 },
  { min: 10_000_000, label: 'Supermassive Black Hole', unit: 'M km', mult: 0.6, base: 0 },
  { min: 10_000_000_000, label: 'Ultramassive Colossal', unit: 'B km', mult: 1.2, base: 0 },
  { min: 1_000_000_000_000, label: 'Quasar Engine', unit: 'B km', mult: 8, base: 0 },
  { min: 1e15, label: 'Galactic Devourer', unit: 'ly', mult: 0.04, base: 0 },
  { min: 1e18, label: 'Omega Singularity', unit: 'ly', mult: 2, base: 0 },
];

function getBlackHoleStage(lifetimeMass: number): {
  label: string;
  diameter: string;
  growth: number;
  nextLabel: string | null;
  stageProgress: number;
} {
  const safeMass = Math.max(0, lifetimeMass);
  const logMass = Math.log10(safeMass + 1);
  const growth = Math.min(1, logMass / 16.5);

  let idx = 0;
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (safeMass >= STAGES[i].min) {
      idx = i;
      break;
    }
  }

  const cur = STAGES[idx];
  const next = STAGES[idx + 1] || null;
  const curLog = cur.min > 0 ? Math.log10(cur.min) : 0;
  const nextLog = next ? Math.log10(next.min) : curLog + 3;
  const stageProgress = next
    ? Math.max(0, Math.min(100, ((logMass - curLog) / Math.max(0.5, nextLog - curLog)) * 100))
    : 100;

  let diameter = '1 km';
  if (idx === 0) diameter = `${Math.max(1, Math.round(1 + logMass * 3))} km`;
  else if (idx === 1) diameter = `${Math.round(18 + logMass * 8)} km`;
  else if (idx === 2) diameter = `${Math.round(Math.pow(10, logMass - 3) * 1.4).toLocaleString('en-US')} km`;
  else if (idx === 3) diameter = `${(Math.pow(10, logMass - 6) * 0.6).toFixed(1)}M km`;
  else if (idx === 4) diameter = `${Math.round(Math.pow(10, logMass - 9) * 1.2).toLocaleString('en-US')}B km`;
  else if (idx === 5) diameter = `${Math.round(Math.pow(10, logMass - 11) * 0.4).toLocaleString('en-US')}B km`;
  else if (idx === 6) diameter = `${(Math.pow(10, logMass - 15) * 0.4).toFixed(1)} ly`;
  else diameter = `${Math.round(Math.pow(10, logMass - 18) * 12).toLocaleString('en-US')} ly`;

  return {
    label: cur.label,
    diameter,
    growth,
    nextLabel: next?.label || null,
    stageProgress,
  };
}

export const AetherCore = forwardRef<AetherCoreHandle, AetherCoreProps>(function AetherCore(
  {
    aether,
    runAether,
    lifetimeAether,
    derived,
    numberFormat,
    comboFill,
    overdriveTimeLeft,
    cometBuffTimeLeft,
    welcomeBoostTimeLeft,
    timeWarpLeft,
    abilityCooldowns,
    abilityMaxCooldowns,
    particlesEnabled,
    prestigeCount,
    onCoreClick,
    onUseAbility,
    onOpenPrestige,
  },
  ref
) {
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const bhRef = useRef<BlackHoleCanvasHandle | null>(null);

  useImperativeHandle(ref, () => ({
    triggerSupernova() {
      bhRef.current?.triggerSupernova();
    },
  }));

  const stage = getBlackHoleStage(lifetimeAether);
  const isOverdrive = overdriveTimeLeft > 0;
  const isTimeWarp = timeWarpLeft > 0;
  const ringSize = 312;
  const ringRadius = 148;
  const circumference = 2 * Math.PI * ringRadius;
  const ringProgress = isOverdrive
    ? Math.min(1, overdriveTimeLeft / Math.max(1, derived.overdriveDurationSec))
    : Math.min(1, comboFill / 100);
  const strokeOffset = circumference * (1 - ringProgress);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    const isCrit = Math.random() < derived.critChance;
    const gain = derived.clickPower * (isCrit ? derived.critMultiplier : 1);

    bhRef.current?.triggerPulse(isCrit);
    onCoreClick(isCrit, gain);

    if (particlesEnabled) {
      const id = Date.now() + Math.random();
      const jitterX = (Math.random() - 0.5) * 28;
      const text = isCrit
        ? `×${derived.critMultiplier} +${formatNumber(gain, numberFormat)}`
        : `+${formatNumber(gain, numberFormat)}`;
      setPops((prev) => [...prev.slice(-14), { id, x: relX + jitterX, y: relY - 10, text, isCrit }]);
      window.setTimeout(() => {
        setPops((prev) => prev.filter((p) => p.id !== id));
      }, 920);
    }
  };

  const abilities: {
    id: ActiveAbilityId;
    label: string;
    effect: string;
    unlocked: boolean;
    unlockHint: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      id: 'pulse',
      label: 'Pulse',
      effect: `${Math.round(30 * derived.abilityPowerMult)}s Mass`,
      unlocked: true,
      unlockHint: '',
      icon: <Zap className="w-3.5 h-3.5" />,
      accent: '#f2be6b',
    },
    {
      id: 'warp',
      label: 'Warp',
      effect: '×3 · 15s',
      unlocked: lifetimeAether >= 200 || prestigeCount > 0,
      unlockHint: '200 Mass',
      icon: <Clock className="w-3.5 h-3.5" />,
      accent: '#59c0e6',
    },
    {
      id: 'surge',
      label: 'Surge',
      effect: 'Max Boost',
      unlocked: lifetimeAether >= 100_000 || prestigeCount > 0,
      unlockHint: '100K Mass',
      icon: <Flame className="w-3.5 h-3.5" />,
      accent: '#d97a54',
    },
  ];

  const firstCollapsePct = Math.min(100, (runAether / PRESTIGE_BASE_AETHER) * 100);

  return (
    <section className="flex flex-col items-center justify-center relative py-2 lg:py-3 select-none">
      {/* Primary Resource Readout */}
      <div className="text-center mb-3">
        <div className="text-xs tracking-wider uppercase text-[#98a4b8] mb-1">
          Mass Absorbed
        </div>
        <div className="font-mono-num text-4xl sm:text-5xl font-semibold text-[#f4efe6] tracking-tight leading-none">
          {formatNumber(aether, numberFormat)}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-[#98a4b8] font-mono-num">
          <span className="text-[#f2be6b] font-medium">
            {formatRate(derived.aps, numberFormat)}
          </span>
          <span aria-hidden="true" className="text-[#4b566b]">
            ·
          </span>
          <span>
            Click <strong className="text-[#f4efe6] font-medium">+{formatNumber(derived.clickPower, numberFormat)}</strong>
          </span>
          <span aria-hidden="true" className="text-[#4b566b]">
            ·
          </span>
          <span>
            Crit <strong className="text-[#f4efe6] font-medium">{formatPercent(derived.critChance)}</strong>
          </span>
        </div>
      </div>

      {/* Fixed-bounds Black Hole Arena */}
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: ringSize, height: ringSize }}
      >
        <svg
          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
          viewBox={`0 0 ${ringSize} ${ringSize}`}
          aria-hidden="true"
        >
          <circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={ringRadius}
            fill="none"
            stroke="rgba(224,159,69,0.14)"
            strokeWidth="4"
          />
          <circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={ringRadius}
            fill="none"
            stroke={isTimeWarp ? '#86e2ff' : isOverdrive ? '#f2be6b' : '#59c0e6'}
            strokeWidth={isOverdrive || isTimeWarp ? '5.5' : '4'}
            strokeDasharray={circumference}
            strokeDashoffset={strokeOffset}
            strokeLinecap="round"
            className="transition-[stroke-dashoffset] duration-150"
          />
        </svg>

        <button
          type="button"
          onClick={handleClick}
          aria-label="Click the black hole to absorb mass"
          className="relative w-[274px] h-[274px] rounded-full flex items-center justify-center overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f2be6b] active:scale-[0.985] transition-transform duration-100"
        >
          <BlackHoleCanvas
            ref={bhRef}
            growth={stage.growth}
            isBoosted={isOverdrive}
            hasCometBuff={cometBuffTimeLeft > 0}
            isTimeWarp={isTimeWarp}
            size={274}
            particlesEnabled={particlesEnabled}
          />
        </button>

        {pops.map((p) => (
          <div
            key={p.id}
            style={{ left: `${p.x}px`, top: `${p.y}px` }}
            className={`animate-float-up absolute z-20 font-mono-num font-semibold whitespace-nowrap ${
              p.isCrit
                ? 'text-lg text-[#ffe5a3] drop-shadow-[0_2px_10px_rgba(242,190,107,0.85)]'
                : 'text-base text-[#f4efe6] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]'
            }`}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Black Hole Stage & Evolution Progress */}
      <div className="mt-2.5 text-center w-full max-w-[290px]">
        <div className="font-display text-sm font-semibold text-[#f2be6b] tracking-wide">
          {stage.label}
        </div>
        <div className="text-xs font-mono-num text-[#98a4b8] mt-0.5">
          Event horizon: <strong className="text-[#f4efe6] font-normal">{stage.diameter}</strong>
        </div>
        {stage.nextLabel && (
          <div className="mt-2">
            <div className="h-1 w-full rounded-full bg-white/8 overflow-hidden">
              <div
                className="h-full bg-[#e09f45]/75 transition-all duration-300"
                style={{ width: `${stage.stageProgress}%` }}
              />
            </div>
            <div className="text-[10px] text-[#7e8b9f] mt-1">
              Next stage: {stage.nextLabel}
            </div>
          </div>
        )}
      </div>

      {/* Active Event Horizon Abilities */}
      <div className="mt-4 w-full max-w-[320px] grid grid-cols-3 gap-2">
        {abilities.map((ab) => {
          const cd = abilityCooldowns[ab.id];
          const maxCd = Math.max(1, abilityMaxCooldowns[ab.id]);
          const ready = ab.unlocked && cd <= 0;
          const pct = ab.unlocked && cd > 0 ? Math.min(100, (cd / maxCd) * 100) : 0;

          return (
            <button
              key={ab.id}
              type="button"
              disabled={!ready}
              onClick={() => onUseAbility(ab.id)}
              className={`relative overflow-hidden rounded-lg px-2 py-2 border text-center transition-colors ${
                !ab.unlocked
                  ? 'bg-[#0c111d]/70 border-white/6 text-[#5f6b80] cursor-not-allowed'
                  : ready
                    ? 'bg-[#141f32] border-white/20 hover:border-[#e09f45]/70 text-[#f4efe6] cursor-pointer'
                    : 'bg-[#0c1220] border-white/10 text-[#8692a6] cursor-wait'
              }`}
            >
              {pct > 0 && (
                <div
                  className="absolute inset-0 bg-white/8 origin-bottom pointer-events-none"
                  style={{ transform: `scaleY(${pct / 100})` }}
                />
              )}
              <div className="relative z-10 flex flex-col items-center gap-0.5">
                <div className="flex items-center gap-1 text-xs font-semibold" style={{ color: ready ? ab.accent : undefined }}>
                  {ab.icon}
                  <span>{ab.label}</span>
                </div>
                <div className="text-[10px] font-mono-num opacity-85 whitespace-nowrap">
                  {!ab.unlocked
                    ? ab.unlockHint
                    : cd > 0
                      ? `${Math.ceil(cd)}s`
                      : ab.effect}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Auto-Boost Bar */}
      <div className="mt-4 w-full max-w-[320px] flex flex-col items-center gap-2">
        {isOverdrive ? (
          <div className="w-full text-center py-2 px-4 rounded-lg bg-[#e09f45]/15 border border-[#e09f45]/50">
            <div className="text-xs font-semibold text-[#f2be6b]">
              Accretion Boost Active · {formatMultiplier(derived.overdriveMultiplier)}
            </div>
            <div className="font-mono-num text-xs font-semibold text-[#f4efe6] mt-0.5">
              {Math.ceil(overdriveTimeLeft)}s remaining
            </div>
          </div>
        ) : (
          <div className="w-full">
            <div className="flex items-center justify-between text-xs text-[#98a4b8] mb-1.5">
              <span>Auto-Boost ({formatMultiplier(derived.overdriveMultiplier)})</span>
              <span className="font-mono-num text-[#59c0e6]">{Math.floor(comboFill)}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#59c0e6] transition-all duration-150"
                style={{ width: `${Math.min(100, comboFill)}%` }}
              />
            </div>
          </div>
        )}

        {(cometBuffTimeLeft > 0 || welcomeBoostTimeLeft > 0 || timeWarpLeft > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono-num text-[#59c0e6]">
            {timeWarpLeft > 0 && (
              <span className="text-[#86e2ff]">Time Warp ×3 · {Math.ceil(timeWarpLeft)}s</span>
            )}
            {cometBuffTimeLeft > 0 && (
              <span>Comet Surge ×3 · {Math.ceil(cometBuffTimeLeft)}s</span>
            )}
            {welcomeBoostTimeLeft > 0 && (
              <span>Welcome Back ×2 · {Math.ceil(welcomeBoostTimeLeft)}s</span>
            )}
          </div>
        )}
      </div>

      {/* Compact Key Multipliers */}
      <div className="mt-4 pt-3.5 border-t border-white/10 w-full max-w-[320px] text-center text-xs text-[#98a4b8] flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span>
          Bonus <strong className="font-mono-num text-[#f4efe6]">{formatMultiplier(derived.globalMultiplier)}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Offline <strong className="font-mono-num text-[#59c0e6]">{formatPercent(derived.offlineEfficiency)}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Sources <strong className="font-mono-num text-[#f4efe6]">{derived.totalBuildings}</strong>
        </span>
      </div>

      {/* First Collapse Progress Hint */}
      {prestigeCount === 0 && derived.pendingShards === 0 && (
        <button
          type="button"
          onClick={onOpenPrestige}
          className="mt-3 w-full max-w-[320px] text-left rounded-lg bg-[#0d1424]/80 border border-white/8 hover:border-[#e09f45]/40 px-3 py-2 transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] text-[#98a4b8] mb-1">
            <span>First Collapse (Star Map)</span>
            <span className="font-mono-num text-[#f2be6b]">{firstCollapsePct.toFixed(1)}%</span>
          </div>
          <div className="h-1 w-full rounded-full bg-white/8 overflow-hidden">
            <div
              className="h-full bg-[#e09f45] transition-all duration-200"
              style={{ width: `${firstCollapsePct}%` }}
            />
          </div>
        </button>
      )}
    </section>
  );
});
