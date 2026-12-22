import { Moon, Sun } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  MOTION_EASE_IN_OUT,
  MOTION_EASE_OUT,
  MOTION_TIMING,
  compute3DTiltAngles,
  computeMagneticDelta,
  computeParallaxOffset,
  computeStaggerDelay,
} from '../core/motionMath';
import type { ThemeMode } from '../core/theme';

/**
 * Originkit-inspired Cursor Spotlight Card:
 * Tracks pointer position cleanly via CSS custom properties without React re-renders.
 */
interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  accent?: 'cobalt' | 'emerald' | 'amber';
}

const ACCENT_RGBA: Record<NonNullable<SpotlightCardProps['accent']>, string> = {
  cobalt: 'rgba(144, 167, 168, 0.10)',
  emerald: 'rgba(16, 185, 129, 0.14)',
  amber: 'rgba(192, 32, 66, 0.16)',
};

export function SpotlightCard({
  children,
  accent = 'cobalt',
  className = '',
  onMouseMove,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  const handleMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!reducedMotion && cardRef.current) {
        const rect = cardRef.current.getBoundingClientRect();
        cardRef.current.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
        cardRef.current.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
      }
      onMouseMove?.(e);
    },
    [onMouseMove, reducedMotion],
  );

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      style={{ '--spot-color': ACCENT_RGBA[accent] } as React.CSSProperties}
      className={`spotlight-card group relative overflow-hidden ${className}`}
      {...rest}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(280px circle at var(--spot-x, 50%) var(--spot-y, 50%), var(--spot-color), transparent 70%)',
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Spring-driven 3D Perspective Tilt + Dynamic Specular Sheen for Relic Artwork (zero re-renders).
 */
interface TiltRelicFrameProps {
  children: ReactNode;
  className?: string;
  maxTiltDeg?: number;
  ambientFloat?: boolean;
  floatPhase?: number;
}

export function TiltRelicFrame({
  children,
  className = '',
  maxTiltDeg = 11,
  ambientFloat = false,
  floatPhase = 0,
}: TiltRelicFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const hoveredRef = useRef(false);

  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rawRz = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawScale = useMotionValue(ambientFloat ? 1.045 : 1);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(50);
  const sheenOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRx, { stiffness: 220, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRy, { stiffness: 220, damping: 24, mass: 0.6 });
  const rotateZ = useSpring(rawRz, { stiffness: 180, damping: 24, mass: 0.6 });
  const floatY = useSpring(rawY, { stiffness: 140, damping: 22, mass: 0.7 });
  const scale = useSpring(rawScale, { stiffness: 280, damping: 24 });
  const sheenBackground = useMotionTemplate`radial-gradient(240px circle at ${sheenX}% ${sheenY}%, rgba(225, 29, 72, 0.22), rgba(255, 255, 255, 0.14) 35%, transparent 70%)`;

  useEffect(() => {
    if (!ambientFloat || reducedMotion || typeof window === 'undefined') {
      rawY.set(0);
      rawRz.set(0);
      rawScale.set(1);
      return;
    }

    const frame = frameRef.current;
    let disposed = false;
    let rafId = 0;
    let inView = true;
    const startMs = performance.now();

    const tick = (now: number) => {
      if (disposed) return;
      if (inView && !hoveredRef.current && document.visibilityState !== 'hidden') {
        const t = (now - startMs) / 1000;
        const yPx = Math.sin(t * 1.25 + floatPhase) * 5.5;
        const rx = Math.sin(t * 0.9 + floatPhase) * 3.2;
        const ry = Math.cos(t * 0.72 + floatPhase * 1.3) * 5.5;
        const rz = Math.sin(t * 0.55 + floatPhase * 0.7) * 1.25;
        rawY.set(yPx);
        rawRx.set(rx);
        rawRy.set(ry);
        rawRz.set(rz);
        rawScale.set(1.045);
      }
      if (inView) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const observer =
      frame && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                inView = entry.isIntersecting;
                if (inView && !rafId && !disposed) {
                  rafId = window.requestAnimationFrame(tick);
                }
              }
            },
            { threshold: 0.05 },
          )
        : null;

    if (frame) observer?.observe(frame);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [ambientFloat, floatPhase, rawRx, rawRy, rawRz, rawScale, rawY, reducedMotion]);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !frameRef.current) return;
    hoveredRef.current = true;
    const rect = frameRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const angles = compute3DTiltAngles(px, py, maxTiltDeg);
    rawRx.set(angles.rotateX);
    rawRy.set(angles.rotateY);
    rawRz.set(0);
    rawY.set(ambientFloat ? -4 : 0);
    rawScale.set(ambientFloat ? 1.07 : 1.03);
    sheenX.set(Math.round(px * 100));
    sheenY.set(Math.round(py * 100));
    sheenOpacity.set(1);
  };

  const handleLeave = () => {
    hoveredRef.current = false;
    rawRx.set(0);
    rawRy.set(0);
    rawRz.set(0);
    rawY.set(0);
    rawScale.set(ambientFloat && !reducedMotion ? 1.045 : 1);
    sheenOpacity.set(0);
  };

  return (
    <div
      ref={frameRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      data-testid="tilt-3d-frame"
      data-ambient-float={ambientFloat && !reducedMotion ? 'true' : 'false'}
      className={`relative overflow-hidden ${className}`}
      style={{ perspective: '820px' }}
    >
      <motion.div
        className="h-full w-full will-change-transform"
        style={
          reducedMotion
            ? undefined
            : {
                y: floatY,
                rotateX,
                rotateY,
                rotateZ,
                scale,
                transformStyle: 'preserve-3d',
              }
        }
      >
        {children}
      </motion.div>
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: sheenOpacity,
            background: sheenBackground,
          }}
        />
      )}
    </div>
  );
}

