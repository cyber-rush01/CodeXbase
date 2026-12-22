import type { RelicSlug } from './glassCubePresets';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays a short procedural harmonic chime tailored to each 3D trophy's material character.
 * Zero external audio assets; fails silently if audio is unavailable.
 */
export function playRelicPulseChime(slug: RelicSlug): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord =
      slug === 'ember-gear'
        ? [220, 329.63, 440] // Warm mechanical A-fifth forge chime
        : slug === 'tide-prism'
          ? [523.25, 659.25, 987.77] // Crystalline C-major sapphire harmonic
          : [440, 554.37, 880]; // Electric cyan A-major resonant chime

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = slug === 'ember-gear' && idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.035);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.055 / (idx + 1), now + idx * 0.035 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.035 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.58);
    });
  } catch {
    // Ignore browser autoplay restrictions gracefully
  }
}
