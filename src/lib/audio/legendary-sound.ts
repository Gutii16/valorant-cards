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
 * Plays a bold, punchy "Premio Gordo / Grand Jackpot" fanfare using Web Audio API
 * whenever a user reveals a LEGENDARY card:
 *   1) Deep sub-bass impact hit + crisp metallic crash burst
 *   2) Brassy rising victory fanfare (G4 -> C5 -> E5 -> G5 -> BIG C6 CHORD!)
 *   3) Sparkling golden jackpot coin/bell cascade tail
 */
export function playLegendaryRewardSound(options?: {
  volume?: number;
  ignoreMutePreference?: boolean;
}): void {
  if (!options?.ignoreMutePreference && isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const targetVolume =
      typeof options?.volume === "number" && Number.isFinite(options.volume)
        ? Math.max(0.05, Math.min(1, options.volume))
        : 0.13;

    const scheduleFanfare = () => {
      const now = ctx.currentTime + 0.02;

      // Master dynamics compressor for loud, punchy, broadcast-clean output
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, now);
      compressor.knee.setValueAtTime(12, now);
      compressor.ratio.setValueAtTime(6, now);
      compressor.attack.setValueAtTime(0.003, now);
      compressor.release.setValueAtTime(0.22, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      // 1. Heavy sub-bass impact ("BOOM!")
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(140, now);
      subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.34);
      subGain.gain.setValueAtTime(0.85, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      subOsc.connect(subGain);
      subGain.connect(master);
      subOsc.start(now);
      subOsc.stop(now + 0.4);

      // Short bright cymbal/shimmer noise burst on impact & climax
      const playNoiseBurst = (startOffset: number, dur: number, peak: number) => {
        const bufferSize = Math.floor(ctx.sampleRate * dur);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.exp((-i / bufferSize) * 4.5);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(4200, now + startOffset);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(peak, now + startOffset);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);

        noise.connect(hp);
        hp.connect(nGain);
        nGain.connect(master);
        noise.start(now + startOffset);
      };
      playNoiseBurst(0.0, 0.22, 0.22);
      playNoiseBurst(0.36, 0.55, 0.26);

      // Helper for bold brass-synth note (detuned sawtooth + triangle through resonant filter)
      const playBrassHit = (
        freq: number,
        offset: number,
        duration: number,
        peak: number,
      ) => {
        const start = now + offset;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(900, start);
        filter.frequency.exponentialRampToValueAtTime(4200, start + 0.045);
        filter.frequency.exponentialRampToValueAtTime(1800, start + duration);
        filter.Q.setValueAtTime(1.8, start);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(peak, start + 0.018);
        env.gain.setValueAtTime(peak * 0.85, start + Math.min(0.12, duration * 0.45));
        env.gain.exponentialRampToValueAtTime(0.0008, start + duration);

        filter.connect(env);
        env.connect(master);

        for (const detune of [-7, 7]) {
          const saw = ctx.createOscillator();
          saw.type = "sawtooth";
          saw.frequency.setValueAtTime(freq, start);
          saw.detune.setValueAtTime(detune, start);
          saw.connect(filter);
          saw.start(start);
          saw.stop(start + duration + 0.03);
        }

        const body = ctx.createOscillator();
        body.type = "triangle";
        body.frequency.setValueAtTime(freq * 0.5, start);
        body.connect(filter);
        body.start(start);
        body.stop(start + duration + 0.03);
      };

      // 2. Classic Grand-Prize Fanfare: "TA-DA-DA-DAAAA!!"
      playBrassHit(392.0, 0.0, 0.14, 0.34); // G4
      playBrassHit(523.25, 0.1, 0.14, 0.38); // C5
      playBrassHit(659.25, 0.2, 0.14, 0.42); // E5
      playBrassHit(783.99, 0.3, 0.14, 0.44); // G5

      // 3. Big Climax Grand-Prize Chord at t = 0.38s (C5 + E5 + G5 + C6 + sub punch!)
      const climax = 0.38;
      const climaxSub = ctx.createOscillator();
      const climaxSubGain = ctx.createGain();
      climaxSub.type = "sine";
      climaxSub.frequency.setValueAtTime(130.81, now + climax); // C3
      climaxSub.frequency.exponentialRampToValueAtTime(65.41, now + climax + 0.9); // C2
      climaxSubGain.gain.setValueAtTime(0.55, now + climax);
      climaxSubGain.gain.exponentialRampToValueAtTime(0.001, now + climax + 1.05);
      climaxSub.connect(climaxSubGain);
      climaxSubGain.connect(master);
      climaxSub.start(now + climax);
      climaxSub.stop(now + climax + 1.08);

      playBrassHit(523.25, climax, 1.15, 0.28); // C5
      playBrassHit(659.25, climax, 1.15, 0.26); // E5
      playBrassHit(783.99, climax, 1.15, 0.28); // G5
      playBrassHit(1046.5, climax, 1.25, 0.38); // C6

      // 4. Golden Jackpot Bell / Coin Shower Cascade ("¡PREMIO GORDO!")
      const jackpotBells: Array<{ freq: number; offset: number; dur: number }> = [
        { freq: 1318.51, offset: 0.42, dur: 0.35 }, // E6
        { freq: 1567.98, offset: 0.5, dur: 0.35 }, // G6
        { freq: 2093.0, offset: 0.58, dur: 0.45 }, // C7
        { freq: 1567.98, offset: 0.67, dur: 0.35 }, // G6
        { freq: 2093.0, offset: 0.76, dur: 0.55 }, // C7
        { freq: 2637.02, offset: 0.86, dur: 0.75 }, // E7 (bright ringing peak)
      ];

      for (const b of jackpotBells) {
        const start = now + b.offset;
        const bell = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const bGain = ctx.createGain();

        bell.type = "sine";
        bell.frequency.setValueAtTime(b.freq, start);

        harmonic.type = "triangle";
        harmonic.frequency.setValueAtTime(b.freq * 1.5, start);

        bGain.gain.setValueAtTime(0.0001, start);
        bGain.gain.linearRampToValueAtTime(0.24, start + 0.008);
        bGain.gain.exponentialRampToValueAtTime(0.0008, start + b.dur);

        bell.connect(bGain);
        harmonic.connect(bGain);
        bGain.connect(master);

        bell.start(start);
        harmonic.start(start);
        bell.stop(start + b.dur + 0.02);
        harmonic.stop(start + b.dur + 0.02);
      }
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(scheduleFanfare).catch(() => undefined);
    } else {
      scheduleFanfare();
    }
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}

