import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { useGraphics } from '../context/GraphicsContext';
import type { ThemeMode } from '../i18n';

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface ArchivalAtmosphereProps {
  theme: ThemeMode;
  isOpen: boolean;
}

export function ArchivalAtmosphere({ theme, isOpen }: ArchivalAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const atmosphereMode = prefersReducedMotion ? 'off' : features.atmosphere;
  const themeRef = useRef(theme);
  const openRef = useRef(isOpen);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    openRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (atmosphereMode === 'off' || typeof window === 'undefined') return;
    const isLite = atmosphereMode === 'lite';
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = isLite ? 1 : Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = isLite ? 1 : Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const count = isLite ? 10 : width < 640 ? 22 : 34;
    const motes: DustMote[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -0.06 - Math.random() * 0.16,
      size: 0.9 + Math.random() * 1.8,
      alpha: 0.14 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.012,
    }));

    const shockwaves: Shockwave[] = [];

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointer.active) {
        pointer.vx = Math.max(-18, Math.min(18, e.clientX - pointer.x));
        pointer.vy = Math.max(-18, Math.min(18, e.clientY - pointer.y));
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      shockwaves.push({
        x: e.clientX,
        y: e.clientY,
        r: 8,
        maxR: Math.min(280, Math.max(170, width * 0.2)),
        alpha: 0.24,
      });
      if (shockwaves.length > 5) {
        shockwaves.shift();
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    let rafId = 0;
    let paused = document.hidden;
    let frameTime = 0;
    let lastDrawTime = 0;

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const drawLightShafts = (isDark: boolean, t: number, intensity: number) => {
      const sway = Math.sin(t * 0.009) * 32;
      const pointerShift = pointer.active ? ((pointer.x / Math.max(1, width)) - 0.5) * 44 : 0;
      const beamSpecs = [
        { originX: width * 0.16 + sway + pointerShift * 0.6, topW: width * 0.14, spread: width * 0.26, strength: 1 },
        { originX: width * 0.48 - sway * 0.7 + pointerShift * 0.45, topW: width * 0.18, spread: width * 0.34, strength: 0.78 },
        { originX: width * 0.78 + sway * 0.5 + pointerShift * 0.3, topW: width * 0.11, spread: width * 0.2, strength: 0.55 },
      ];

      for (const beam of beamSpecs) {
        const grad = ctx.createLinearGradient(beam.originX, 0, beam.originX + beam.spread * 0.45, height * 0.92);
        if (isDark) {
          const base = 0.036 * beam.strength * intensity;
          grad.addColorStop(0, `rgba(255, 255, 255, ${base.toFixed(4)})`);
          grad.addColorStop(0.55, `rgba(255, 255, 255, ${(base * 0.36).toFixed(4)})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        } else {
          const base = 0.26 * beam.strength * intensity;
          grad.addColorStop(0, `rgba(255, 255, 255, ${base.toFixed(4)})`);
          grad.addColorStop(0.5, `rgba(255, 255, 255, ${(base * 0.35).toFixed(4)})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }

        ctx.beginPath();
        ctx.moveTo(beam.originX - beam.topW * 0.5, -20);
        ctx.lineTo(beam.originX + beam.topW * 0.5, -20);
        ctx.lineTo(beam.originX + beam.topW * 0.5 + beam.spread, height + 20);
        ctx.lineTo(beam.originX - beam.topW * 0.5 + beam.spread * 0.52, height + 20);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }

      if (isLite && now - lastDrawTime < 32) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;

      frameTime += 1;
      ctx.clearRect(0, 0, width, height);

      pointer.vx *= 0.88;
      pointer.vy *= 0.88;

      const isDark = themeRef.current === 'dark';
      const baseRgb = isDark ? '245, 245, 240' : '24, 24, 22';
      const intensity = openRef.current ? 0.55 : 0.9;

      if (!isLite) {
        drawLightShafts(isDark, frameTime, intensity);

        // Update and render expanding air shockwaves from clicks/taps
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const wave = shockwaves[i];
          wave.r += 7.2;
          const progress = wave.r / wave.maxR;
          wave.alpha = (1 - progress) * (isDark ? 0.16 : 0.14);

          if (progress >= 1) {
            shockwaves.splice(i, 1);
            continue;
          }

          ctx.beginPath();
          ctx.arc(wave.x, wave.y, wave.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${baseRgb}, ${wave.alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      for (const m of motes) {
        m.phase += m.speed;
        const driftX = Math.sin(m.phase) * 0.14;
        const driftY = Math.cos(m.phase * 0.7) * 0.06;

        // Air wake disturbance around cursor
        if (pointer.active) {
          const dx = m.x - pointer.x;
          const dy = m.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const influenceR = 135;
          if (distSq > 4 && distSq < influenceR * influenceR) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / influenceR;
            const push = falloff * 0.24;
            m.vx += (dx / dist) * push + pointer.vx * falloff * 0.022;
            m.vy += (dy / dist) * push + pointer.vy * falloff * 0.022;
          }
        }

        // Shockwave radial air impulse
        for (const wave of shockwaves) {
          const dx = m.x - wave.x;
          const dy = m.y - wave.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > 4 && Math.abs(dist - wave.r) < 34) {
            const bandStrength = (1 - Math.abs(dist - wave.r) / 34) * (1 - wave.r / wave.maxR);
            m.vx += (dx / dist) * bandStrength * 1.15;
            m.vy += (dy / dist) * bandStrength * 1.15;
          }
        }

        // Damping back toward gentle upward convection
        m.vx = m.vx * 0.965 + driftX * 0.03;
        m.vy = m.vy * 0.965 + (-0.11 + driftY) * 0.03;

        m.x += m.vx;
        m.y += m.vy;

        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;
        if (m.y < -12) m.y = height + 12;
        if (m.y > height + 12) m.y = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(m.phase * 1.4);
        const alpha = m.alpha * twinkle * intensity * (isDark ? 0.44 : 0.36);

        const speedMag = Math.hypot(m.vx, m.vy);
        if (speedMag > 0.6) {
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.vx * 3.2, m.y - m.vy * 3.2);
          ctx.strokeStyle = `rgba(${baseRgb}, ${(alpha * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, m.size * 0.75);
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${baseRgb}, ${alpha.toFixed(3)})`;
        ctx.fill();

        if (!isDark && m.size > 1.75) {
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.42).toFixed(3)})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
    if (!isLite) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibility);

    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (!isLite) {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerleave', onPointerLeave);
      }
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [atmosphereMode]);

  if (atmosphereMode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
