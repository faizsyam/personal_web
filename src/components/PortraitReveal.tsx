import React, { useRef, useEffect, useCallback } from 'react';

interface TrailPoint {
  x: number;
  y: number;
  t: number; // timestamp (ms) the point was laid down
}

interface PortraitRevealProps {
  baseSrc: string;
  revealSrc: string;
  alt: string;
  className?: string;
  aspectRatioClass?: string;
}

const MAX_POINTS = 12;
const RADIUS = 55;
/** How long a trail point takes to fade out once laid down */
const FADE_MS = 650;

/**
 * Cursor trail that reveals a second image.
 *
 * One reveal layer, masked by a stack of radial gradients (one per trail
 * point), updated with a single style write per frame. The rAF loop only
 * runs while there is a trail to draw, so the component costs nothing when
 * idle.
 */
export default function PortraitReveal({
  baseSrc,
  revealSrc,
  alt,
  className = "",
  aspectRatioClass = "aspect-[4/5]"
}: PortraitRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const rafRef = useRef<number | null>(null);
  /** While the pointer rests inside, the newest point stays fully revealed */
  const insideRef = useRef(false);

  const draw = useCallback(() => {
    rafRef.current = null;
    const el = revealRef.current;
    if (!el) return;

    const now = performance.now();
    const pinned = insideRef.current ? trailRef.current[trailRef.current.length - 1] : undefined;
    const trail = trailRef.current.filter((p) => p === pinned || now - p.t < FADE_MS);
    trailRef.current = trail;

    if (trail.length === 0) {
      el.style.maskImage = '';
      el.style.webkitMaskImage = '';
      el.style.opacity = '0';
      return;
    }

    // Newest point on top; each fades and shrinks a little with age
    const layers = trail.map((p) => {
      const life = p === pinned ? 1 : 1 - (now - p.t) / FADE_MS; // 1 → 0
      const eased = life * life * (3 - 2 * life); // smoothstep
      const r = RADIUS * (0.75 + 0.25 * eased);
      return `radial-gradient(circle ${r.toFixed(1)}px at ${p.x.toFixed(1)}px ${p.y.toFixed(1)}px, rgba(0,0,0,${eased.toFixed(3)}) ${(r - 1.5).toFixed(1)}px, transparent ${r.toFixed(1)}px)`;
    });
    const mask = layers.join(',');
    el.style.maskImage = mask;
    el.style.webkitMaskImage = mask;
    el.style.opacity = '1';

    // Keep animating only while something is still fading
    if (trail.some((p) => p !== pinned)) rafRef.current = requestAnimationFrame(draw);
  }, []);

  const schedule = useCallback(() => {
    if (rafRef.current === null) rafRef.current = requestAnimationFrame(draw);
  }, [draw]);

  const addPoint = useCallback((clientX: number, clientY: number) => {
    // Measured per event: the parent card lifts while hovered, and a clean
    // layout makes this read cheap.
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;

    const trail = trailRef.current;
    trail.push({ x, y, t: performance.now() });
    if (trail.length > MAX_POINTS) trail.shift();
    schedule();
  }, [schedule]);

  // Pointer left: let the pinned point start fading like the rest
  const release = useCallback(() => {
    insideRef.current = false;
    const last = trailRef.current[trailRef.current.length - 1];
    if (last) last.t = performance.now();
    schedule();
  }, [schedule]);

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => { insideRef.current = true; }}
      onMouseMove={(e: React.MouseEvent) => { insideRef.current = true; addPoint(e.clientX, e.clientY); }}
      onMouseLeave={() => release()}
      onTouchStart={() => { insideRef.current = true; }}
      onTouchMove={(e: React.TouchEvent) => {
        const t = e.touches[0];
        addPoint(t.clientX, t.clientY);
      }}
      onTouchEnd={() => release()}
      className={`relative w-full ${aspectRatioClass} rounded-xl overflow-hidden bg-surface/25 border border-surface/50 select-none cursor-crosshair group ${className}`}
    >
      {/* Decorative Blueprint Background Grid underneath everything */}
      <div className="absolute inset-0 bg-grid-fine opacity-[0.14] pointer-events-none z-0" />

      {/* Layer 1: Base Image (Slight grayscale/contrasty vintage view) */}
      <img
        src={baseSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-top filter contrast-[1.02] grayscale-[15%] transition-[scale] duration-700 ease-out-expo group-hover:scale-[1.03]"
      />

      {/* Subtle paper vignette layer */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/10 pointer-events-none mix-blend-overlay" />

      {/* Layer 2: Trail-revealed schematic image, a single masked layer */}
      <div
        ref={revealRef}
        aria-hidden
        className="absolute inset-0 pointer-events-none select-none z-10"
        style={{ opacity: 0 }}
      >
        <img
          src={revealSrc}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-top transition-[scale] duration-700 ease-out-expo group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-grid-fine opacity-[0.35] bg-cyan-500/10 mix-blend-screen pointer-events-none" />
      </div>
    </div>
  );
}
