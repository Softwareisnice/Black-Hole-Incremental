import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface BlackHoleCanvasHandle {
  triggerPulse: (isCrit: boolean) => void;
  triggerSupernova: () => void;
}

interface BlackHoleCanvasProps {
  /** 0..1 normalized growth value derived from log10(lifetimeMass) */
  growth: number;
  isBoosted: boolean;
  hasCometBuff: boolean;
  isTimeWarp?: boolean;
  rhythmLevel?: number;
  size?: number;
  particlesEnabled?: boolean;
}

interface OrbitParticle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  hue: 'gold' | 'white' | 'cyan';
  alpha: number;
  isInfalling?: boolean;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  twinklePhase: number;
  alpha: number;
}

interface Shockwave {
  radius: number;
  maxRadius: number;
  alpha: number;
  color: 'gold' | 'cyan' | 'white';
}

export const BlackHoleCanvas = forwardRef<BlackHoleCanvasHandle, BlackHoleCanvasProps>(
  function BlackHoleCanvas(
    {
      growth,
      isBoosted,
      hasCometBuff,
      isTimeWarp = false,
      rhythmLevel = 0,
      size = 264,
      particlesEnabled = true,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const propsRef = useRef({
      growth,
      isBoosted,
      hasCometBuff,
      isTimeWarp,
      rhythmLevel,
      particlesEnabled,
    });
    propsRef.current = {
      growth,
      isBoosted,
      hasCometBuff,
      isTimeWarp,
      rhythmLevel,
      particlesEnabled,
    };

    const pulseRef = useRef(0);
    const shockwavesRef = useRef<Shockwave[]>([]);
    const particlesRef = useRef<OrbitParticle[]>([]);
    const bgStarsRef = useRef<BgStar[]>([]);
    const currentHorizonRef = useRef(18 + growth * 31);

    useEffect(() => {
      const seeded: OrbitParticle[] = [];
      for (let i = 0; i < 68; i++) {
        const hueRoll = Math.random();
        seeded.push({
          angle: Math.random() * Math.PI * 2,
          radius: 1.3 + Math.random() * 1.95,
          speed: (0.45 + Math.random() * 0.85) * (Math.random() < 0.85 ? 1 : 1.25),
          size: 0.9 + Math.random() * 1.9,
          hue: hueRoll < 0.62 ? 'gold' : hueRoll < 0.86 ? 'white' : 'cyan',
          alpha: 0.35 + Math.random() * 0.6,
        });
      }
      particlesRef.current = seeded;

      const stars: BgStar[] = [];
      for (let i = 0; i < 36; i++) {
        stars.push({
          x: Math.random() * size,
          y: Math.random() * size,
          r: 0.5 + Math.random() * 1.1,
          twinklePhase: Math.random() * Math.PI * 2,
          alpha: 0.2 + Math.random() * 0.55,
        });
      }
      bgStarsRef.current = stars;
    }, [size]);

    useImperativeHandle(ref, () => ({
      triggerPulse(isCrit: boolean) {
        pulseRef.current = Math.min(1, pulseRef.current + (isCrit ? 1 : 0.55));
        const hr = currentHorizonRef.current;
        if (propsRef.current.particlesEnabled) {
          shockwavesRef.current.push({
            radius: hr * 1.02,
            maxRadius: hr * (isCrit ? 3.2 : 2.25),
            alpha: isCrit ? 0.95 : 0.58,
            color: isCrit ? 'gold' : 'cyan',
          });
          const burstCount = isCrit ? 14 : 7;
          for (let i = 0; i < burstCount; i++) {
            particlesRef.current.push({
              angle: Math.random() * Math.PI * 2,
              radius: 2.3 + Math.random() * 1.15,
              speed: 1.15 + Math.random() * 1.1,
              size: isCrit ? 1.8 + Math.random() * 1.6 : 1.1 + Math.random() * 1.2,
              hue: isCrit ? 'white' : Math.random() < 0.7 ? 'gold' : 'cyan',
              alpha: 0.9,
              isInfalling: true,
            });
          }
          if (particlesRef.current.length > 125) {
            particlesRef.current.splice(0, particlesRef.current.length - 125);
          }
        }
      },
      triggerSupernova() {
        pulseRef.current = 1.2;
        const hr = currentHorizonRef.current;
        shockwavesRef.current.push(
          { radius: hr * 1.02, maxRadius: size * 0.49, alpha: 1, color: 'white' },
          { radius: hr * 0.85, maxRadius: size * 0.46, alpha: 0.95, color: 'gold' },
          { radius: hr * 0.7, maxRadius: size * 0.42, alpha: 0.85, color: 'cyan' }
        );
        for (let i = 0; i < 28; i++) {
          particlesRef.current.push({
            angle: (i / 28) * Math.PI * 2,
            radius: 2.6 + Math.random() * 0.9,
            speed: 1.6 + Math.random() * 1.2,
            size: 1.8 + Math.random() * 1.8,
            hue: i % 3 === 0 ? 'white' : i % 3 === 1 ? 'gold' : 'cyan',
            alpha: 1,
            isInfalling: true,
          });
        }
        if (particlesRef.current.length > 140) {
          particlesRef.current.splice(0, particlesRef.current.length - 140);
        }
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let rafId = 0;
      let lastTime = performance.now();
      let phase = 0;

      const cx = size / 2;
      const cy = size / 2;
      const tiltAngle = -0.26;
      const diskSquash = 0.27;

      const render = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const {
          growth: g,
          isBoosted: boost,
          hasCometBuff: cometBuff,
          isTimeWarp: warp,
          rhythmLevel: rhythm,
        } = propsRef.current;
        const speedMult =
          (boost ? 2.15 : 1) *
          (cometBuff ? 1.35 : 1) *
          (warp ? 1.75 : 1) *
          (1 + Math.max(0, Math.min(1, rhythm)) * 0.95) *
          (reduceMotion ? 0.15 : 1);
        phase += dt * speedMult;

        // Strictly bounded event horizon inside fixed canvas container
        const targetHorizon = 17 + Math.max(0, Math.min(1, g)) * 30;
        currentHorizonRef.current += (targetHorizon - currentHorizonRef.current) * Math.min(1, dt * 3.5);
        pulseRef.current = Math.max(0, pulseRef.current - dt * 3.5);

        const hr = currentHorizonRef.current * (1 + Math.min(0.11, pulseRef.current * 0.055));
        const maxDiskR = Math.min(size * 0.48, hr * 2.45 + 14);

        ctx.clearRect(0, 0, size, size);

        // 0. Subtle gravitationally warped background stars
        for (const s of bgStarsRef.current) {
          const dx = s.x - cx;
          const dy = s.y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < hr * 1.15) continue;
          // Lensing deflection around the horizon
          const pull = dist < hr * 2.4 ? (hr * 0.55) / Math.max(12, dist - hr * 0.8) : 0;
          const px = s.x + (dx / dist) * pull;
          const py = s.y + (dy / dist) * pull;
          const twinkle = 0.65 + 0.35 * Math.sin(phase * 1.4 + s.twinklePhase);
          ctx.fillStyle = `rgba(235, 242, 255, ${s.alpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(px, py, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 1. Soft atmospheric ambient glow
        const outerGlow = ctx.createRadialGradient(cx, cy, hr * 0.65, cx, cy, size * 0.49);
        if (warp) {
          outerGlow.addColorStop(0, 'rgba(130, 230, 255, 0.52)');
          outerGlow.addColorStop(0.42, 'rgba(89, 192, 230, 0.28)');
          outerGlow.addColorStop(0.75, 'rgba(242, 190, 107, 0.12)');
          outerGlow.addColorStop(1, 'rgba(5, 7, 14, 0)');
        } else if (boost) {
          outerGlow.addColorStop(0, 'rgba(255, 224, 150, 0.48)');
          outerGlow.addColorStop(0.4, 'rgba(232, 155, 68, 0.24)');
          outerGlow.addColorStop(0.72, 'rgba(89, 192, 230, 0.11)');
          outerGlow.addColorStop(1, 'rgba(5, 7, 14, 0)');
        } else if (cometBuff) {
          outerGlow.addColorStop(0, 'rgba(130, 220, 255, 0.36)');
          outerGlow.addColorStop(0.45, 'rgba(224, 159, 69, 0.18)');
          outerGlow.addColorStop(1, 'rgba(5, 7, 14, 0)');
        } else {
          outerGlow.addColorStop(0, 'rgba(238, 175, 86, 0.34)');
          outerGlow.addColorStop(0.45, 'rgba(196, 118, 42, 0.14)');
          outerGlow.addColorStop(1, 'rgba(5, 7, 14, 0)');
        }
        ctx.fillStyle = outerGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
        ctx.fill();

        // 1b. Relativistic Polar Quasar Jets (appear as the black hole matures or boosts)
        const jetStrength =
          (g > 0.38 ? Math.min(1, (g - 0.38) / 0.45) * 0.55 : 0) +
          (boost ? 0.35 : 0) +
          (warp ? 0.45 : 0);
        if (jetStrength > 0.04) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tiltAngle);
          const jetLen = Math.min(size * 0.46, hr * (2.05 + jetStrength * 0.9));
          const shimmer = 0.85 + 0.15 * Math.sin(phase * 4.2);

          for (const dir of [-1, 1]) {
            const jGrad = ctx.createLinearGradient(0, dir * hr * 0.8, 0, dir * jetLen);
            if (warp) {
              jGrad.addColorStop(0, `rgba(170, 240, 255, ${0.62 * jetStrength * shimmer})`);
              jGrad.addColorStop(0.5, `rgba(89, 192, 230, ${0.28 * jetStrength})`);
              jGrad.addColorStop(1, 'rgba(89, 192, 230, 0)');
            } else {
              jGrad.addColorStop(0, `rgba(255, 236, 185, ${0.48 * jetStrength * shimmer})`);
              jGrad.addColorStop(0.48, `rgba(130, 210, 245, ${0.22 * jetStrength})`);
              jGrad.addColorStop(1, 'rgba(130, 210, 245, 0)');
            }
            ctx.fillStyle = jGrad;
            ctx.beginPath();
            ctx.moveTo(-hr * 0.14, dir * hr * 0.78);
            ctx.quadraticCurveTo(-hr * 0.28, dir * jetLen * 0.55, -hr * 0.48, dir * jetLen);
            ctx.lineTo(hr * 0.48, dir * jetLen);
            ctx.quadraticCurveTo(hr * 0.28, dir * jetLen * 0.55, hr * 0.14, dir * hr * 0.78);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Helper for tilted elliptical accretion disk arcs
        const drawDiskArcs = (isFront: boolean) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tiltAngle);

          const startAng = isFront ? 0 : Math.PI;
          const endAng = isFront ? Math.PI : Math.PI * 2;
          const bands = 11;

          for (let i = 0; i < bands; i++) {
            const t = i / (bands - 1);
            const r = hr * 1.12 + t * (maxDiskR - hr * 1.12);
            const ry = r * diskSquash;
            const wobble = Math.sin(phase * (1.8 - t * 0.6) + i * 1.4) * (boost || warp ? 1.8 : 0.9);

            const lineW = (1 - t * 0.55) * (isFront ? 5.8 : 4.2) + (boost || warp ? 1.4 : 0);
            const alpha = (1 - t * 0.72) * (isFront ? 0.64 : 0.4) * (boost || warp ? 1.25 : 1);

            const grad = ctx.createLinearGradient(-r, 0, r, 0);
            if (warp) {
              grad.addColorStop(0, `rgba(225, 250, 255, ${Math.min(0.96, alpha * 1.45)})`);
              grad.addColorStop(0.35, `rgba(89, 200, 240, ${Math.min(0.92, alpha * 1.15)})`);
              grad.addColorStop(0.7, `rgba(242, 190, 107, ${alpha * 0.8})`);
              grad.addColorStop(1, `rgba(80, 150, 210, ${alpha * 0.55})`);
            } else if (boost) {
              grad.addColorStop(0, `rgba(255, 250, 232, ${Math.min(0.95, alpha * 1.45)})`);
              grad.addColorStop(0.32, `rgba(245, 190, 96, ${Math.min(0.9, alpha * 1.1)})`);
              grad.addColorStop(0.68, `rgba(218, 128, 60, ${alpha * 0.85})`);
              grad.addColorStop(1, `rgba(110, 210, 245, ${alpha * 0.65})`);
            } else {
              grad.addColorStop(0, `rgba(255, 240, 200, ${Math.min(0.92, alpha * 1.35)})`);
              grad.addColorStop(0.36, `rgba(235, 168, 72, ${alpha})`);
              grad.addColorStop(0.75, `rgba(182, 92, 42, ${alpha * 0.75})`);
              grad.addColorStop(1, `rgba(112, 52, 28, ${alpha * 0.45})`);
            }

            ctx.strokeStyle = grad;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.ellipse(0, wobble * 0.2, r, ry, 0, startAng, endAng);
            ctx.stroke();

            if (i % 2 === 0) {
              const arcStart = (phase * (1.2 - t * 0.5) + i * 2.1) % (Math.PI * 2);
              const arcSpan = 0.7 + (1 - t) * 0.7;
              ctx.save();
              ctx.strokeStyle = warp
                ? `rgba(215, 248, 255, ${alpha * 0.92})`
                : boost
                  ? `rgba(255, 248, 224, ${alpha * 0.9})`
                  : `rgba(255, 224, 155, ${alpha * 0.68})`;
              ctx.lineWidth = Math.max(1, lineW * 0.42);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.ellipse(0, 0, r, ry, 0, startAng, endAng);
              ctx.clip();
              ctx.beginPath();
              ctx.ellipse(0, 0, r, ry, 0, arcStart, arcStart + arcSpan);
              ctx.stroke();
              ctx.restore();
            }
          }
          ctx.restore();
        };

        // 2. Back half of accretion disk
        drawDiskArcs(false);

        // 3. Gravitational lensing arches
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tiltAngle);

        const drawLensArch = (top: boolean) => {
          const dir = top ? -1 : 1;
          const archR = hr * (top ? 1.24 : 1.16);
          const archGrad = ctx.createRadialGradient(
            0,
            dir * hr * 0.25,
            hr * 0.85,
            0,
            dir * hr * 0.1,
            archR * 1.18
          );
          if (warp) {
            archGrad.addColorStop(0, 'rgba(215, 248, 255, 0.92)');
            archGrad.addColorStop(0.55, 'rgba(89, 192, 230, 0.48)');
            archGrad.addColorStop(1, 'rgba(89, 192, 230, 0)');
          } else if (boost) {
            archGrad.addColorStop(0, 'rgba(255, 246, 215, 0.88)');
            archGrad.addColorStop(0.55, 'rgba(242, 178, 86, 0.46)');
            archGrad.addColorStop(1, 'rgba(89, 192, 230, 0)');
          } else {
            archGrad.addColorStop(0, 'rgba(255, 226, 165, 0.72)');
            archGrad.addColorStop(0.55, 'rgba(218, 134, 54, 0.34)');
            archGrad.addColorStop(1, 'rgba(180, 90, 30, 0)');
          }
          ctx.fillStyle = archGrad;
          ctx.beginPath();
          ctx.ellipse(0, 0, hr * 1.18, archR, 0, top ? Math.PI : 0, top ? Math.PI * 2 : Math.PI);
          ctx.ellipse(0, 0, hr * 0.99, hr * 0.99, 0, top ? Math.PI * 2 : Math.PI, top ? Math.PI : 0, true);
          ctx.closePath();
          ctx.fill();
        };

        drawLensArch(true);
        drawLensArch(false);
        ctx.restore();

        // 4. Orbiting & infalling plasma particles (behind plane)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tiltAngle);

        const kept: OrbitParticle[] = [];
        for (const p of particlesRef.current) {
          p.angle += p.speed * dt * speedMult * (p.isInfalling ? 1.5 : 0.75);
          if (p.isInfalling) {
            p.radius -= dt * 1.15;
            p.alpha = Math.max(0, p.alpha - dt * 0.45);
          }
          if (p.radius <= 1.02 || p.alpha <= 0.02) {
            if (!p.isInfalling) {
              p.radius = 1.4 + Math.random() * 1.7;
              p.alpha = 0.4 + Math.random() * 0.55;
              kept.push(p);
            }
            continue;
          }
          kept.push(p);

          if (Math.sin(p.angle) >= 0) continue;
          const r = Math.min(maxDiskR * 1.05, hr * p.radius);
          const x = Math.cos(p.angle) * r;
          const y = Math.sin(p.angle) * r * diskSquash * 1.18;
          ctx.fillStyle =
            p.hue === 'white'
              ? `rgba(255, 248, 232, ${p.alpha * 0.75})`
              : p.hue === 'cyan'
                ? `rgba(115, 212, 245, ${p.alpha * 0.75})`
                : `rgba(242, 184, 92, ${p.alpha * 0.75})`;
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        particlesRef.current = kept;
        ctx.restore();

        // 5. Event Horizon shadow sphere & photon ring
        const shadowGrad = ctx.createRadialGradient(cx, cy, hr * 0.6, cx, cy, hr * 1.02);
        shadowGrad.addColorStop(0, '#010205');
        shadowGrad.addColorStop(0.86, '#020308');
        shadowGrad.addColorStop(1, '#05070e');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, hr, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.strokeStyle = warp
          ? 'rgba(185, 245, 255, 0.96)'
          : boost
            ? 'rgba(255, 247, 224, 0.95)'
            : 'rgba(255, 225, 165, 0.85)';
        ctx.lineWidth = boost || warp ? 2.5 : 1.75 + rhythm * 1.1;
        ctx.shadowColor = warp ? '#59c0e6' : boost || rhythm > 0.35 ? '#f2be6b' : '#e09f45';
        ctx.shadowBlur = (boost || warp ? 15 : 9) + rhythm * 10;
        ctx.beginPath();
        ctx.arc(cx, cy, hr + 0.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 6. Front half of accretion disk
        drawDiskArcs(true);

        // 7. Foreground orbiting plasma particles
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tiltAngle);
        for (const p of particlesRef.current) {
          if (Math.sin(p.angle) < 0) continue;
          const r = Math.min(maxDiskR * 1.05, hr * p.radius);
          const x = Math.cos(p.angle) * r;
          const y = Math.sin(p.angle) * r * diskSquash * 1.18;
          ctx.fillStyle =
            p.hue === 'white'
              ? `rgba(255, 250, 236, ${p.alpha})`
              : p.hue === 'cyan'
                ? `rgba(128, 220, 252, ${p.alpha})`
                : `rgba(246, 196, 108, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(x, y, p.size * 1.12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 8. Expanding shockwaves
        const activeWaves: Shockwave[] = [];
        for (const w of shockwavesRef.current) {
          w.radius += dt * (w.color === 'white' ? 210 : w.color === 'gold' ? 185 : 145);
          w.alpha -= dt * (w.color === 'white' ? 1.25 : 1.65);
          if (w.alpha > 0.02 && w.radius < w.maxRadius) {
            activeWaves.push(w);
            ctx.save();
            ctx.strokeStyle =
              w.color === 'white'
                ? `rgba(255, 252, 240, ${w.alpha})`
                : w.color === 'gold'
                  ? `rgba(255, 228, 155, ${w.alpha})`
                  : `rgba(89, 192, 230, ${w.alpha})`;
            ctx.lineWidth = w.color === 'white' ? 3 : 2;
            ctx.beginPath();
            ctx.arc(cx, cy, w.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        shockwavesRef.current = activeWaves;

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
      return () => cancelAnimationFrame(rafId);
    }, [size]);

    return (
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block select-none pointer-events-none"
        aria-hidden="true"
      />
    );
  }
);
