import React, { useMemo, useRef, useState } from 'react';
import { Lock, Maximize2, Minus, Plus, Sparkles } from 'lucide-react';
import { SKILLS } from '../game/content';
import { getSkillCost, getSkillRank, isSkillUnlocked } from '../game/engine';
import { assetUrl } from '../lib/assetUrl';
import { formatNumber } from '../lib/format';
import { GameState, NumberFormatMode, SkillBranch, SkillNodeDef } from '../types/game';

interface SkillTreeViewProps {
  state: GameState;
  numberFormat: NumberFormatMode;
  onUnlockSkill: (skillId: string) => void;
}

const BRANCH_META: Record<SkillBranch, { label: string; color: string; glow: string }> = {
  origin: { label: 'Center', color: '#f4efe6', glow: 'rgba(244,239,230,0.5)' },
  kinetik: { label: 'Gravity', color: '#e09f45', glow: 'rgba(224,159,69,0.55)' },
  industrie: { label: 'Accretion', color: '#d97a54', glow: 'rgba(217,122,84,0.55)' },
  chronos: { label: 'Time Dilation', color: '#59c0e6', glow: 'rgba(89,192,230,0.55)' },
  alchemie: { label: 'Singularity', color: '#e6c3b5', glow: 'rgba(230,195,181,0.55)' },
  faehigkeiten: { label: 'Abilities', color: '#c49bff', glow: 'rgba(196,155,255,0.6)' },
};

