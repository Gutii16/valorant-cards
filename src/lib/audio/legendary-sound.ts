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
 * Plays a soft, crisp emerald-tier 2-note chime whenever a user reveals an UNCOMMON card.
 * Respects the mute preference on the web unless `ignoreMutePreference` is set.
 */
export function playUncommonRewardSound(options?: {
  volume?: number;
  ignoreMutePreference?: boolean;
}): void {
  if (!options?.ignoreMutePreference && isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const targetVolume =
      typeof options?.volume === "number" && Number.isFinite(options.volume)
        ? Math.max(0.03, Math.min(1, options.volume))
        : 0.06;

    const scheduleChime = () => {
      const now = ctx.currentTime + 0.015;
      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(ctx.destination);

      // Soft emerald-tier 2-note chime: D5 -> A5
      const notes: Array<{ freq: number; offset: number; dur: number }> = [
        { freq: 587.33, offset: 0.0, dur: 0.16 },
        { freq: 880.0, offset: 0.065, dur: 0.26 },
      ];

      for (const note of notes) {
        const start = now + note.offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(note.freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.4, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + note.dur);

        osc.connect(gain);
        gain.connect(master);

        osc.start(start);
        osc.stop(start + note.dur + 0.02);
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
 * Plays a crisp, subtle blue-tier chime whenever a user reveals a RARE card.
 * Respects the mute preference on the web unless `ignoreMutePreference` is set.
 */
export function playRareRewardSound(options?: {
  volume?: number;
  ignoreMutePreference?: boolean;
}): void {
  if (!options?.ignoreMutePreference && isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const targetVolume =
      typeof options?.volume === "number" && Number.isFinite(options.volume)
        ? Math.max(0.04, Math.min(1, options.volume))
        : 0.08;

    const scheduleChime = () => {
      const now = ctx.currentTime + 0.015;
      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(ctx.destination);

      // Clean blue-tier 3-note chime: E5 -> G#5 -> B5
      const notes: Array<{ freq: number; offset: number; dur: number }> = [
        { freq: 659.25, offset: 0.0, dur: 0.22 },
        { freq: 830.61, offset: 0.07, dur: 0.25 },
        { freq: 987.77, offset: 0.14, dur: 0.42 },
      ];

      for (const note of notes) {
        const start = now + note.offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(note.freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.45, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + note.dur);

        osc.connect(gain);
        gain.connect(master);

        osc.start(start);
        osc.stop(start + note.dur + 0.02);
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
 * Plays a LOUD, triumphant royal trumpet fanfare + stadium celebration + golden chime cascade
 * whenever a ultra-rare GOD PACK (all 5 LEGENDARY cards) is pulled — both on the web
 * and in the OBS Pack Opening overlay.
 */
export function playGodPackCelebrationSound(options?: {
  volume?: number;
  ignoreMutePreference?: boolean;
}): void {
  if (!options?.ignoreMutePreference && isLegendarySoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const targetVolume =
      typeof options?.volume === "number" && Number.isFinite(options.volume)
        ? Math.max(0.1, Math.min(1, options.volume))
        : 0.45;

    const scheduleGodPackFanfare = () => {
      const now = ctx.currentTime + 0.02;

      // Broadcast limiter/compressor so the trumpets hit loud and punchy without harsh clipping
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-10, now);
      compressor.knee.setValueAtTime(10, now);
      compressor.ratio.setValueAtTime(8, now);
      compressor.attack.setValueAtTime(0.002, now);
      compressor.release.setValueAtTime(0.2, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      // Helper: Bright royal trumpet voice (triple detuned sawtooth + brass formant filter + vibrato)
      const playTrumpet = (
        freq: number,
        offset: number,
        duration: number,
        peak: number,
        withVibrato = false,
      ) => {
        const start = now + offset;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1100, start);
        filter.frequency.exponentialRampToValueAtTime(5600, start + 0.035);
        filter.frequency.exponentialRampToValueAtTime(2800, start + duration);
        filter.Q.setValueAtTime(2.4, start);

        const presence = ctx.createBiquadFilter();
        presence.type = "peaking";
        presence.frequency.setValueAtTime(2100, start);
        presence.gain.setValueAtTime(6, start);
        presence.Q.setValueAtTime(1.5, start);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(peak, start + 0.016);
        env.gain.setValueAtTime(peak * 0.9, start + Math.min(0.14, duration * 0.65));
        env.gain.exponentialRampToValueAtTime(0.0008, start + duration);

        filter.connect(presence);
        presence.connect(env);
        env.connect(master);

        let vibOsc: OscillatorNode | null = null;
        let vibGain: GainNode | null = null;
        if (withVibrato && duration > 0.45) {
          vibOsc = ctx.createOscillator();
          vibGain = ctx.createGain();
          vibOsc.frequency.setValueAtTime(5.6, start + 0.18);
          vibGain.gain.setValueAtTime(freq * 0.012, start + 0.18);
          vibOsc.connect(vibGain);
          vibOsc.start(start + 0.18);
          vibOsc.stop(start + duration + 0.05);
        }

        for (const detune of [-9, 0, 9]) {
          const osc = ctx.createOscillator();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, start);
          osc.detune.setValueAtTime(detune, start);
          if (vibGain) {
            vibGain.connect(osc.frequency);
          }
          osc.connect(filter);
          osc.start(start);
          osc.stop(start + duration + 0.04);
        }

        // Warm horn sub-octave body
        const hornBody = ctx.createOscillator();
        hornBody.type = "triangle";
        hornBody.frequency.setValueAtTime(freq * 0.5, start);
        hornBody.connect(filter);
        hornBody.start(start);
        hornBody.stop(start + duration + 0.04);
      };

      // Helper: Timpani / bass boom impact
      const playTimpaniHit = (offset: number, startFreq: number, endFreq: number, peak: number) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(startFreq, start);
        osc.frequency.exponentialRampToValueAtTime(endFreq, start + 0.36);
        g.gain.setValueAtTime(peak, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.44);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 0.46);
      };

      // Helper: Fireworks / cymbal crash shimmer
      const playCrash = (offset: number, dur: number, peak: number) => {
        const start = now + offset;
        const bufferSize = Math.floor(ctx.sampleRate * dur);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.exp((-i / bufferSize) * 3.2);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(3600, start);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(peak, start);
        nGain.gain.exponentialRampToValueAtTime(0.001, start + dur);

        noise.connect(hp);
        hp.connect(nGain);
        nGain.connect(master);
        noise.start(start);
      };

      // 1. Opening thunderous timpani + crash
      playTimpaniHit(0.0, 160, 42, 0.9);
      playCrash(0.0, 0.4, 0.28);

      // 2. Royal Trumpet Call: "TA-TA-TAAA! TA-TA-TA-TAAAAAA!!"
      // First phrase (0.0s - 0.65s)
      playTrumpet(523.25, 0.0, 0.14, 0.36); // C5
      playTrumpet(523.25, 0.15, 0.14, 0.38); // C5
      playTrumpet(523.25, 0.3, 0.14, 0.4); // C5
      playTrumpet(659.25, 0.45, 0.34, 0.45); // E5
      playTimpaniHit(0.45, 140, 48, 0.65);

      // Rising heroic bridge (0.82s - 1.25s)
      playTrumpet(587.33, 0.82, 0.13, 0.4); // D5
      playTrumpet(659.25, 0.96, 0.13, 0.42); // E5
      playTrumpet(783.99, 1.1, 0.16, 0.46); // G5
      playTimpaniHit(1.1, 150, 52, 0.72);

      // 3. GRAND STADIUM CLIMAX CHORD (t = 1.28s, sustained 1.55s with brass vibrato!)
      const climax = 1.28;
      playTimpaniHit(climax, 175, 40, 1.0);
      playCrash(climax, 0.95, 0.36);
      playTrumpet(261.63, climax, 1.45, 0.3, false); // C4 bass horn
      playTrumpet(523.25, climax, 1.45, 0.32, true); // C5
      playTrumpet(659.25, climax, 1.45, 0.3, true); // E5
      playTrumpet(783.99, climax, 1.5, 0.34, true); // G5
      playTrumpet(1046.5, climax, 1.6, 0.44, true); // C6 lead trumpet!

      // 4. Celebratory golden confetti/bell sparkle cascade
      const bells: Array<{ freq: number; offset: number; dur: number }> = [
        { freq: 1318.51, offset: 1.35, dur: 0.4 },
        { freq: 1567.98, offset: 1.44, dur: 0.4 },
        { freq: 2093.0, offset: 1.53, dur: 0.5 },
        { freq: 2637.02, offset: 1.62, dur: 0.55 },
        { freq: 2093.0, offset: 1.74, dur: 0.5 },
        { freq: 2637.02, offset: 1.86, dur: 0.65 },
        { freq: 3135.96, offset: 1.98, dur: 0.85 },
      ];

      for (const b of bells) {
        const start = now + b.offset;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const bGain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(b.freq, start);
        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(b.freq * 1.5, start);

        bGain.gain.setValueAtTime(0.0001, start);
        bGain.gain.linearRampToValueAtTime(0.24, start + 0.01);
        bGain.gain.exponentialRampToValueAtTime(0.0008, start + b.dur);

        osc.connect(bGain);
        overtone.connect(bGain);
        bGain.connect(master);
        osc.start(start);
        overtone.start(start);
        osc.stop(start + b.dur + 0.02);
        overtone.stop(start + b.dur + 0.02);
      }
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(scheduleGodPackFanfare).catch(() => undefined);
    } else {
      scheduleGodPackFanfare();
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

/**
 * Plays a crisp tactical recycle + coin-clink sound when recycling duplicate cards.
 */
export function playRecycleSound(options?: {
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
        : 0.16;

    const schedule = () => {
      const now = ctx.currentTime + 0.01;
      const master = ctx.createGain();
      master.gain.setValueAtTime(targetVolume, now);
      master.connect(ctx.destination);

      // 1. Short crisp mechanical swoosh/crunch (filtered noise/saw drop)
      const swoosh = ctx.createOscillator();
      const swooshGain = ctx.createGain();
      swoosh.type = "triangle";
      swoosh.frequency.setValueAtTime(420, now);
      swoosh.frequency.exponentialRampToValueAtTime(160, now + 0.09);
      swooshGain.gain.setValueAtTime(0.001, now);
      swooshGain.gain.linearRampToValueAtTime(0.32, now + 0.012);
      swooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      swoosh.connect(swooshGain);
      swooshGain.connect(master);
      swoosh.start(now);
      swoosh.stop(now + 0.11);

      // 2. Bright double coin-clink chime (GutoCredits credited!)
      const coins: Array<{ freq: number; offset: number; dur: number }> = [
        { freq: 1174.66, offset: 0.07, dur: 0.16 }, // D6
        { freq: 1567.98, offset: 0.14, dur: 0.24 }, // G6
      ];
      for (const c of coins) {
        const start = now + c.offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(c.freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.36, start + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, start + c.dur);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + c.dur + 0.02);
      }
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(schedule).catch(() => undefined);
    } else {
      schedule();
    }
  } catch {
    // Gracefully ignore if browser blocks audio playback
  }
}