/**
 * Originkit-inspired Kinetic Dot Grid Backdrop with subtle cursor illumination.
 */
interface KineticGridBackdropProps {
  className?: string;
}

export function KineticGridBackdrop({ className = '' }: KineticGridBackdropProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;
    const parent = containerRef.current?.parentElement;
    if (!parent) return;

    const onMove = (e: globalThis.MouseEvent) => {
      if (!containerRef.current) return;
      const rect = parent.getBoundingClientRect();
      containerRef.current.style.setProperty('--grid-x', `${e.clientX - rect.left}px`);
      containerRef.current.style.setProperty('--grid-y', `${e.clientY - rect.top}px`);
    };
    parent.addEventListener('mousemove', onMove);
    return () => parent.removeEventListener('mousemove', onMove);
  }, [reducedMotion]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div className="kinetic-dot-grid absolute inset-0 opacity-60" />
      <div
        className="kinetic-dot-grid-glow absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          maskImage:
            'radial-gradient(240px circle at var(--grid-x, 50%) var(--grid-y, 50%), black, transparent 75%)',
          WebkitMaskImage:
            'radial-gradient(240px circle at var(--grid-x, 50%) var(--grid-y, 50%), black, transparent 75%)',
        }}
      />
    </div>
  );
}

/**
 * Originkit-inspired Scramble Text Reveal:
 * Accessible (sr-only keeps exact text immediately available for screen readers & tests).
 */
interface ScrambleTextProps {
  text: string;
  className?: string;
  durationMs?: number;
}

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%*';

export function ScrambleText({ text, className = '', durationMs = 360 }: ScrambleTextProps) {
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(text);

  useEffect(() => {
    if (reducedMotion) {
      setRendered(text);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const lockedCount = Math.floor(progress * text.length);

      let out = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === ' ' || ch === '·' || i < lockedCount) {
          out += ch;
        } else {
          out += GLYPHS[(i + Math.floor(now / 36)) % GLYPHS.length];
        }
      }
      setRendered(out);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setRendered(text);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [text, durationMs, reducedMotion]);

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{rendered}</span>
    </span>
  );
}

/**
 * Originkit-inspired Particle / Star Burst Effect on Quest Clear, Milestone Met, or Relic Mint.
 */
interface CelebrationBurstProps {
  burstKey: number | string;
}

export function CelebrationBurst({ burstKey }: CelebrationBurstProps) {
  const reducedMotion = useReducedMotion();

  const particles = useMemo(() => {
    const colors = ['#C02042', '#90132F', '#90A7A8', '#3F5859'];
    return Array.from({ length: 14 }, (_, idx) => {
      const angle = (idx / 14) * Math.PI * 2;
      const dist = 36 + (idx % 3) * 18;
      return {
        id: idx,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist - 10,
        rotate: (idx * 45) % 360,
        color: colors[idx % colors.length],
        size: idx % 2 === 0 ? 6 : 4,
      };
    });
  }, []);

  if (reducedMotion) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute right-10 top-1/2 z-20 -translate-y-1/2"
    >
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.6, rotate: 0 }}
          animate={{
            opacity: 0,
            x: p.x,
            y: p.y,
            scale: 1.1,
            rotate: p.rotate,
          }}
          transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
          className="absolute block rounded-[2px]"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Originkit-inspired Blinking Squares Backdrop:
 * Subtle architectural square matrix that gently breathes in opacity (compositor-only).
 */
