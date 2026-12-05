import { useEffect, useRef } from 'react';

interface ClickRipple {
  x: number; // Document X
  y: number; // Document Y
  radius: number;
  maxRadius: number;
  age: number; // ms since spawn
  life: number; // total lifetime in ms
  amplitude: number; // wave power displacement
}

const GAP_COARSE = 40;
const GAP_FINE = 10;
const HOVER_RADIUS = 100;
const WARP_TARGET = 12;
/** Pointer follow time constant (ms): lower = tighter to the cursor */
const FOLLOW_TAU = 55;
/** Warp inflate/deflate time constant (ms) */
const WARP_TAU = 120;
const RIPPLE_LIFE = 1250;

/**
 * Full-screen blueprint grid with a convex "lens" warp under the cursor and
 * wave ripples on click.
 *
 * The render loop is event-driven: it wakes on pointer, scroll, click or
 * resize, eases everything with time-based (frame-rate independent)
 * smoothing, and goes back to sleep as soon as nothing is moving, so an idle
 * page spends zero frames on it.
 */
export default function InteractiveGridBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const mouse = { x: -1000, y: -1000, active: false };
    const follow = { x: -1000, y: -1000 };
    const scroll = { x: Math.round(window.scrollX), y: Math.round(window.scrollY) };
    let warp = 0;
    let ripples: ClickRipple[] = [];
    let width = 0;
    let height = 0;
    let dirty = true;
    let rafId: number | null = null;
    let lastT = 0;

    const isDark = () => document.documentElement.classList.contains('dark');

    // ── Loop control ────────────────────────────
    const wake = () => {
      if (rafId === null) {
        lastT = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };

    // ── Sizing (crisp lines on HiDPI, capped for cost) ──
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty = true;
      wake();
    };

    // ── Warp maths ──────────────────────────────
    const warpPoint = (x: number, y: number, out: { x: number; y: number }) => {
      let cx = x;
      let cy = y;

      if (warp > 0.01 && follow.x > -500) {
        const dx = cx - follow.x;
        const dy = cy - follow.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < HOVER_RADIUS * HOVER_RADIUS && distSq > 0) {
          const dist = Math.sqrt(distSq);
          const shift = warp * Math.sin((1 - dist / HOVER_RADIUS) * Math.PI);
          cx += (dx / dist) * shift;
          cy += (dy / dist) * shift;
        }
      }

      for (let r = 0; r < ripples.length; r++) {
        const rip = ripples[r];
        const dx = cx - (rip.x - scroll.x);
        const dy = cy - (rip.y - scroll.y);
        const distSq = dx * dx + dy * dy;
        const outer = rip.radius + 55;
        if (distSq > outer * outer || distSq === 0) continue;
        const dist = Math.sqrt(distSq);
        const fromFront = Math.abs(dist - rip.radius);
        if (fromFront < 55) {
          const ageFactor = 1 - rip.age / rip.life;
          const shift = (Math.cos((fromFront / 55) * Math.PI) * 0.5 + 0.5) * ageFactor * rip.amplitude;
          cx += (dx / dist) * shift;
          cy += (dy / dist) * shift;
        }
      }

      out.x = cx;
      out.y = cy;
    };

    const nearHover = (delta: number) => warp > 0.01 && follow.x > -500 && Math.abs(delta) < HOVER_RADIUS;

    const verticalAffected = (x: number) => {
      if (nearHover(x - follow.x)) return true;
      for (const rip of ripples) if (Math.abs(x - (rip.x - scroll.x)) < rip.radius + 60) return true;
      return false;
    };
    const horizontalAffected = (y: number) => {
      if (nearHover(y - follow.y)) return true;
      for (const rip of ripples) if (Math.abs(y - (rip.y - scroll.y)) < rip.radius + 60) return true;
      return false;
    };

    const pt = { x: 0, y: 0 };

    // ── Draw ────────────────────────────────────
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const dark = isDark();
      const coarseColor = dark ? 'rgba(236, 234, 228, 0.06)' : 'rgba(24, 24, 21, 0.07)';
      const fineColor = dark ? 'rgba(236, 234, 228, 0.02)' : 'rgba(24, 24, 21, 0.03)';

      const startX = -(scroll.x % GAP_COARSE);
      const startY = -(scroll.y % GAP_COARSE);

      // 1. Fine grid (never warped) — single path
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = fineColor;
      ctx.beginPath();
      for (let x = -(scroll.x % GAP_FINE); x < width; x += GAP_FINE) {
        if (((x - startX) % GAP_COARSE + GAP_COARSE) % GAP_COARSE === 0) continue;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = -(scroll.y % GAP_FINE); y < height; y += GAP_FINE) {
        if (((y - startY) % GAP_COARSE + GAP_COARSE) % GAP_COARSE === 0) continue;
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // 2. Coarse grid — straight lines batched into one path, warped lines sampled
      ctx.lineWidth = 1;
      ctx.strokeStyle = coarseColor;
      ctx.beginPath();
      const vSteps = 24;
      const hSteps = 32;
      for (let x = startX; x < width; x += GAP_COARSE) {
        ctx.moveTo(x, 0);
        if (!verticalAffected(x)) {
          ctx.lineTo(x, height);
          continue;
        }
        const step = height / vSteps;
        for (let i = 1; i <= vSteps; i++) {
          warpPoint(x, i * step, pt);
          ctx.lineTo(pt.x, pt.y);
        }
      }
      for (let y = startY; y < height; y += GAP_COARSE) {
        ctx.moveTo(0, y);
        if (!horizontalAffected(y)) {
          ctx.lineTo(width, y);
          continue;
        }
        const step = width / hSteps;
        for (let i = 1; i <= hSteps; i++) {
          warpPoint(i * step, y, pt);
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.stroke();
    };

    // ── Frame: integrate, draw, decide whether to keep running ──
    const frame = (t: number) => {
      rafId = null;
      const dt = Math.min(64, Math.max(0, t - lastT));
      lastT = t;

      let moving = false;

      if (mouse.active) {
        if (follow.x <= -500) {
          follow.x = mouse.x;
          follow.y = mouse.y;
        } else {
          const k = 1 - Math.exp(-dt / FOLLOW_TAU);
          follow.x += (mouse.x - follow.x) * k;
          follow.y += (mouse.y - follow.y) * k;
        }
        if (Math.abs(mouse.x - follow.x) > 0.2 || Math.abs(mouse.y - follow.y) > 0.2) moving = true;
        else { follow.x = mouse.x; follow.y = mouse.y; }
      }

      const warpTarget = mouse.active && !reducedMotion ? WARP_TARGET : 0;
      warp += (warpTarget - warp) * (1 - Math.exp(-dt / WARP_TAU));
      if (Math.abs(warpTarget - warp) > 0.02) moving = true;
      else warp = warpTarget;
      if (!mouse.active && warp === 0) {
        follow.x = -1000;
        follow.y = -1000;
      }

      if (ripples.length) {
        for (const rip of ripples) {
          rip.age += dt;
          // ease-out expansion over the ripple's lifetime
          const p = Math.min(1, rip.age / rip.life);
          rip.radius = rip.maxRadius * (1 - Math.pow(1 - p, 3));
        }
        ripples = ripples.filter((r) => r.age < r.life);
        moving = true;
      }

      if (moving || dirty) {
        dirty = false;
        draw();
      }

      if (moving) rafId = requestAnimationFrame(frame);
    };

    // ── Events ──────────────────────────────────
    const onScroll = () => {
      const x = Math.round(window.scrollX);
      const y = Math.round(window.scrollY);
      if (x !== scroll.x || y !== scroll.y) {
        scroll.x = x;
        scroll.y = y;
        dirty = true;
        wake();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      wake();
    };

    const onPointerLeave = () => {
      mouse.active = false;
      wake();
    };

    const onClick = (e: MouseEvent) => {
      if (reducedMotion) return;
      ripples.push({
        x: Math.round((e.clientX + scroll.x) / GAP_COARSE) * GAP_COARSE,
        y: Math.round((e.clientY + scroll.y) / GAP_COARSE) * GAP_COARSE,
        radius: 0,
        maxRadius: 360,
        age: 0,
        life: RIPPLE_LIFE,
        amplitude: 25,
      });
      if (ripples.length > 4) ripples.shift();
      wake();
    };

    const themeObserver = new MutationObserver(() => {
      dirty = true;
      wake();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave);
    window.addEventListener('click', onClick, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    resize();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      window.removeEventListener('click', onClick);
      window.removeEventListener('resize', resize);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="fixed inset-0 w-full h-full pointer-events-none -z-10 bg-transparent"
      id="interactive-blueprint-grid"
    />
  );
}
