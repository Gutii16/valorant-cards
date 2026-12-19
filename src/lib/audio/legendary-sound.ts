"use client";

const SOUND_MUTE_STORAGE_KEY = "vc_legendary_sound_muted";

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

export function isLegendarySoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setLegendarySoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

/**
 * Plays a triumphant jackpot / "premio" fanfare chime using Web Audio API
 * whenever a user reveals a LEGENDARY card. Zero external audio dependencies.
 */
export function playLegendaryRewardSound(): void {
  if (isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.32, now);
    master.connect(ctx.destination);

    // 1. Subtle low-end tactical punch
    const punchOsc = ctx.createOscillator();
    const punchGain = ctx.createGain();
    punchOsc.type = "sine";
    punchOsc.frequency.setValueAtTime(160, now);
    punchOsc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
    punchGain.gain.setValueAtTime(0.45, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    punchOsc.connect(punchGain);
    punchGain.connect(master);
    punchOsc.start(now);
    punchOsc.stop(now + 0.25);

    // 2. Celebratory rising "premio / jackpot" arpeggio (C5 -> E5 -> G5 -> B5 -> C6 -> E6)
    const notes: Array<{ freq: number; offset: number; duration: number; peak: number }> = [
      { freq: 523.25, offset: 0.0, duration: 0.22, peak: 0.32 }, // C5
      { freq: 659.25, offset: 0.075, duration: 0.24, peak: 0.34 }, // E5
      { freq: 783.99, offset: 0.15, duration: 0.26, peak: 0.36 }, // G5
      { freq: 987.77, offset: 0.225, duration: 0.28, peak: 0.34 }, // B5
      { freq: 1046.5, offset: 0.3, duration: 0.65, peak: 0.42 }, // C6 (main jackpot ring)
      { freq: 1318.51, offset: 0.38, duration: 0.72, peak: 0.36 }, // E6 (sparkle top)
    ];

    for (const note of notes) {
      const start = now + note.offset;

      // Warm triangle body
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(note.freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(note.peak, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + note.duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + note.duration + 0.02);

      // Bright bell overtone (+1 octave sine)
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(note.freq * 2, start);
      bellGain.gain.setValueAtTime(0.0001, start);
      bellGain.gain.linearRampToValueAtTime(note.peak * 0.28, start + 0.012);
      bellGain.gain.exponentialRampToValueAtTime(0.0008, start + note.duration * 0.75);
      bell.connect(bellGain);
      bellGain.connect(master);
      bell.start(start);
      bell.stop(start + note.duration * 0.8);
    }

    // 3. Final shimmering radiant chord tail (G5 + C6 + G6)
    const chordStart = now + 0.42;
    for (const freq of [783.99, 1046.5, 1567.98]) {
      const shimmer = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmer.type = "sine";
      shimmer.frequency.setValueAtTime(freq, chordStart);
      shimmerGain.gain.setValueAtTime(0.0001, chordStart);
      shimmerGain.gain.linearRampToValueAtTime(0.14, chordStart + 0.05);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0008, chordStart + 0.85);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(master);
      shimmer.start(chordStart);
      shimmer.stop(chordStart + 0.88);
    }
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}