/**
 * Plays a crisp, bright chime whenever a user reveals an EPIC card.
 * Respects the mute preference on the web unless `ignoreMutePreference` is set (e.g. OBS overlays).
 */
export function playEpicRewardSound(options?: {
  volume?: number;
  ignoreMutePreference?: boolean;
}): void {
  if (!options?.ignoreMutePreference && isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const targetVolume =
      typeof options?.volume === "number" && Number.isFinite(options.volume)
        ? Math.max(0.05, Math.min(1, options.volume))
        : 0.11;

    const scheduleChime = () => {
      const now = ctx.currentTime + 0.015;
      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(ctx.destination);

      // Rising purple-tier shimmer arpeggio: A4 -> C#5 -> E5 -> A5 -> C#6
      const notes: Array<{ freq: number; offset: number; dur: number }> = [
        { freq: 440.0, offset: 0.0, dur: 0.28 },
        { freq: 554.37, offset: 0.075, dur: 0.3 },
        { freq: 659.25, offset: 0.15, dur: 0.35 },
        { freq: 880.0, offset: 0.225, dur: 0.65 },
        { freq: 1108.73, offset: 0.31, dur: 0.72 },
      ];

      for (const note of notes) {
        const start = now + note.offset;
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(note.freq, start);

        shimmer.type = "sine";
        shimmer.frequency.setValueAtTime(note.freq * 2, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.45, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + note.dur);

        osc.connect(gain);
        shimmer.connect(gain);
        gain.connect(master);

        osc.start(start);
        shimmer.start(start);
        osc.stop(start + note.dur + 0.02);
        shimmer.stop(start + note.dur + 0.02);
      }
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(scheduleChime).catch(() => undefined);
    } else {
      scheduleChime();
    }
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}

/**
 * Plays a sleek tactical pack-rip swoosh + card-fan chime for the OBS Pack Opening overlay.
 */
export function playPackOpenSound(options?: {
  volume?: number;
  ignoreMutePreference?: boolean;
}): void {
  if (!options?.ignoreMutePreference && isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const targetVolume =
      typeof options?.volume === "number" && Number.isFinite(options.volume)
        ? Math.max(0.05, Math.min(1, options.volume))
        : 0.45;

    const scheduleOpen = () => {
      const now = ctx.currentTime + 0.02;
      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(ctx.destination);

      // 1. Filtered noise whoosh (foil pack rip)
      const whooshDur = 0.28;
      const bufferSize = Math.floor(ctx.sampleRate * whooshDur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(3600, now + whooshDur);
      bp.Q.setValueAtTime(1.4, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.32, now + 0.09);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + whooshDur);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(master);
      noise.start(now);

      // 2. Soft low thump + crisp rising 3-note reveal chime
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(150, now + 0.12);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.34);
      tGain.gain.setValueAtTime(0.4, now + 0.12);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      thump.connect(tGain);
      tGain.connect(master);
      thump.start(now + 0.12);
      thump.stop(now + 0.38);

      const notes = [392.0, 523.25, 659.25];
      notes.forEach((freq, idx) => {
        const start = now + 0.18 + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.28, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(scheduleOpen).catch(() => undefined);
    } else {
      scheduleOpen();
    }
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}

/**
 * Plays a playful "¡Te hemos pillado!" tactical alert + cheeky descending slide
 * when the invasive "take a break" warning triggers after opening many packs.
 */
export function playCaughtYouWarningSound(): void {
  if (isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.14, now);
    master.connect(ctx.destination);

    // 1. Two quick tactical "busted!" alert chirps (high -> low)
    const chirps = [0.0, 0.16];
    for (const offset of chirps) {
      const start = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(920, start);
      osc.frequency.exponentialRampToValueAtTime(620, start + 0.1);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1800, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.32, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.13);
    }

    // 2. Cheeky comedic "te hemos pillado" descending brassy slide (D5 -> Bb4 -> G4)
    const slideNotes: Array<{ freq: number; endFreq: number; offset: number; dur: number }> = [
      { freq: 587.33, endFreq: 554.37, offset: 0.34, dur: 0.16 },
      { freq: 466.16, endFreq: 440.0, offset: 0.52, dur: 0.16 },
      { freq: 392.0, endFreq: 311.13, offset: 0.7, dur: 0.42 },
    ];

    for (const n of slideNotes) {
      const start = now + n.offset;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(n.freq, start);
      osc.frequency.exponentialRampToValueAtTime(n.endFreq, start + n.dur);

      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1400, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.35, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + n.dur);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + n.dur + 0.02);
    }
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}
