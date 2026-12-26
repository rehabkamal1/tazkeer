import type { AlarmSoundId } from '@/types/database';

export interface AlarmToneOption {
  id: AlarmSoundId;
  name: string;
  description: string;
}

export const ALARM_TONE_OPTIONS: AlarmToneOption[] = [
  {
    id: 'classic_bell',
    name: 'رنين كلاسيكي قوي',
    description: 'نغمة رنين هاتف تقليدية واضحة وعالية للتنبيه الفوري',
  },
  {
    id: 'royal_chime',
    name: 'نغمة تذكير الملكية',
    description: 'تتابع موسيقي متصاعد ومريح مع وضوح عالٍ',
  },
  {
    id: 'urgent_pulse',
    name: 'نبض تنبيه عاجل',
    description: 'نغمة مزدوجة سريعة مثالية للمحاضرات المهمة جداً',
  },
  {
    id: 'soft_radar',
    name: 'رادار متصاعد عصري',
    description: 'أسلوب منبّه الهواتف الحديثة المتكرر بسلاسة',
  },
  {
    id: 'digital_beep',
    name: 'منبّه رقمي متكرر',
    description: 'أربع نبضات رقمية متتالية مثل المنبّه الصباحي',
  },
];

const AUDIO_UNLOCKED_KEY = 'tazkeer_alarm_audio_unlocked_v1';

let sharedAudioCtx: AudioContext | null = null;
let activeLoopTimer: number | null = null;
let activeNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
let isPlayingLoop = false;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export function isWebAudioSupported(): boolean {
  return getAudioContextConstructor() !== null;
}

export function isVibrationSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function isAlarmAudioUnlockedOnDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUDIO_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

function markAudioUnlocked(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_UNLOCKED_KEY, '1');
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function cleanupActiveNodes(): void {
  for (const node of activeNodes) {
    try {
      node.stop?.();
    } catch {
      // already stopped
    }
    try {
      node.disconnect();
    } catch {
      // already disconnected
    }
  }
  activeNodes = [];
}

function scheduleTonePulse(
  ctx: AudioContext,
  masterGain: GainNode,
  freq: number,
  startAt: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.75,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);

  // Smooth attack & release prevents speaker click/pop
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.01, peakGain), startAt + 0.02);
  gain.gain.setValueAtTime(Math.max(0.01, peakGain), startAt + Math.max(0.03, duration - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);

  activeNodes.push(osc, gain);
}

/**
 * Plays a single ~2.4-second burst of the selected synthesized alarm tone.
 */
function playSingleCycle(ctx: AudioContext, soundId: AlarmSoundId, volume: number): number {
  const safeVol = Math.min(1, Math.max(0.05, Number(volume) || 0.85));
  const master = ctx.createGain();
  master.gain.setValueAtTime(safeVol * 0.55, ctx.currentTime);
  master.connect(ctx.destination);
  activeNodes.push(master);

  const now = ctx.currentTime + 0.02;

  switch (soundId) {
    case 'classic_bell': {
      // Classic ringing phone / alarm bell double-burst (dual harmonic)
      const pairs = [
        [0, 0.14],
        [0.18, 0.14],
        [0.36, 0.14],
        [0.54, 0.14],
        [1.0, 0.14],
        [1.18, 0.14],
        [1.36, 0.14],
        [1.54, 0.14],
      ];
      for (const [offset, dur] of pairs) {
        scheduleTonePulse(ctx, master, 880, now + offset, dur, 'triangle', 0.85);
        scheduleTonePulse(ctx, master, 1108.73, now + offset, dur, 'sine', 0.55);
      }
      return 2400;
    }

    case 'royal_chime': {
      // Ascending C5 -> E5 -> G5 -> B5 -> C6 rich harmonic chime
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.2;
        scheduleTonePulse(ctx, master, freq, t, 0.42, 'sine', 0.8);
        scheduleTonePulse(ctx, master, freq * 2, t, 0.25, 'triangle', 0.25);
      });
      // Echo chord
      scheduleTonePulse(ctx, master, 783.99, now + 1.25, 0.5, 'sine', 0.65);
      scheduleTonePulse(ctx, master, 1046.5, now + 1.25, 0.5, 'sine', 0.65);
      return 2400;
    }

    case 'urgent_pulse': {
      // High-attention alternating dual-tone siren pulse
      for (let i = 0; i < 6; i += 1) {
        const freq = i % 2 === 0 ? 960 : 1240;
        scheduleTonePulse(ctx, master, freq, now + i * 0.24, 0.19, 'sawtooth', 0.48);
        scheduleTonePulse(ctx, master, freq / 2, now + i * 0.24, 0.19, 'triangle', 0.45);
      }
      return 2200;
    }

    case 'soft_radar': {
      // Modern smartphone radar-style rising triple-ping
      const pattern = [
        [0, 660],
        [0.24, 880],
        [0.48, 1174.66],
        [1.05, 660],
        [1.29, 880],
        [1.53, 1174.66],
      ];
      for (const [offset, freq] of pattern) {
        scheduleTonePulse(ctx, master, freq, now + offset, 0.2, 'sine', 0.8);
      }
      return 2450;
    }

    case 'digital_beep': {
      // Classic 4-beep digital alarm clock burst x2
      const offsets = [0, 0.16, 0.32, 0.48, 1.15, 1.31, 1.47, 1.63];
      for (const offset of offsets) {
        scheduleTonePulse(ctx, master, 1567.98, now + offset, 0.1, 'square', 0.42);
      }
      return 2400;
    }
  }
}