export function SkillTreeView({ state, numberFormat, onUnlockSkill }: SkillTreeViewProps) {
  const [selectedId, setSelectedId] = useState<string>('kin_pulse');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const skillMap = useMemo(() => new Map(SKILLS.map((s) => [s.id, s])), []);
  const selectedSkill: SkillNodeDef = skillMap.get(selectedId) || SKILLS[0];

  const selRank = getSkillRank(state, selectedSkill.id);
  const selUnlocked = isSkillUnlocked(state, selectedSkill);
  const selIsMax = selRank >= selectedSkill.maxRank;
  const selCost = selIsMax ? 0 : getSkillCost(selectedSkill, selRank);
  const selUsesEssence = selectedSkill.currency === 'essence';
  const selCurrencyBalance = selUsesEssence ? state.essence : state.shards;
  const canAfford = selUnlocked && !selIsMax && selCurrencyBalance >= selCost;

  const totalRanks = useMemo(
    () => Object.values(state.skills).reduce((sum, r) => sum + r, 0),
    [state.skills]
  );
  const maxTotalRanks = useMemo(
    () => SKILLS.reduce((sum, s) => sum + s.maxRank, 0),
    []
  );

  // Build connection edges
  const edges = useMemo(() => {
    const list: { from: SkillNodeDef; to: SkillNodeDef; active: boolean; reachable: boolean }[] = [];
    for (const s of SKILLS) {
      for (const reqId of s.requires) {
        const parent = skillMap.get(reqId);
        if (!parent) continue;
        const parentOwned = getSkillRank(state, parent.id) > 0;
        const childOwned = getSkillRank(state, s.id) > 0;
        list.push({
          from: parent,
          to: s,
          active: parentOwned && childOwned,
          reachable: parentOwned && !childOwned,
        });
      }
    }
    return list;
  }, [skillMap, state]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: Math.max(-320, Math.min(320, dragRef.current.origX + dx)),
      y: Math.max(-240, Math.min(240, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6]">
            Star Map
          </h2>
          <p className="text-sm text-[#98a4b8] mt-1">
            Spend Singularity Cores on permanent upgrades. Drag the map to pan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm font-mono-num">
          <div>
            <span className="text-[#98a4b8] mr-1.5 font-sans text-xs">Cores:</span>
            <span className="text-[#f2be6b] font-semibold">
              {formatNumber(state.shards, numberFormat)}
            </span>
          </div>
          {state.essence > 0 && (
            <>
              <span aria-hidden="true" className="text-[#4f596b]">·</span>
              <div>
                <span className="text-[#98a4b8] mr-1.5 font-sans text-xs">Essence:</span>
                <span className="text-[#59c0e6] font-semibold">
                  {formatNumber(state.essence, numberFormat)}
                </span>
              </div>
            </>
          )}
          <span aria-hidden="true" className="text-[#4f596b]">·</span>
          <div>
            <span className="text-[#9aa4b5] mr-1.5 font-sans text-xs">Ranks:</span>
            <span className="text-[#f4efe6]">{totalRanks} / {maxTotalRanks}</span>
          </div>
        </div>
      </div>

      {/* Main Layout: Interactive SVG Canvas + Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-stretch">
        {/* Constellation Map */}
        <div
          className="relative rounded-xl border border-[#d4a24c]/25 overflow-hidden bg-[#090e17] min-h-[460px] lg:min-h-[600px] cursor-grab active:cursor-grabbing select-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Star chart backdrop */}
          <img
            src={assetUrl('src/assets/images/star_map_bg_1798382582221.jpg')}
            alt="Deep-space star map"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover opacity-75 pointer-events-none"
          />

          {/* Branch corner labels */}
          <div className="absolute top-4 left-4 text-xs font-display tracking-wider text-[#e09f45]/85 pointer-events-none">
            Gravity
          </div>
          <div className="absolute top-4 right-4 text-xs font-display tracking-wider text-[#d97a54]/85 pointer-events-none">
            Accretion
          </div>
          <div className="absolute bottom-4 left-4 text-xs font-display tracking-wider text-[#59c0e6]/85 pointer-events-none">
            Time Dilation
          </div>
          <div className="absolute bottom-4 right-4 text-xs font-display tracking-wider text-[#e6c3b5]/85 pointer-events-none">
            Singularity
          </div>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 text-xs font-display tracking-wider text-[#c49bff]/90 pointer-events-none">
            Abilities
          </div>

          {/* Zoom Controls */}
          <div className="absolute top-12 right-4 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-md bg-[#111826]/90 border border-white/15 text-[#f4efe6] flex items-center justify-center hover:border-[#d4a24c]/60"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-md bg-[#111826]/90 border border-white/15 text-[#f4efe6] flex items-center justify-center hover:border-[#d4a24c]/60"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              aria-label="Center view"
              className="w-8 h-8 rounded-md bg-[#111826]/90 border border-white/15 text-[#f4efe6] flex items-center justify-center hover:border-[#d4a24c]/60"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Transformable SVG layer */}
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <svg viewBox="0 0 1000 760" className="w-full h-full max-w-[1000px]">
              {/* Connection Lines */}
              {edges.map(({ from, to, active, reachable }) => {
                const branchColor = BRANCH_META[to.branch].color;
                return (
                  <line
                    key={`${from.id}-${to.id}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={active ? branchColor : reachable ? 'rgba(244,239,230,0.42)' : 'rgba(154,164,181,0.18)'}
                    strokeWidth={active ? 3 : reachable ? 2 : 1.5}
                    strokeDasharray={reachable ? '6 5' : undefined}
                  />
                );
              })}

              {/* Nodes */}
              {SKILLS.map((s) => {
                const rank = getSkillRank(state, s.id);
                const max = s.maxRank;
                const isMax = rank >= max;
                const unlocked = isSkillUnlocked(state, s);
                const isSelected = selectedId === s.id;
                const meta = BRANCH_META[s.branch];
                const nextCost = isMax ? 0 : getSkillCost(s, rank);
                const nodeBalance = s.currency === 'essence' ? state.essence : state.shards;
                const affordable = unlocked && !isMax && nodeBalance >= nextCost;
                const radius = s.id === 'origin' ? 32 : s.isKeystone ? 27 : 22;

                return (
                  <g
                    key={s.id}
                    transform={`translate(${s.x}, ${s.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${s.name}, Rank ${rank} of ${max}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(s.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Clickable SVG hit target */}
                    <circle
                      r={radius + 10}
                      fill="transparent"
                      onClick={() => setSelectedId(s.id)}
                    />

                    {/* Selection Halo */}
                    {isSelected && (
                      <circle
                        r={radius + 9}
                        fill="none"
                        stroke="#f4efe6"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                        opacity="0.85"
                        pointerEvents="none"
                      />
                    )}

                    {/* Affordable Outer Glow */}
                    {affordable && (
                      <circle
                        r={radius + 5}
                        fill="none"
                        stroke={meta.color}
                        strokeWidth="2"
                        opacity="0.7"
                        pointerEvents="none"
                      />
                    )}

                    {/* Node Body */}
                    {s.isKeystone && s.id !== 'origin' ? (
                      <rect
                        x={-radius + 4}
                        y={-radius + 4}
                        width={(radius - 4) * 2}
                        height={(radius - 4) * 2}
                        transform="rotate(45)"
                        rx="4"
                        fill={isMax ? meta.color : rank > 0 ? '#1d283b' : unlocked ? '#131c2b' : '#0c111a'}
                        stroke={rank > 0 || unlocked ? meta.color : 'rgba(154,164,181,0.3)'}
                        strokeWidth={isSelected ? 3 : 2}
                        onClick={() => setSelectedId(s.id)}
                      />
                    ) : (
                      <circle
                        r={radius}
                        fill={isMax ? meta.color : rank > 0 ? '#1c2638' : unlocked ? '#121a29' : '#0c111a'}
                        stroke={rank > 0 || unlocked ? meta.color : 'rgba(154,164,181,0.3)'}
                        strokeWidth={isSelected ? 3 : 2}
                        onClick={() => setSelectedId(s.id)}
                      />
                    )}

                    {/* Rank text inside node */}
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={s.id === 'origin' ? '13' : '11'}
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      fill={isMax ? '#0b0f17' : unlocked ? '#f4efe6' : '#647084'}
                      pointerEvents="none"
                    >
                      {s.id === 'origin' ? '★' : `${rank}/${max}`}
                    </text>

                    {/* Compact label below node */}
                    <text
                      y={radius + 17}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="500"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fill={isSelected ? '#f4efe6' : unlocked ? '#c7ceda' : '#626d82'}
                      pointerEvents="none"
                    >
                      {s.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Node Inspector */}
        <aside className="rounded-xl bg-[#111826]/95 border border-white/10 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs mb-3">
              <span style={{ color: BRANCH_META[selectedSkill.branch].color }} className="font-medium">
                Branch: {BRANCH_META[selectedSkill.branch].label}
              </span>
              <span className="font-mono-num text-[#9aa4b5]">
                Rank {selRank} / {selectedSkill.maxRank}
              </span>
            </div>

            <h3 className="font-display text-2xl font-semibold text-[#f4efe6] mb-2">
              {selectedSkill.name}
            </h3>

            {selectedSkill.isKeystone && selectedSkill.id !== 'origin' && (
              <div className="inline-flex items-center gap-1.5 text-xs text-[#e8be6c] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Keystone
              </div>
            )}

            <p className="text-sm text-[#9aa4b5] leading-relaxed mb-6">
              {selectedSkill.description(selRank)}
            </p>

            {/* Effect Comparison */}
            <div className="space-y-3 border-t border-white/10 pt-4 text-sm">
              <div>
                <div className="text-xs text-[#7e899c] mb-0.5">Current Effect</div>
                <div className="font-mono-num text-[#f4efe6]">
                  {selectedSkill.effectLabel(selRank)}
                </div>
              </div>

              {!selIsMax && (
                <div>
                  <div className="text-xs text-[#7e899c] mb-0.5">Next Rank</div>
                  <div className="font-mono-num text-[#e8be6c]">
                    {selectedSkill.effectLabel(selRank + 1)}
                  </div>
                </div>
              )}

              {!selUnlocked && selectedSkill.requires.length > 0 && (
                <div className="pt-2 flex items-start gap-2 text-xs text-[#d9845b]">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Requires first:{' '}
                    {selectedSkill.requires.map((id) => skillMap.get(id)?.name || id).join(', ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-white/10">
            {selIsMax ? (
              <div className="w-full py-3 px-4 rounded-lg bg-[#d4a24c]/15 border border-[#d4a24c]/35 text-center text-sm font-medium text-[#e8be6c]">
                Maxed Out
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-[#9aa4b5] mb-2.5">
                  <span>Cost</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      selUsesEssence ? 'text-[#59c0e6]' : 'text-[#f4efe6]'
                    }`}
                  >
                    {formatNumber(selCost, numberFormat)}{' '}
                    {selUsesEssence ? 'Quasar Essence' : 'Singularity Cores'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onUnlockSkill(selectedSkill.id)}
                  className={`w-full py-3 px-5 rounded-lg text-sm font-semibold transition-colors ${
                    canAfford
                      ? 'bg-[#d4a24c] text-[#0b0f17] hover:bg-[#e8be6c]'
                      : 'bg-white/5 text-[#6f7a8e] border border-white/10'
                  }`}
                >
                  {!selUnlocked
                    ? 'Requirement missing'
                    : selRank === 0
                      ? 'Unlock Node'
                      : 'Upgrade Rank'}
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
