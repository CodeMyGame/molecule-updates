export type KotSoundId =
  | 'classic'
  | 'kitchen_bell'
  | 'triple_beep'
  | 'door_chime'
  | 'urgent_alarm'
  | 'rising_chord'
  | 'loud_siren'
  | 'kitchen_horn'
  | 'fire_bell'
  | 'double_klaxon'
  | 'mega_alert'
  | 'zomato_style'
  | 'swiggy_style'
  | 'rapido_style'
  | 'cab_dispatch'
  | 'instant_order'
  | 'continuous_ring';

export interface KotSoundOption {
  id: KotSoundId;
  label: string;
}

export const KOT_SOUND_OPTIONS: KotSoundOption[] = [
  { id: 'classic', label: 'Classic Buzz' },
  { id: 'kitchen_bell', label: 'Kitchen Bell' },
  { id: 'triple_beep', label: 'Triple Beep' },
  { id: 'door_chime', label: 'Warm Chime' },
  { id: 'urgent_alarm', label: 'Urgent Alert' },
  { id: 'rising_chord', label: 'Order Up' },
  { id: 'loud_siren', label: 'Loud Siren' },
  { id: 'kitchen_horn', label: 'Loud Horn' },
  { id: 'fire_bell', label: 'Rapid Bell' },
  { id: 'double_klaxon', label: 'Double Klaxon' },
  { id: 'mega_alert', label: 'Max Alert' },
  { id: 'zomato_style', label: 'Order Ring (Zomato-style)' },
  { id: 'swiggy_style', label: 'Kitchen Ring (Swiggy-style)' },
  { id: 'rapido_style', label: 'Rider Ping (Rapido-style)' },
  { id: 'cab_dispatch', label: 'Dispatch Alert (Cab-style)' },
  { id: 'instant_order', label: 'Instant Order (Flash-style)' },
  { id: 'continuous_ring', label: 'Loud Phone Ring' },
];

export function normalizeKotSoundId(raw?: string | null): KotSoundId {
  const match = KOT_SOUND_OPTIONS.find((o) => o.id === raw);
  return match ? match.id : 'classic';
}

/**
 * Creates a slight loudness booster (compressor + makeup gain) so loud kitchen
 * sounds cut cleanly through exhaust fans and chatter without harsh clipping.
 */
function createOutputBus(ctx: AudioContext, boost = 1.0): AudioNode {
  if (boost <= 1.0 || typeof ctx.createDynamicsCompressor !== 'function') {
    return ctx.destination;
  }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-16, ctx.currentTime);
  comp.knee.setValueAtTime(12, ctx.currentTime);
  comp.ratio.setValueAtTime(8, ctx.currentTime);
  comp.attack.setValueAtTime(0.003, ctx.currentTime);
  comp.release.setValueAtTime(0.12, ctx.currentTime);

  const makeup = ctx.createGain();
  makeup.gain.setValueAtTime(boost, ctx.currentTime);

  comp.connect(makeup);
  makeup.connect(ctx.destination);
  return comp;
}

function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  type: OscillatorType,
  startAt: number,
  duration: number,
  peakGain: number,
  attack = 0.015,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peakGain, startAt + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

