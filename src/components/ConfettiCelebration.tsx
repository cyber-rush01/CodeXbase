import { Award, X } from 'lucide-react';
import { useMemo } from 'react';

interface ConfettiCelebrationProps {
  active: boolean;
  celebrationKey: number;
  level: number;
  xp: number;
  nextThreshold: number;
  onDismiss: () => void;
}

const CONFETTI_COLORS = ['#D11936', '#E11D48', '#FB7185', '#F4F4F6', '#71717A'];

export function ConfettiCelebration({
  active,
  celebrationKey,
  level,
  xp,
  nextThreshold,
  onDismiss,
}: ConfettiCelebrationProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 42 }, (_, idx) => {
        const leftPct = (idx * 2.38 + (idx % 5) * 1.4) % 98;
        const delayMs = (idx % 8) * 65;
        const durationMs = 2200 + (idx % 6) * 180;
        const driftPx = ((idx % 2 === 0 ? 1 : -1) * (18 + (idx % 7) * 12));
        const rotDeg = (idx % 2 === 0 ? 1 : -1) * (360 + (idx % 5) * 120);
        const width = idx % 3 === 0 ? 10 : 7;
        const height = idx % 2 === 0 ? 12 : 6;
        const color = CONFETTI_COLORS[idx % CONFETTI_COLORS.length];
        return {
          id: idx,
          leftPct,
          delayMs,
          durationMs,
          driftPx,
          rotDeg,
          width,
          height,
          color,
        };
      }),
    [],
  );

  if (!active) return null;

  return (
    <div
      key={celebrationKey}
      data-testid="xp-confetti-overlay"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {pieces.map((p) => (
        <span
          key={p.id}
          aria-hidden="true"
          className="confetti-piece absolute -top-4 block rounded-[2px]"
          style={
            {
              left: `${p.leftPct}%`,
              width: `${p.width}px`,
              height: `${p.height}px`,
              backgroundColor: p.color,
              animationDelay: `${p.delayMs}ms`,
              animationDuration: `${p.durationMs}ms`,
              '--confetti-dx': `${p.driftPx}px`,
              '--confetti-rot': `${p.rotDeg}deg`,
            } as React.CSSProperties
          }
        />
      ))}

      <div className="pointer-events-auto fixed bottom-4 right-4 left-4 sm:left-auto sm:bottom-5 sm:right-5 sm:max-w-sm rounded-xl border border-emerald-200 bg-white p-4 shadow-lg dark:border-emerald-800/70 dark:bg-[#080D0F]">
        <div role="status" data-testid="xp-threshold-banner" className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
            <Award className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
              XP Threshold Reached · Level {level}
            </p>
            <p className="mt-0.5 font-mono text-xs text-zinc-600 tabular-nums dark:text-[#90A7A8]">
              {xp} XP total · Next threshold: {nextThreshold} XP
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss level up notification"
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-[#182528] dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