interface BlinkingSquaresBackdropProps {
  className?: string;
}

const SQUARE_CELLS = [
  { x: 6, y: 12, dur: '3.8s', delay: '0.2s', tone: 'sky' },
  { x: 18, y: 28, dur: '4.6s', delay: '1.1s', tone: 'slate' },
  { x: 26, y: 10, dur: '5.1s', delay: '0.6s', tone: 'sky' },
  { x: 38, y: 22, dur: '4.1s', delay: '1.7s', tone: 'slate' },
  { x: 52, y: 14, dur: '4.9s', delay: '0.4s', tone: 'sky' },
  { x: 64, y: 30, dur: '3.6s', delay: '1.4s', tone: 'slate' },
  { x: 74, y: 12, dur: '4.4s', delay: '0.8s', tone: 'sky' },
  { x: 86, y: 24, dur: '5.2s', delay: '2.0s', tone: 'slate' },
  { x: 12, y: 68, dur: '4.5s', delay: '0.9s', tone: 'slate' },
  { x: 28, y: 78, dur: '3.9s', delay: '1.6s', tone: 'sky' },
  { x: 46, y: 70, dur: '4.8s', delay: '0.3s', tone: 'slate' },
  { x: 68, y: 76, dur: '4.0s', delay: '1.3s', tone: 'sky' },
  { x: 82, y: 66, dur: '4.7s', delay: '0.5s', tone: 'slate' },
  { x: 92, y: 80, dur: '3.7s', delay: '1.8s', tone: 'sky' },
];