function playSweep(
  ctx: AudioContext,
  dest: AudioNode,
  fromFreq: number,
  toFreq: number,
  type: OscillatorType,
  startAt: number,
  duration: number,
  peakGain: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromFreq, startAt);
  osc.frequency.linearRampToValueAtTime(toFreq, startAt + duration);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peakGain, startAt + 0.015);
  gain.gain.setValueAtTime(peakGain, startAt + Math.max(0.02, duration - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

/** Amplitude-modulated telephone-style trilling ring burst. */
function playTrillBurst(
  ctx: AudioContext,
  dest: AudioNode,
  freqA: number,
  freqB: number,
  startAt: number,
  duration: number,
  peakGain: number,
  trillRateHz = 20,
): void {
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();
  const carrierGain = ctx.createGain();
  const envGain = ctx.createGain();

  oscA.type = 'triangle';
  oscB.type = 'sine';
  oscA.frequency.setValueAtTime(freqA, startAt);
  oscB.frequency.setValueAtTime(freqB, startAt);

  lfo.type = 'square';
  lfo.frequency.setValueAtTime(trillRateHz, startAt);
  lfoDepth.gain.setValueAtTime(0.5, startAt);
  carrierGain.gain.setValueAtTime(0.5, startAt);

  lfo.connect(lfoDepth);
  lfoDepth.connect(carrierGain.gain);

  envGain.gain.setValueAtTime(0.0001, startAt);
  envGain.gain.exponentialRampToValueAtTime(peakGain, startAt + 0.015);
  envGain.gain.setValueAtTime(peakGain, startAt + Math.max(0.02, duration - 0.04));
  envGain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  oscA.connect(carrierGain);
  oscB.connect(carrierGain);
  carrierGain.connect(envGain);
  envGain.connect(dest);

  oscA.start(startAt);
  oscB.start(startAt);
  lfo.start(startAt);
  oscA.stop(startAt + duration + 0.02);
  oscB.stop(startAt + duration + 0.02);
  lfo.stop(startAt + duration + 0.02);
}

/** Plays a synthesized KOT notification sound on the provided running AudioContext. */
export function playKotSound(ctx: AudioContext, soundId: KotSoundId): void {
  const t0 = ctx.currentTime;

  switch (soundId) {
    case 'kitchen_bell': {
      const out = createOutputBus(ctx, 1.35);
      const strikes = [0, 0.55];
      for (const offset of strikes) {
        const s = t0 + offset;
        playTone(ctx, out, 1568, 'sine', s, 0.85, 0.72, 0.004);
        playTone(ctx, out, 3136, 'sine', s, 0.55, 0.35, 0.004);
        playTone(ctx, out, 4186, 'sine', s, 0.35, 0.2, 0.003);
        playTone(ctx, out, 2349, 'triangle', s, 0.28, 0.22, 0.003);
      }
      break;
    }

    case 'triple_beep': {
      const out = createOutputBus(ctx, 1.4);
      [0, 0.24, 0.48].forEach((offset) => {
        playTone(ctx, out, 1175, 'triangle', t0 + offset, 0.16, 0.82, 0.01);
        playTone(ctx, out, 2350, 'sine', t0 + offset, 0.14, 0.3, 0.01);
      });
      break;
    }

    case 'door_chime': {
      const out = createOutputBus(ctx, 1.25);
      playTone(ctx, out, 1046.5, 'sine', t0, 0.55, 0.65, 0.012);
      playTone(ctx, out, 2093, 'sine', t0, 0.35, 0.18, 0.012);
      playTone(ctx, out, 783.99, 'sine', t0 + 0.34, 0.8, 0.68, 0.012);
      playTone(ctx, out, 1567.98, 'sine', t0 + 0.34, 0.5, 0.16, 0.012);
      break;
    }

    case 'urgent_alarm': {
      const out = createOutputBus(ctx, 1.65);
      const cycles = [0, 0.34, 0.68, 1.02];
      cycles.forEach((offset, idx) => {
        const freq = idx % 2 === 0 ? 987.77 : 1318.51;
        playTone(ctx, out, freq, 'sawtooth', t0 + offset, 0.29, 0.48, 0.01);
        playTone(ctx, out, freq, 'square', t0 + offset, 0.29, 0.32, 0.01);
      });
      break;
    }

    case 'rising_chord': {
      const out = createOutputBus(ctx, 1.35);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = t0 + idx * 0.11;
        const dur = idx === notes.length - 1 ? 0.65 : 0.28;
        playTone(ctx, out, freq, 'triangle', start, dur, 0.58, 0.01);
        playTone(ctx, out, freq * 2, 'sine', start, dur * 0.7, 0.2, 0.01);
      });
      break;
    }

    case 'loud_siren': {
      const out = createOutputBus(ctx, 1.85);
      [0, 0.62, 1.24].forEach((offset) => {
        playSweep(ctx, out, 880, 1950, 'sawtooth', t0 + offset, 0.3, 0.62);
        playSweep(ctx, out, 1950, 880, 'square', t0 + offset + 0.3, 0.3, 0.48);
      });
      break;
    }

    case 'kitchen_horn': {
      const out = createOutputBus(ctx, 1.9);
      [0, 0.55].forEach((offset) => {
        const s = t0 + offset;
        [440, 554.37, 659.25, 880].forEach((f) => {
          playTone(ctx, out, f, 'sawtooth', s, 0.42, 0.32, 0.012);
          playTone(ctx, out, f * 1.008, 'sawtooth', s, 0.42, 0.22, 0.012);
        });
      });
      break;
    }

    case 'fire_bell': {
      const out = createOutputBus(ctx, 1.8);
      for (let i = 0; i < 8; i++) {
        const s = t0 + i * 0.14;
        playTone(ctx, out, 1760, 'triangle', s, 0.16, 0.78, 0.004);
        playTone(ctx, out, 2860, 'sine', s, 0.14, 0.55, 0.004);
        playTone(ctx, out, 3920, 'square', s, 0.11, 0.25, 0.003);
      }
      break;
    }

    case 'double_klaxon': {
      const out = createOutputBus(ctx, 1.9);
      [0, 0.65].forEach((offset) => {
        const s = t0 + offset;
        playTone(ctx, out, 1050, 'square', s, 0.45, 0.68, 0.008);
        playTone(ctx, out, 1575, 'sawtooth', s, 0.45, 0.46, 0.008);
        playTone(ctx, out, 2100, 'triangle', s, 0.45, 0.32, 0.008);
      });
      break;
    }

    case 'mega_alert': {
      const out = createOutputBus(ctx, 2.0);
      [0, 0.92, 1.84].forEach((burst) => {
        const s = t0 + burst;
        playTone(ctx, out, 1480, 'square', s, 0.18, 0.62, 0.006);
        playTone(ctx, out, 2217, 'sawtooth', s, 0.18, 0.5, 0.006);
        playTone(ctx, out, 1976, 'square', s + 0.21, 0.18, 0.65, 0.006);
        playTone(ctx, out, 2637, 'sawtooth', s + 0.21, 0.18, 0.48, 0.006);
        playSweep(ctx, out, 1200, 2400, 'sawtooth', s + 0.42, 0.38, 0.58);
      });
      break;
    }

    case 'zomato_style': {
      // Bright catchy restaurant-partner ringtone hook repeated twice
      const out = createOutputBus(ctx, 1.9);
      const pattern: [number, number, number][] = [
        [1318.51, 0.0, 0.14], // E6
        [1567.98, 0.14, 0.14], // G6
        [1975.53, 0.28, 0.14], // B6
        [2093.0, 0.42, 0.34], // C7 ring hold
        [1975.53, 0.78, 0.12], // B6
        [2093.0, 0.92, 0.38], // C7 ring hold
      ];
      [0, 1.45].forEach((loop) => {
        for (const [freq, off, dur] of pattern) {
          const s = t0 + loop + off;
          playTone(ctx, out, freq, 'triangle', s, dur, 0.78, 0.005);
          playTone(ctx, out, freq * 0.5, 'square', s, dur * 0.9, 0.28, 0.005);
          playTone(ctx, out, freq * 2, 'sine', s, dur * 0.65, 0.22, 0.004);
        }
      });
      break;
    }

    case 'swiggy_style': {
      // Punchy rhythmic double-hook partner chime ("da-da-DING! da-da-DING!")
      const out = createOutputBus(ctx, 1.9);
      [0, 0.88, 1.76].forEach((loop) => {
        const s = t0 + loop;
        playTone(ctx, out, 880, 'square', s, 0.11, 0.52, 0.006);
        playTone(ctx, out, 1174.66, 'square', s + 0.13, 0.11, 0.56, 0.006);
        playTone(ctx, out, 1760, 'triangle', s + 0.26, 0.52, 0.82, 0.005);
        playTone(ctx, out, 2637.02, 'sine', s + 0.26, 0.45, 0.44, 0.004);
        playTone(ctx, out, 3520, 'sine', s + 0.26, 0.3, 0.2, 0.004);
      });
      break;
    }

    case 'rapido_style': {
      // Urgent traffic-cutting rider pickup alert (rapid ping-trill pulses)
      const out = createOutputBus(ctx, 1.95);
      [0, 0.82, 1.64].forEach((loop) => {
        const s = t0 + loop;
        playTrillBurst(ctx, out, 1660, 2240, s, 0.34, 0.78, 24);
        playTone(ctx, out, 2637, 'triangle', s + 0.39, 0.13, 0.74, 0.005);
        playTone(ctx, out, 3136, 'sine', s + 0.54, 0.18, 0.68, 0.005);
      });
      break;
    }

    case 'cab_dispatch': {
      // Loud rising sonar/chirp dispatch alert built for noisy environments
      const out = createOutputBus(ctx, 1.9);
      [0, 0.68, 1.36, 2.04].forEach((loop) => {
        const s = t0 + loop;
        playSweep(ctx, out, 740, 1680, 'sawtooth', s, 0.2, 0.58);
        playTone(ctx, out, 2093, 'square', s + 0.22, 0.26, 0.62, 0.006);
        playTone(ctx, out, 2637, 'triangle', s + 0.22, 0.26, 0.4, 0.006);
      });
      break;
    }

    case 'instant_order': {
      // Energetic fast upbeat xylophone/synth cascade repeated 3x
      const out = createOutputBus(ctx, 1.85);
      const notes = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
      [0, 0.76, 1.52].forEach((loop) => {
        notes.forEach((f, idx) => {
          const s = t0 + loop + idx * 0.085;
          playTone(ctx, out, f, 'triangle', s, 0.22, 0.72, 0.004);
          playTone(ctx, out, f * 0.5, 'square', s, 0.12, 0.24, 0.004);
        });
      });
      break;
    }

    case 'continuous_ring': {
      // Classic loud electronic phone ring ("trrrrrring - trrrrrring")
      const out = createOutputBus(ctx, 1.95);
      [0, 1.25].forEach((loop) => {
        playTrillBurst(ctx, out, 1400, 1860, t0 + loop, 0.92, 0.88, 19);
      });
      break;
    }

    case 'classic':
    default: {
      const DURATION = 2.0;
      const lowOsc = ctx.createOscillator();
      const highOsc = ctx.createOscillator();
      lowOsc.type = 'square';
      highOsc.type = 'sine';
      lowOsc.frequency.value = 880;
      highOsc.frequency.value = 1320;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.9, t0 + 0.02);
      gain.gain.setValueAtTime(0.9, t0 + DURATION - 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + DURATION);

      lowOsc.connect(gain);
      highOsc.connect(gain);
      gain.connect(ctx.destination);

      lowOsc.start(t0);
      highOsc.start(t0);
      lowOsc.stop(t0 + DURATION);
      highOsc.stop(t0 + DURATION);
      break;
    }
  }
}
