import { useEffect, useRef, useState } from 'react';
import { Award, FastForward, RotateCcw, Sparkles } from 'lucide-react';
import { formatNumber } from '../lib/format';
import { CutsceneData, NumberFormatMode } from '../types/game';

interface RebirthCutsceneProps {
  data: CutsceneData;
  numberFormat: NumberFormatMode;
  onComplete: () => void;
}

interface Star {
  angle: number;
  dist: number;
  speed: number;
  size: number;
  tint: string;
}

interface BurstParticle {
  angle: number;
  speed: number;
  size: number;
  color: string;
  drag: number;
}

const COLLAPSE_DURATION = 4.9;
const ASCENSION_DURATION = 5.3;

export function RebirthCutscene({ data, numberFormat, onComplete }: RebirthCutsceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skipRequestedRef = useRef(false);
  const [revealReady, setRevealReady] = useState(false);
  const [caption, setCaption] = useState(() =>
    data.type === 'collapse' ? 'Event horizon reaching critical mass' : 'Spacetime curvature breaking'
  );
  const [subCaption, setSubCaption] = useState(() =>
    data.type === 'collapse'
      ? 'Matter collapses toward the singularity'
      : 'Polar jets igniting across the void'
  );

  const isAscension = data.type === 'ascension';
  const duration = isAscension ? ASCENSION_DURATION : COLLAPSE_DURATION;

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion) {
      setCaption(isAscension ? 'Quasar Birth Complete' : 'Gravitational Collapse Complete');
      setSubCaption('');
      setRevealReady(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars: Star[] = [];
    const starColors = isAscension
      ? ['#eef9ff', '#86e2ff', '#59c0e6', '#ffffff', '#f2be6b']
      : ['#fff6dc', '#f2be6b', '#e09f45', '#ffffff', '#86d5ec'];
    for (let i = 0; i < 165; i++) {
      stars.push({
        angle: Math.random() * Math.PI * 2,
        dist: 0.14 + Math.random() * 0.95,
        speed: 0.55 + Math.random() * 1.4,
        size: 0.9 + Math.random() * 2.1,
        tint: starColors[i % starColors.length],
      });
    }

    const bursts: BurstParticle[] = [];
    for (let i = 0; i < 130; i++) {
      bursts.push({
        angle: Math.random() * Math.PI * 2,
        speed: 140 + Math.random() * 520,
        size: 1.2 + Math.random() * 3.1,
        color: starColors[Math.floor(Math.random() * starColors.length)],
        drag: 0.955 + Math.random() * 0.032,
      });
    }

    const startTime = performance.now();
    let rafId = 0;
    let lastStage = 0;

    const updateCaption = (t: number) => {
      let stage = 0;
      if (isAscension) {
        if (t < 1.55) stage = 1;
        else if (t < 2.95) stage = 2;
        else if (t < 3.6) stage = 3;
        else stage = 4;
      } else {
        if (t < 1.55) stage = 1;
        else if (t < 2.65) stage = 2;
        else if (t < 3.25) stage = 3;
        else stage = 4;
      }
      if (stage === lastStage) return;
      lastStage = stage;

      if (isAscension) {
        if (stage === 1) {
          setCaption('Spacetime curvature breaking');
          setSubCaption('Preparing relativistic eruption');
        } else if (stage === 2) {
          setCaption('Twin quasar beams ignited');
          setSubCaption('Light tears through the cosmic horizon');
        } else if (stage === 3) {
          setCaption('A new universe expands');
          setSubCaption('');
        } else {
          setCaption('Quasar Birth Complete');
          setSubCaption('Your cosmic legacy grows permanent');
          setRevealReady(true);
        }
      } else {
        if (stage === 1) {
          setCaption('Event horizon reaching critical mass');
          setSubCaption('Orbital matter accelerates inward');
        } else if (stage === 2) {
          setCaption('Gravitational implosion');
          setSubCaption('All mass condenses into a single point');
        } else if (stage === 3) {
          setCaption('Zero point');
          setSubCaption('');
        } else {
          setCaption('Gravitational Collapse Complete');
          setSubCaption('Forged into permanent Singularity Cores');
          setRevealReady(true);
        }
      }
    };

    const draw = (now: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cx = w / 2;
      const cy = h / 2;
      const maxDim = Math.max(w, h);
      const minDim = Math.min(w, h);

      const elapsed = skipRequestedRef.current
        ? duration
        : Math.max(0, (now - startTime) / 1000);
      updateCaption(elapsed);

      // Deep space background with subtle trail persistence during high speed
      ctx.fillStyle = elapsed < 3.2 && !isAscension ? 'rgba(3, 5, 11, 0.38)' : 'rgba(4, 6, 13, 0.28)';
      ctx.fillRect(0, 0, w, h);

      if (!isAscension) {
        // --- TIER 1: COLLAPSE (AMBER-GOLD IMPLOSION -> SUPERNOVA) ---
        if (elapsed < 2.65) {
          const p1 = Math.min(1, elapsed / 1.55);
          const p2 = elapsed > 1.55 ? Math.min(1, (elapsed - 1.55) / 1.1) : 0;
          const suction = p1 * 0.45 + p2 * 0.92;
          const coreR = Math.max(4, minDim * (0.14 + p1 * 0.05) * (1 - p2 * 0.94));

          // Swirling inward stars
          for (const s of stars) {
            const ang = s.angle + elapsed * (s.speed * (1 + p1 * 2.5 + p2 * 5.2));
            const distFrac = Math.max(0.01, s.dist * (1 - suction * 0.95));
            const r = distFrac * maxDim * 0.56;
            const x = cx + Math.cos(ang) * r;
            const y = cy + Math.sin(ang) * r * (0.68 - p2 * 0.16);
            const prevR = Math.min(maxDim * 0.65, r + (14 + p2 * 45) * s.speed);
            const px = cx + Math.cos(ang - 0.09) * prevR;
            const py = cy + Math.sin(ang - 0.09) * prevR * (0.68 - p2 * 0.16);

            ctx.strokeStyle = s.tint;
            ctx.globalAlpha = Math.min(0.95, 0.35 + p1 * 0.4 + p2 * 0.3);
            ctx.lineWidth = s.size * (1 + p2 * 0.8);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;

          // Tilted accretion disk rings accelerating & collapsing
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-0.24 + p2 * 0.65);
          const ringCount = 9;
          for (let i = 0; i < ringCount; i++) {
            const t = i / (ringCount - 1);
            const ringR = coreR * (1.2 + t * (2.6 - p2 * 1.4));
            const ringRy = ringR * (0.28 + p2 * 0.15);
            ctx.strokeStyle =
              i % 2 === 0
                ? `rgba(242, 190, 107, ${0.75 - t * 0.45})`
                : `rgba(255, 240, 200, ${0.55 - t * 0.32})`;
            ctx.lineWidth = Math.max(1.2, (5.5 - t * 3) * (1 - p2 * 0.4));
            ctx.beginPath();
            ctx.ellipse(0, 0, ringR, ringRy, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();

          // Event horizon shadow & photon ring
          const glow = ctx.createRadialGradient(cx, cy, coreR * 0.5, cx, cy, coreR * 3.1);
          glow.addColorStop(0, `rgba(255, 232, 175, ${0.35 + p2 * 0.6})`);
          glow.addColorStop(0.5, `rgba(224, 159, 69, ${0.22 + p2 * 0.25})`);
          glow.addColorStop(1, 'rgba(5, 7, 14, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR * 3.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#010205';
          ctx.beginPath();
          ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(255, 242, 200, ${0.8 + p2 * 0.2})`;
          ctx.lineWidth = 2.5 + p2 * 4;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR + 1.5, 0, Math.PI * 2);
          ctx.stroke();
        } else if (elapsed < 3.25) {
          // Brief pitch-black void with trembling golden pinhole
          ctx.fillStyle = '#020308';
          ctx.fillRect(0, 0, w, h);
          const sp = (elapsed - 2.65) / 0.6;
          const r = 3 + Math.sin(sp * Math.PI * 5) * 1.6 + sp * 7;
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 12);
          g.addColorStop(0, '#fffdf5');
          g.addColorStop(0.18, 'rgba(242, 190, 107, 0.9)');
          g.addColorStop(1, 'rgba(5, 7, 14, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 12, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Supernova shockwave & radiant rebirth core
          const boomT = elapsed - 3.25;
          const flashAlpha = Math.max(0, 0.92 - boomT * 1.15);
          const calmR = minDim * 0.11;

          // Shockwave rings
          for (let i = 0; i < 3; i++) {
            const waveT = Math.max(0, boomT - i * 0.14);
            const waveR = calmR * 0.6 + waveT * maxDim * (0.48 - i * 0.08);
            const alpha = Math.max(0, 0.85 - waveT * 0.55);
            if (alpha <= 0.01) continue;
            ctx.strokeStyle =
              i === 0
                ? `rgba(255, 245, 210, ${alpha})`
                : i === 1
                  ? `rgba(242, 190, 107, ${alpha})`
                  : `rgba(89, 192, 230, ${alpha * 0.75})`;
            ctx.lineWidth = Math.max(1.5, 6 - waveT * 2.4);
            ctx.beginPath();
            ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Outward embers
          for (const b of bursts) {
            const dist = b.speed * Math.min(boomT, 1.8) * Math.pow(b.drag, boomT * 18);
            const x = cx + Math.cos(b.angle) * dist;
            const y = cy + Math.sin(b.angle) * dist;
            const alpha = Math.max(0, 0.95 - boomT * 0.34);
            if (alpha <= 0.01) continue;
            ctx.fillStyle = b.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(x, y, b.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Calm glowing golden singularity
          const halo = ctx.createRadialGradient(cx, cy, calmR * 0.4, cx, cy, calmR * 3.8);
          halo.addColorStop(0, 'rgba(255, 240, 190, 0.48)');
          halo.addColorStop(0.45, 'rgba(224, 159, 69, 0.2)');
          halo.addColorStop(1, 'rgba(5, 7, 14, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, calmR * 3.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#03050c';
          ctx.beginPath();
          ctx.arc(cx, cy, calmR * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 232, 175, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, calmR * 0.55, 0, Math.PI * 2);
          ctx.stroke();

          if (flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(255, 244, 214, ${flashAlpha})`;
            ctx.fillRect(0, 0, w, h);
          }
        }
      } else {
        // --- TIER 2: QUASAR BIRTH / ASCENSION (CYAN-WHITE RELATIVISTIC JETS) ---
        if (elapsed < 3.55) {
          const p1 = Math.min(1, elapsed / 1.55);
          const p2 = elapsed > 1.55 ? Math.min(1, (elapsed - 1.55) / 1.4) : 0;
          const p3 = elapsed > 2.95 ? Math.min(1, (elapsed - 2.95) / 0.6) : 0;

          // Swirling cosmic vortex
          for (const s of stars) {
            const ang = s.angle + elapsed * (s.speed * (1.2 + p1 * 2.2 + p2 * 3.5));
            const r = (s.dist * (1 - p1 * 0.45) + p3 * 0.45) * maxDim * 0.55;
            const x = cx + Math.cos(ang) * r;
            const y = cy + Math.sin(ang) * r * (0.55 + p2 * 0.12);
            ctx.fillStyle = s.tint;
            ctx.globalAlpha = Math.min(0.95, 0.4 + p2 * 0.5);
            ctx.beginPath();
            ctx.arc(x, y, s.size * (1 + p2 * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Twin Relativistic Polar Jets erupting vertically
          if (p2 > 0) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.18);
            const jetLen = maxDim * 0.72 * p2;
            const jetW = (24 + p2 * 78) * (1 + p3 * 1.4);

            for (const dir of [-1, 1]) {
              const jGrad = ctx.createLinearGradient(0, 0, 0, dir * jetLen);
              jGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
              jGrad.addColorStop(0.28, 'rgba(134, 226, 255, 0.85)');
              jGrad.addColorStop(0.65, 'rgba(89, 192, 230, 0.35)');
              jGrad.addColorStop(1, 'rgba(89, 192, 230, 0)');
              ctx.fillStyle = jGrad;
              ctx.beginPath();
              ctx.moveTo(-10, 0);
              ctx.lineTo(-jetW, dir * jetLen);
              ctx.lineTo(jetW, dir * jetLen);
              ctx.lineTo(10, 0);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // Radiant horizontal cyan-gold disk
          const coreR = minDim * (0.09 + p1 * 0.04 + p2 * 0.05);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-0.18);
          for (let i = 0; i < 8; i++) {
            const t = i / 7;
            const rr = coreR * (1.25 + t * 2.8);
            ctx.strokeStyle =
              i % 2 === 0
                ? `rgba(134, 226, 255, ${0.82 - t * 0.48})`
                : `rgba(242, 190, 107, ${0.55 - t * 0.35})`;
            ctx.lineWidth = Math.max(1.5, 6 - t * 3.5);
            ctx.beginPath();
            ctx.ellipse(0, 0, rr, rr * 0.24, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();

          // White-blue radiant center
          const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * (1.9 + p3 * 3.5));
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.35, 'rgba(134, 226, 255, 0.85)');
          cg.addColorStop(1, 'rgba(5, 7, 14, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR * (1.9 + p3 * 3.5), 0, Math.PI * 2);
          ctx.fill();

          if (p3 > 0) {
            ctx.fillStyle = `rgba(220, 246, 255, ${Math.min(0.92, p3 * 1.15)})`;
            ctx.fillRect(0, 0, w, h);
          }
        } else {
          const postT = elapsed - 3.55;
          const flashFade = Math.max(0, 0.88 - postT * 1.1);
          const calmR = minDim * 0.12;

          // Gentle newborn quasar twin beams
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-0.18);
          for (const dir of [-1, 1]) {
            const jGrad = ctx.createLinearGradient(0, 0, 0, dir * maxDim * 0.55);
            jGrad.addColorStop(0, 'rgba(215, 248, 255, 0.45)');
            jGrad.addColorStop(0.55, 'rgba(89, 192, 230, 0.15)');
            jGrad.addColorStop(1, 'rgba(89, 192, 230, 0)');
            ctx.fillStyle = jGrad;
            ctx.beginPath();
            ctx.moveTo(-8, 0);
            ctx.lineTo(-56, dir * maxDim * 0.55);
            ctx.lineTo(56, dir * maxDim * 0.55);
            ctx.lineTo(8, 0);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          for (const b of bursts) {
            const dist = b.speed * Math.min(postT, 1.9) * Math.pow(b.drag, postT * 16);
            const x = cx + Math.cos(b.angle) * dist;
            const y = cy + Math.sin(b.angle) * dist;
            const alpha = Math.max(0, 0.85 - postT * 0.28);
            if (alpha <= 0.01) continue;
            ctx.fillStyle = b.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(x, y, b.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          const halo = ctx.createRadialGradient(cx, cy, calmR * 0.3, cx, cy, calmR * 3.8);
          halo.addColorStop(0, 'rgba(215, 248, 255, 0.5)');
          halo.addColorStop(0.45, 'rgba(89, 192, 230, 0.22)');
          halo.addColorStop(1, 'rgba(5, 7, 14, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, calmR * 3.8, 0, Math.PI * 2);
          ctx.fill();

          if (flashFade > 0.01) {
            ctx.fillStyle = `rgba(220, 246, 255, ${flashFade})`;
            ctx.fillRect(0, 0, w, h);
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [duration, isAscension]);

  const handleSkip = () => {
    skipRequestedRef.current = true;
    setCaption(isAscension ? 'Quasar Birth Complete' : 'Gravitational Collapse Complete');
    setSubCaption(
      isAscension ? 'Your cosmic legacy grows permanent' : 'Forged into permanent Singularity Cores'
    );
    setRevealReady(true);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#03050b] flex flex-col items-center justify-center overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isAscension ? 'Quasar Birth cutscene' : 'Gravitational Collapse cutscene'}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" aria-hidden="true" />

      {/* Top-right Skip button during animation */}
      {!revealReady && (
        <button
          type="button"
          onClick={handleSkip}
          className="absolute top-6 right-6 z-20 px-4 py-2 rounded-lg bg-[#0b101b]/75 border border-white/20 hover:border-white/45 text-xs font-medium text-[#f4efe6] inline-flex items-center gap-1.5 backdrop-blur-sm transition-colors"
        >
          <FastForward className="w-3.5 h-3.5" />
          Skip
        </button>
      )}

      {/* Narrative Caption during animation */}
      {!revealReady && (
        <div className="relative z-10 text-center px-6 pointer-events-none select-none mt-48 sm:mt-56">
          <div
            className={`font-display text-xl sm:text-3xl font-semibold tracking-wide drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] ${
              isAscension ? 'text-[#c9f3ff]' : 'text-[#ffe6ad]'
            }`}
          >
            {caption}
          </div>
          {subCaption && (
            <div className="text-xs sm:text-sm text-[#c7d0df] mt-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {subCaption}
            </div>
          )}
        </div>
      )}

      {/* Final Reveal Card */}
      {revealReady && (
        <div className="relative z-20 w-full max-w-md mx-4 rounded-2xl bg-[#090e19]/88 backdrop-blur-md border border-white/15 p-8 text-center shadow-2xl">
          <div
            className={`w-12 h-12 rounded-xl mx-auto mb-4 flex items-center justify-center border ${
              isAscension
                ? 'bg-[#59c0e6]/15 border-[#59c0e6]/45 text-[#86e2ff]'
                : 'bg-[#e09f45]/15 border-[#e09f45]/45 text-[#f2be6b]'
            }`}
          >
            {isAscension ? <Sparkles className="w-6 h-6" /> : <RotateCcw className="w-6 h-6" />}
          </div>

          <div
            className={`text-xs font-medium mb-1.5 ${
              isAscension ? 'text-[#59c0e6]' : 'text-[#f2be6b]'
            }`}
          >
            {isAscension ? `Ascension #${data.cycleNumber}` : `Collapse #${data.cycleNumber}`}
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#f4efe6] mb-3">
            {isAscension ? 'Quasar Birth Complete' : 'Collapse Complete'}
          </h2>

          <div className="rounded-xl bg-[#05070e]/75 border border-white/10 py-4 px-5 mb-5">
            <div className="text-xs text-[#98a4b8] mb-1">
              {isAscension ? 'Quasar Essence Forged' : 'Singularity Cores Forged'}
            </div>
            <div
              className={`font-mono-num text-3xl sm:text-4xl font-semibold ${
                isAscension ? 'text-[#86e2ff]' : 'text-[#f2be6b]'
              }`}
            >
              +{formatNumber(data.rewardAmount, numberFormat)}
            </div>
          </div>

          {data.completedChallengeName && (
            <div className="rounded-xl bg-[#e09f45]/12 border border-[#e09f45]/40 p-3.5 mb-5 text-left flex items-start gap-3">
              <Award className="w-5 h-5 text-[#f2be6b] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-semibold text-[#f2be6b]">
                  Challenge Completed: {data.completedChallengeName}
                </div>
                {data.completedChallengeReward && (
                  <div className="text-xs text-[#e3d7be] mt-0.5">
                    {data.completedChallengeReward}
                  </div>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onComplete}
            className={`w-full py-3.5 px-6 rounded-xl text-sm font-semibold transition-all hover:brightness-110 ${
              isAscension
                ? 'bg-[#59c0e6] text-[#05070e]'
                : 'bg-[#e09f45] text-[#05070e]'
            }`}
          >
            {isAscension ? 'Enter the New Universe' : 'Begin New Cycle'}
          </button>
        </div>
      )}
    </div>
  );
}