export function BlinkingSquaresBackdrop({ className = '' }: BlinkingSquaresBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {SQUARE_CELLS.map((cell, idx) => (
        <span
          key={idx}
          className={`blink-square-cell absolute h-2.5 w-2.5 rounded-[2px] ${
            cell.tone === 'sky' ? 'bg-[#C02042]/35' : 'bg-[#3F5859]/35'
          }`}
          style={
            {
              left: `${cell.x}%`,
              top: `${cell.y}%`,
              '--blink-dur': cell.dur,
              '--blink-delay': cell.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/**
 * Originkit-inspired Pixel Reveal wrapper:
 * Smoothly reveals refreshed preview content with a crisp staggered pixel-tile curtain.
 */
interface PixelRevealProps {
  revealKey: string | number;
  children: ReactNode;
  className?: string;
}

export function PixelReveal({ revealKey, children, className = '' }: PixelRevealProps) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      key={revealKey}
      initial={reducedMotion ? false : { opacity: 0, y: 6, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Originkit-inspired Weight Hover Typography:
 * Subtle letter emphasis wave on hover without reflowing surrounding lines.
 */
interface WeightHoverTextProps {
  text: string;
  className?: string;
}

export function WeightHoverText({ text, className = '' }: WeightHoverTextProps) {
  const reducedMotion = useReducedMotion();
  if (reducedMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={`inline-block ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-block">
        {text.split('').map((ch, idx) => (
          <span
            key={`${idx}-${ch}`}
            className="inline-block transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:text-[#FB374F]"
          >
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Animated Sun / Moon Theme Toggle Button.
 */
interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  className?: string;
}

export function ThemeToggle({ theme, onToggle, className = '' }: ThemeToggleProps) {
  const reducedMotion = useReducedMotion();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      data-testid="theme-toggle"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`tactile-press inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-[#D11936] dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#F4F7F7] dark:hover:border-[#90A7A8]/70 dark:hover:bg-[#182528] dark:hover:text-[#E84366] cursor-pointer shrink-0 ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={reducedMotion ? false : { rotate: -35, scale: 0.8, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reducedMotion ? undefined : { rotate: 35, scale: 0.8, opacity: 0 }}
            transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_IN_OUT }}
            className="inline-flex"
          >
            <Sun className="h-4 w-4 text-zinc-200" aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={reducedMotion ? false : { rotate: 35, scale: 0.8, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reducedMotion ? undefined : { rotate: -35, scale: 0.8, opacity: 0 }}
            transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_IN_OUT }}
            className="inline-flex"
          >
            <Moon className="h-4 w-4 text-zinc-700" aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

/**
 * Smooth View Transition Container between tabs.
 */
interface MotionPageContainerProps {
  pageKey: string;
  children: ReactNode;
}

export function MotionPageContainer({ pageKey, children }: MotionPageContainerProps) {
  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pageKey}
        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
        transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_OUT }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Staggered Entrance Reveal Card (viewport-aware) with subtle elevation on hover.
 */
interface AnimatedRevealCardProps {
  index?: number;
  children: ReactNode;
  className?: string;
}

export function AnimatedRevealCard({
  index = 0,
  children,
  className = '',
}: AnimatedRevealCardProps) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.99 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      whileHover={reducedMotion ? undefined : { y: -2, transition: { duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_OUT } }}
      transition={{
        duration: MOTION_TIMING.milestoneSec,
        delay: reducedMotion ? 0 : computeStaggerDelay(index, 0.045, 6),
        ease: MOTION_EASE_OUT,
      }}
      className={`origin-top ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth animated integer counter for XP, streaks, and cleared counts.
 */
export function AnimatedCounter({
  value,
  durationMs = 460,
}: {
  value: number;
  durationMs?: number;
}) {
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = value;
    if (reducedMotion || startVal === value) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs, reducedMotion]);

  return <>{display}</>;
}

/**
 * Smoothly animated progress bar fill.
 */
export function AnimatedProgressBar({
  pct,
  barClassName = 'bg-[#D11936] dark:bg-[#C02042]',
  trackClassName = 'bg-zinc-200 dark:bg-[#162224]',
  heightClassName = 'h-1.5',
  ariaLabel,
}: {
  pct: number;
  barClassName?: string;
  trackClassName?: string;
  heightClassName?: string;
  ariaLabel?: string;
}) {
  const reducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, pct));

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full overflow-hidden rounded-full ${trackClassName} ${heightClassName}`}
    >
      <motion.div
        initial={reducedMotion ? false : { scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: MOTION_TIMING.milestoneSec, ease: MOTION_EASE_OUT }}
        className={`h-full w-full origin-left rounded-full ${barClassName}`}
      />
    </div>
  );
}

/**
 * Scroll-progress hairline bar pinned along the very top of the viewport.
 */
export function ScrollProgressBar() {
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  if (reducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      data-testid="scroll-progress-bar"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#90132F] via-[#C02042] to-[#90A7A8]"
      style={{ scaleX }}
    />
  );
}

/**
 * Viewport Scroll Parallax Layer: smoothly translates children vertically by depth relative to scroll.
 */
interface ParallaxLayerProps {
  targetRef: RefObject<HTMLElement | null>;
  depth?: number;
  rangePx?: number;
  children: ReactNode;
  className?: string;
}

export function ParallaxLayer({
  targetRef,
  depth = 1,
  rangePx = 28,
  children,
  className = '',
}: ParallaxLayerProps) {
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, (p) =>
    reducedMotion ? 0 : computeParallaxOffset(p, rangePx, depth),
  );

  return (
    <motion.div style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/**
 * Pointer-driven Parallax Wrapper for ambient background layers.
 */
interface PointerParallaxLayerProps {
  children: ReactNode;
  strengthPx?: number;
  className?: string;
}

export function PointerParallaxLayer({
  children,
  strengthPx = 14,
  className = '',
}: PointerParallaxLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 140, damping: 24 });
  const y = useSpring(rawY, { stiffness: 140, damping: 24 });

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;
    const parent = containerRef.current?.parentElement;
    if (!parent) return;

    const handleMove = (e: globalThis.MouseEvent) => {
      const rect = parent.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      rawX.set(-nx * strengthPx);
      rawY.set(-ny * strengthPx);
    };

    const handleLeave = () => {
      rawX.set(0);
      rawY.set(0);
    };

    parent.addEventListener('mousemove', handleMove);
    parent.addEventListener('mouseleave', handleLeave);
    return () => {
      parent.removeEventListener('mousemove', handleMove);
      parent.removeEventListener('mouseleave', handleLeave);
    };
  }, [rawX, rawY, reducedMotion, strengthPx]);

  return (
    <motion.div
      ref={containerRef}
      aria-hidden="true"
      style={reducedMotion ? undefined : { x, y }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Interactive 3D Perspective Card Surface with damped spring tilt & ambient elevation.
 */
interface Tilt3DCardProps {
  children: ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

export function Tilt3DCard({
  children,
  className = '',
  maxTiltDeg = 6,
}: Tilt3DCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rotateX = useSpring(rawRx, { stiffness: 220, damping: 24, mass: 0.7 });
  const rotateY = useSpring(rawRy, { stiffness: 220, damping: 24, mass: 0.7 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const angles = compute3DTiltAngles(px, py, maxTiltDeg);
    rawRx.set(angles.rotateX);
    rawRy.set(angles.rotateY);
  };

  const handleLeave = () => {
    rawRx.set(0);
    rawRy.set(0);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ perspective: '960px' }}
      className={className}
    >
      <motion.div
        className="h-full w-full will-change-transform"
        style={
          reducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Magnetic Hover Wrapper: pulls interactive buttons gently toward cursor with spring snap-back.
 */
interface MagneticWrapperProps {
  children: ReactNode;
  className?: string;
  pullPx?: number;
}

export function MagneticWrapper({
  children,
  className = '',
  pullPx = 6,
}: MagneticWrapperProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 20, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 320, damping: 20, mass: 0.5 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const nx = (e.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width / 2);
    const ny = (e.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height / 2);
    const delta = computeMagneticDelta(nx, ny, pullPx);
    rawX.set(delta.x);
    rawY.set(delta.y);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={reducedMotion ? undefined : { x, y }}
      className={`inline-flex ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-triggered Entrance Reveal Wrapper for full sections.
 */
interface ScrollRevealSectionProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function ScrollRevealSection({
  children,
  className = '',
  delay = 0,
}: ScrollRevealSectionProps) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: MOTION_TIMING.milestoneSec,
        delay: reducedMotion ? 0 : delay,
        ease: MOTION_EASE_OUT,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth Orbital SVG Pulse Loader for session boot and workspace initialization.
 */
export function OrbitalPulseLoader({
  label = 'Loading CodeXbase...',
  sublabel,
}: {
  label?: string;
  sublabel?: string;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="flex flex-col items-center justify-center text-center">
      <div className="relative flex h-12 w-12 items-center justify-center">
        <motion.svg
          viewBox="0 0 48 48"
          className="h-12 w-12"
          animate={reducedMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="text-zinc-200 dark:text-[#3F5859]"
          />
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="42 96"
            className="text-[#D11936] dark:text-[#C02042]"
          />
        </motion.svg>
        <motion.span
          aria-hidden="true"
          animate={reducedMotion ? undefined : { scale: [0.85, 1.2, 0.85], opacity: [0.65, 1, 0.65] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute h-2.5 w-2.5 rounded-full bg-[#D11936] dark:bg-[#C02042]"
        />
      </div>
      <p className="mt-3 font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
        {label}
      </p>
      {sublabel && (
        <p className="mt-1 text-xs text-zinc-500 dark:text-[#90A7A8]">{sublabel}</p>
      )}
    </div>
  );
}

/**
 * Structured Shimmer Skeleton Loader for cards and workspace panels.
 */
export function CodeXShimmerSkeleton({
  variant = 'cards',
}: {
  variant?: 'cards' | 'workspace';
}) {
  if (variant === 'workspace') {
    return (
      <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/55 dark:bg-[#080D0F]">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="codex-shimmer h-3 w-36 rounded bg-zinc-200 dark:bg-[#162224]" />
            <div className="codex-shimmer h-6 w-2/3 rounded bg-zinc-200 dark:bg-[#162224]" />
          </div>
          <div className="codex-shimmer h-8 w-28 rounded-lg bg-zinc-200 dark:bg-[#162224]" />
        </div>
        <div className="codex-shimmer h-4 w-full rounded bg-zinc-100 dark:bg-[#10181A]" />
        <div className="codex-shimmer h-4 w-5/6 rounded bg-zinc-100 dark:bg-[#10181A]" />
        <div className="codex-shimmer h-48 w-full rounded-lg bg-zinc-900/10 dark:bg-[#020103]" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-[#3F5859]/55 dark:bg-[#080D0F]"
        >
          <div className="codex-shimmer aspect-square w-full rounded-lg bg-zinc-200 dark:bg-[#162224]" />
          <div className="codex-shimmer h-3 w-28 rounded bg-zinc-200 dark:bg-[#162224]" />
          <div className="codex-shimmer h-5 w-44 rounded bg-zinc-200 dark:bg-[#162224]" />
          <div className="codex-shimmer h-10 w-full rounded bg-zinc-100 dark:bg-[#10181A]" />
        </div>
      ))}
    </div>
  );
}

/**
 * Compact inline spinner for async button submission states.
 */
export function InlineSpinner({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`animate-spin ${className}`}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Animated SVG draw-in checkmark micro-interaction.
 */
export function AnimatedCheckmark({ checked }: { checked: boolean }) {
  const reducedMotion = useReducedMotion();

  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" aria-hidden="true">
      {checked && (
        <motion.path
          d="M2.2 6.3L4.8 8.9L9.8 3.3"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
    </svg>
  );
}