/**
 * Must be called inside a user gesture (click/tap) to unlock Web Audio API.
 */
export async function unlockAlarmAudio(
  soundId: AlarmSoundId = 'royal_chime',
  volume = 0.7,
): Promise<{ ok: boolean; blocked: boolean }> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return { ok: false, blocked: true };

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return { ok: false, blocked: true };
    }

    // Play a short pleasant confirmation chime
    stopAlarmPlayback();
    playSingleCycle(ctx, soundId, Math.min(0.65, volume));
    markAudioUnlocked();
    return { ok: true, blocked: false };
  } catch {
    return { ok: false, blocked: true };
  }
}

/**
 * Plays a single preview cycle of a chosen alarm sound.
 */
export async function previewAlarmSound(
  soundId: AlarmSoundId,
  volume = 0.85,
): Promise<{ ok: boolean; blocked: boolean }> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return { ok: false, blocked: true };

  stopAlarmPlayback();

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return { ok: false, blocked: true };
    }
    markAudioUnlocked();
    playSingleCycle(ctx, soundId, volume);
    return { ok: true, blocked: false };
  } catch {
    return { ok: false, blocked: true };
  }
}

export interface AlarmLoopOptions {
  soundId: AlarmSoundId;
  volume: number;
  maxRepeats: number;
  vibrate: boolean;
  onAutoplayBlocked?: () => void;
  onCycleChange?: (cycle: number, totalCycles: number) => void;
  onCompleted?: () => void;
}

/**
 * Starts repeated alarm playback & optional device vibration until stopped or maxRepeats reached.
 */
export async function startAlarmLoop(options: AlarmLoopOptions): Promise<{
  started: boolean;
  autoplayBlocked: boolean;
}> {
  stopAlarmPlayback();

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    options.onAutoplayBlocked?.();
    return { started: false, autoplayBlocked: true };
  }

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    options.onAutoplayBlocked?.();
    return { started: false, autoplayBlocked: true };
  }

  if (ctx.state !== 'running') {
    options.onAutoplayBlocked?.();
    return { started: false, autoplayBlocked: true };
  }

  markAudioUnlocked();
  isPlayingLoop = true;

  // Each "repeat attempt" plays ~4 cycles (~12 seconds) so an alarm rings prominently
  const totalCycles = Math.max(1, Math.min(40, options.maxRepeats * 4));
  let currentCycle = 0;

  const runCycle = () => {
    if (!isPlayingLoop) return;
    if (currentCycle >= totalCycles) {
      stopAlarmPlayback();
      options.onCompleted?.();
      return;
    }

    currentCycle += 1;
    options.onCycleChange?.(currentCycle, totalCycles);

    cleanupActiveNodes();
    const cycleMs = playSingleCycle(ctx, options.soundId, options.volume);

    if (options.vibrate && isVibrationSupported()) {
      try {
        navigator.vibrate([400, 180, 400, 180, 500]);
      } catch {
        // vibration blocked or unsupported
      }
    }

    activeLoopTimer = window.setTimeout(runCycle, cycleMs + 550);
  };

  runCycle();
  return { started: true, autoplayBlocked: false };
}

/**
 * Immediately stops all alarm audio, timers, and vibration, releasing audio resources cleanly.
 */
export function stopAlarmPlayback(): void {
  isPlayingLoop = false;

  if (activeLoopTimer !== null) {
    window.clearTimeout(activeLoopTimer);
    activeLoopTimer = null;
  }

  cleanupActiveNodes();

  if (isVibrationSupported()) {
    try {
      navigator.vibrate(0);
    } catch {
      // ignore
    }
  }
}
