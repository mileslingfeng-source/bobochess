import type { ModelKey } from './types';
import {
  ACTIVE_SEASON_BGM_ID,
  getBgmTrackForScene,
  type BgmScene,
  type BgmTrackMeta,
  type SeasonBgmId,
} from './bgmManifest';
import { EXTRA_42_VOICES } from '../shared/data/champions60';

interface HeroVoiceProfile {
  line: string;
  pitch: number; // 0.5..1.6
  rate: number; // 0.8..1.35
  preferFemale: boolean;
}

/**
 * Original BoboChess (《星穹弈境》) hero ultimate battle-cry lines
 * with differentiated pitch, cadence, and harmonic chime signatures.
 */
export const HERO_ULT_VOICES: Partial<Record<ModelKey, HeroVoiceProfile>> = {
  ...EXTRA_42_VOICES,
  ashe: {
    line: '凛霜降临，星矢齐发！',
    pitch: 1.24,
    rate: 1.08,
    preferFemale: true,
  },
  tank: {
    line: '盾立霜原！冰川裂隙！',
    pitch: 0.7,
    rate: 0.94,
    preferFemale: false,
  },
  warrior: {
    line: '狂雷破阵！无人可挡！',
    pitch: 0.82,
    rate: 1.18,
    preferFemale: false,
  },
  mage: {
    line: '圣穹辉光！终极星束！',
    pitch: 1.46,
    rate: 1.15,
    preferFemale: true,
  },
  assassin: {
    line: '影刃无踪，一击必杀！',
    pitch: 0.78,
    rate: 1.12,
    preferFemale: false,
  },
  malphite: {
    line: '山岳崩摧！势不可挡！',
    pitch: 0.56,
    rate: 0.86,
    preferFemale: false,
  },
  darius: {
    line: '赤铁裁决，断穹之斩！',
    pitch: 0.68,
    rate: 1.04,
    preferFemale: false,
  },
  brand: {
    line: '焚尽星原！烈焰风暴！',
    pitch: 0.98,
    rate: 1.24,
    preferFemale: false,
  },
  varus: {
    line: '蚀星锁链，无处可逃！',
    pitch: 0.74,
    rate: 0.98,
    preferFemale: false,
  },
  katarina: {
    line: '绯刃莲舞！疾风绝杀！',
    pitch: 1.34,
    rate: 1.24,
    preferFemale: true,
  },
  soraka: {
    line: '星辉倾洒，全员复苏！',
    pitch: 1.32,
    rate: 0.96,
    preferFemale: true,
  },
  lulu: {
    line: '星灵变大！秘境狂长！',
    pitch: 1.56,
    rate: 1.25,
    preferFemale: true,
  },
  lissandra: {
    line: '在永冻星霜中沉睡吧！',
    pitch: 1.05,
    rate: 0.92,
    preferFemale: true,
  },
  jinx: {
    line: '星爆飞弹，全屏狂欢！',
    pitch: 1.52,
    rate: 1.28,
    preferFemale: true,
  },
  sona: {
    line: '聆听星穹终极乐章！',
    pitch: 1.38,
    rate: 1.0,
    preferFemale: true,
  },
  blitzcrank: {
    line: '磁能捕获！静电力场！',
    pitch: 0.62,
    rate: 0.95,
    preferFemale: false,
  },
  annie: {
    line: '炽熊降临，烈火焚天！',
    pitch: 1.58,
    rate: 1.18,
    preferFemale: true,
  },
  aatrox: {
    line: '星蚀降临！天穹破灭！',
    pitch: 0.58,
    rate: 0.9,
    preferFemale: false,
  },
};

export interface AudioSettingsState {
  muted: boolean;
  masterVolume: number; // 0..1
  bgmEnabled: boolean;
  voiceEnabled: boolean;
}

const AUDIO_SETTINGS_KEY = 'jinbubu_audio_settings_v1';

/**
 * Web Audio API Game SFX + CC0 Celestial Ambient BGM + Original Harmonic Ultimate Signature Engine.
 * 100% original / CC0 commercial-safe audio — zero third-party copyrighted voice or SFX files.
 */
export class SoundSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private voiceCompressor: DynamicsCompressorNode | null = null;
  private muted = false;
  private masterVolume = 0.72;
  private bgmEnabled = true;
  private voiceEnabled = true;
  private bgmScene: BgmScene = 'lobby';
  private activeSeasonBgmId: SeasonBgmId = ACTIVE_SEASON_BGM_ID;
  private bgmCurrentAudio: HTMLAudioElement | null = null;
  private bgmCurrentTrackId: string | null = null;
  private bgmFadeRaf: number | null = null;
  private bgmUserUnlocked = false;
  private lastVoiceTime = 0;
  private voiceBufferCache = new Map<string, AudioBuffer | null>();
  private voicePending = new Map<string, Promise<AudioBuffer | null>>();
  private voiceVariantCursor = new Map<string, number>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private sfxBufferCache = new Map<string, AudioBuffer | null>();
  private sfxPreloaded = false;
  private lastSfxPlayedAt = new Map<string, number>();

  private boundUnlockHandler = (): void => {
    this.bgmUserUnlocked = true;
    if (this.ctx && this.ctx.state !== 'running' && !this.muted) {
      void this.ctx.resume().catch(() => {});
    }
    if (this.bgmEnabled && !this.muted && document.visibilityState === 'visible') {
      this.ensureSceneBgmPlaying(false);
    }
  };

  private boundVisibilityHandler = (): void => {
    if (document.visibilityState === 'visible') {
      if (this.ctx && this.ctx.state !== 'running' && !this.muted) {
        void this.ctx.resume().catch(() => {});
      }
      if (this.bgmEnabled && !this.muted && this.bgmUserUnlocked) {
        this.ensureSceneBgmPlaying(false);
      }
    } else if (this.bgmCurrentAudio && !this.bgmCurrentAudio.paused) {
      // Auto-pause streaming BGM when browser tab is backgrounded (saves battery & zero ghost audio!)
      try {
        this.bgmCurrentAudio.pause();
      } catch {
        // ignore
      }
    }
  };

  constructor() {
    this.loadSettings();
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.boundUnlockHandler, { passive: true });
      window.addEventListener('touchstart', this.boundUnlockHandler, { passive: true });
      window.addEventListener('keydown', this.boundUnlockHandler, { passive: true });
      document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    }
  }

  private loadSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(AUDIO_SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AudioSettingsState>;
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      if (typeof parsed.masterVolume === 'number') {
        this.masterVolume = Math.max(0, Math.min(1, parsed.masterVolume));
      }
      if (typeof parsed.bgmEnabled === 'boolean') this.bgmEnabled = parsed.bgmEnabled;
      if (typeof parsed.voiceEnabled === 'boolean') this.voiceEnabled = parsed.voiceEnabled;
    } catch {
      // ignore invalid storage
    }
  }

  private persistSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        AUDIO_SETTINGS_KEY,
        JSON.stringify(this.getSettings()),
      );
    } catch {
      // ignore quota
    }
  }

  public getSettings(): AudioSettingsState {
    return {
      muted: this.muted,
      masterVolume: this.masterVolume,
      bgmEnabled: this.bgmEnabled,
      voiceEnabled: this.voiceEnabled,
    };
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.48 * this.masterVolume,
        this.ctx.currentTime,
        0.02,
      );
    }
    this.syncActiveBgmVolume();
    this.persistSettings();
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && !this.muted) {
      this.ensureSceneBgmPlaying(true);
    } else {
      this.stopBgmLoop();
    }
    this.persistSettings();
  }

  public setBgmScene(scene: BgmScene): void {
    if (this.bgmScene === scene && this.bgmCurrentAudio && !this.bgmCurrentAudio.paused) {
      return;
    }
    this.bgmScene = scene;
    if (this.bgmEnabled && !this.muted) {
      this.ensureSceneBgmPlaying(true);
    }
  }

  public setSeasonBgm(seasonId: SeasonBgmId): void {
    if (this.activeSeasonBgmId === seasonId) return;
    this.activeSeasonBgmId = seasonId;
    if (this.bgmScene === 'match' && this.bgmEnabled && !this.muted) {
      this.ensureSceneBgmPlaying(true);
    }
  }

  public getCurrentBgmTrack(): BgmTrackMeta {
    return getBgmTrackForScene(this.bgmScene, this.activeSeasonBgmId);
  }

  private getTargetBgmVolume(track: BgmTrackMeta): number {
    if (this.muted || !this.bgmEnabled) return 0;
    return Math.max(0, Math.min(1, track.baseVolume * this.masterVolume));
  }

  private syncActiveBgmVolume(): void {
    if (!this.bgmCurrentAudio) return;
    const track = this.getCurrentBgmTrack();
    this.bgmCurrentAudio.volume = this.getTargetBgmVolume(track);
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) {
      this.stopActiveVoice();
    }
    this.persistSettings();
  }

  private startBgmLoop(): void {
    this.ensureSceneBgmPlaying(false);
  }

  /**
   * AAA Dual-Deck Streaming BGM Manager with Equal-Power Smooth Crossfade:
   * - Streams self-hosted CC0 MP3 tracks (low RAM, progressive buffering!)
   * - Smooth 1.1s fade-out of previous scene track & fade-in of new scene track (Lobby <-> Match)
   * - Respects browser autoplay policy, tab visibility, masterVolume, muted & bgmEnabled settings
   */
  private ensureSceneBgmPlaying(crossfade: boolean): void {
    if (typeof window === 'undefined' || this.muted || !this.bgmEnabled) return;
    if (document.visibilityState !== 'visible') return;
    const track = this.getCurrentBgmTrack();
    const targetVol = this.getTargetBgmVolume(track);

    // Same track already loaded -> just resume cleanly if paused
    if (this.bgmCurrentAudio && this.bgmCurrentTrackId === track.id) {
      if (this.bgmCurrentAudio.paused) {
        this.bgmCurrentAudio.volume = crossfade ? 0 : targetVol;
        void this.bgmCurrentAudio.play().then(() => {
          this.bgmUserUnlocked = true;
          if (crossfade && this.bgmCurrentAudio) {
            this.runBgmCrossfade(null, this.bgmCurrentAudio, targetVol, 850);
          }
        }).catch(() => {});
      } else {
        this.bgmCurrentAudio.volume = targetVol;
      }
      return;
    }

    const outgoing = this.bgmCurrentAudio;
    const nextAudio = new Audio(track.url);
    nextAudio.loop = true;
    nextAudio.preload = 'auto';
    nextAudio.volume = 0;

    this.bgmCurrentAudio = nextAudio;
    this.bgmCurrentTrackId = track.id;

    void nextAudio.play().then(() => {
      this.bgmUserUnlocked = true;
      if (this.bgmCurrentAudio !== nextAudio || this.muted || !this.bgmEnabled) {
        nextAudio.pause();
        return;
      }
      this.runBgmCrossfade(outgoing, nextAudio, targetVol, crossfade ? 1150 : 750);
    }).catch(() => {
      // Autoplay blocked prior to first user gesture -> boundUnlockHandler will start seamlessly on first tap/click!
      if (outgoing) {
        try {
          outgoing.pause();
        } catch {
          // ignore
        }
      }
    });
  }

  private runBgmCrossfade(
    outgoing: HTMLAudioElement | null,
    incoming: HTMLAudioElement,
    targetVol: number,
    durationMs: number,
  ): void {
    if (this.bgmFadeRaf !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.bgmFadeRaf);
      this.bgmFadeRaf = null;
    }
    const startTime = performance.now();
    const outStartVol = outgoing ? outgoing.volume : 0;
    const inStartVol = incoming.volume;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(100, durationMs));
      const eased = t * t * (3 - 2 * t); // smoothstep
      if (outgoing) {
        outgoing.volume = Math.max(0, outStartVol * (1 - eased));
      }
      if (this.bgmCurrentAudio === incoming && !this.muted && this.bgmEnabled) {
        incoming.volume = Math.max(0, Math.min(1, inStartVol + (targetVol - inStartVol) * eased));
      }
      if (t < 1) {
        this.bgmFadeRaf = window.requestAnimationFrame(tick);
      } else {
        this.bgmFadeRaf = null;
        if (outgoing) {
          try {
            outgoing.pause();
            outgoing.currentTime = 0;
            outgoing.src = '';
          } catch {
            // ignore
          }
        }
      }
    };
    this.bgmFadeRaf = window.requestAnimationFrame(tick);
  }

  /** Crisp two-note starlight chime when a new Prep phase begins (#4). */
  public playPrepStartChime(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const t0 = ctx.currentTime;
    const notes = [659.25, 987.77]; // E5 -> B5
    notes.forEach((freq, idx) => {
      const start = t0 + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  /** Crisp pocket-watch countdown tick for 5s and 4s remaining in Prep (#4). */
  public playCountdownTick(sec: number): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = sec <= 4 ? 980 : 840;
    osc.frequency.setValueAtTime(base, t0);
    osc.frequency.exponentialRampToValueAtTime(base * 0.65, t0 + 0.09);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.12, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + 0.16);
  }

  /** Resonant bronze cathedral/astral clock bell toll for final 3, 2, 1 seconds (#4). */
  public playClockBellToll(sec: number): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const t0 = ctx.currentTime;
    // Slightly higher pitch on final "1" for dramatic climax
    const fundamental = sec === 1 ? 587.33 : sec === 2 ? 523.25 : 493.88; // D5 / C5 / B4
    const partials: Array<[number, number, number]> = [
      [1.0, 0.22, 1.05],
      [2.0, 0.11, 0.72],
      [2.41, 0.075, 0.52], // Classic bronze bell minor-third overtone
      [3.0, 0.045, 0.36],
    ];
    for (const [ratio, peak, decay] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + decay + 0.04);
    }
  }

  private stopBgmLoop(): void {
    if (this.bgmFadeRaf !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.bgmFadeRaf);
      this.bgmFadeRaf = null;
    }
    if (this.bgmCurrentAudio) {
      try {
        this.bgmCurrentAudio.pause();
        this.bgmCurrentAudio.volume = 0;
      } catch {
        // ignore
      }
    }
  }

  public dispose(): void {
    this.stopBgmLoop();
    this.stopActiveVoice();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.boundUnlockHandler);
      window.removeEventListener('touchstart', this.boundUnlockHandler);
      window.removeEventListener('keydown', this.boundUnlockHandler);
      document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
    }
  }

  public stopActiveVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // already stopped
      }
      this.activeVoiceSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48 * this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Dedicated broadcast-grade voice bus with gentle compression so authentic LoL voice acting cuts cleanly through battle SFX
      this.voiceCompressor = this.ctx.createDynamicsCompressor();
      this.voiceCompressor.threshold.value = -16;
      this.voiceCompressor.knee.value = 18;
      this.voiceCompressor.ratio.value = 3.2;
      this.voiceCompressor.attack.value = 0.008;
      this.voiceCompressor.release.value = 0.18;
      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = 1.65;
      this.voiceBus.connect(this.voiceCompressor);
      this.voiceCompressor.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.sfxPreloaded) {
      this.sfxPreloaded = true;
      void this.preloadCombatSfx();
    }
    if (this.bgmEnabled && !this.muted) {
      this.startBgmLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48 * this.masterVolume, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.stopBgmLoop();
      this.stopActiveVoice();
    } else if (this.bgmEnabled) {
      this.startBgmLoop();
    }
    this.persistSettings();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureReady(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted) return null;
    this.unlock();
    if (!this.ctx || !this.masterGain) return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.018, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + delay;

    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.setValueAtTime(1.4, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  public playBattleStart(): void {
    // Epic TFT horn chord
    this.playTone(146.8, 146.8, 0.55, 'sawtooth', 0.16, 0);
    this.playTone(220, 220, 0.55, 'triangle', 0.18, 0.05);
    this.playTone(293.6, 293.6, 0.65, 'triangle', 0.2, 0.12);
  }

  private async preloadCombatSfx(): Promise<void> {
    if (typeof window === 'undefined' || !this.ctx) return;
    const keys = [
      'heavy_cleave',
      'blade_slash',
      'wind_strike',
      'titan_smash',
      'arrow_shot',
      'frost_arrow',
      'arcane_cast',
      'starlight_beam',
      'shadow_dash',
      'earth_shatter',
      'takedown_chime',
      'abyssal_surge',
    ];
    await Promise.all(
      keys.map(async (key) => {
        if (this.sfxBufferCache.has(key)) return;
        try {
          const res = await fetch(`/assets/sfx/${key}.wav`);
          if (!res.ok || !this.ctx) {
            this.sfxBufferCache.set(key, null);
            return;
          }
          const buf = await res.arrayBuffer();
          const decoded = await this.ctx.decodeAudioData(buf.slice(0));
          this.sfxBufferCache.set(key, decoded);
        } catch {
          this.sfxBufferCache.set(key, null);
        }
      }),
    );
  }

  private playRealSfx(
    key: string,
    options?: {
      volume?: number;
      offset?: number;
      duration?: number;
      rate?: number;
      minIntervalMs?: number;
      channel?: string;
    },
  ): boolean {
    const audio = this.ensureReady();
    if (!audio) return true; // muted -> suppress fallback tone too
    const buf = this.sfxBufferCache.get(key);
    if (!buf) return false;
    const channel = options?.channel ?? key;
    const minInterval = options?.minIntervalMs ?? 52;
    const nowMs = performance.now();
    const lastMs = this.lastSfxPlayedAt.get(channel) ?? 0;
    if (nowMs - lastMs < minInterval) return true;
    this.lastSfxPlayedAt.set(channel, nowMs);

    const { ctx, out } = audio;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (options?.rate ?? 1.0) * (0.95 + Math.random() * 0.1);
    const gain = ctx.createGain();
    const peak = options?.volume ?? 0.34;
    const offset = Math.min(Math.max(0, options?.offset ?? 0), Math.max(0, buf.duration - 0.12));
    const dur = Math.min(options?.duration ?? 0.42, Math.max(0.12, buf.duration - offset));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.setValueAtTime(peak, t0 + Math.max(0.02, dur - 0.08));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(gain);
    gain.connect(out);
    src.start(t0, offset, dur + 0.02);
    return true;
  }

  public playMeleeHit(isCrit = false): void {
    const pool = isCrit ? ['wind_strike', 'titan_smash'] : ['heavy_cleave', 'blade_slash', 'titan_smash'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (
      this.playRealSfx(pick, {
        channel: isCrit ? 'crit' : 'melee',
        volume: isCrit ? 0.38 : 0.28,
        offset: isCrit ? 0.02 : 0.01,
        duration: isCrit ? 0.42 : 0.32,
        rate: isCrit ? 1.08 : 1.0,
        minIntervalMs: 55,
      })
    ) {
      return;
    }
    this.playNoiseBurst(0.08, isCrit ? 1900 : 1200, isCrit ? 0.24 : 0.14);
    this.playTone(isCrit ? 220 : 155, 58, 0.11, 'triangle', isCrit ? 0.22 : 0.14);
  }

  public playArrowShoot(isFrost: boolean): void {
    const pick = isFrost ? 'frost_arrow' : 'arrow_shot';
    if (
      this.playRealSfx(pick, {
        channel: 'arrow',
        volume: 0.26,
        offset: 0.01,
        duration: 0.32,
        rate: isFrost ? 1.04 : 1.06,
        minIntervalMs: 60,
      })
    ) {
      return;
    }
    this.playNoiseBurst(0.06, isFrost ? 2800 : 2000, 0.12);
    this.playTone(isFrost ? 740 : 540, isFrost ? 1320 : 320, 0.09, 'sine', 0.1);
  }

  public playMagicShoot(isFire: boolean): void {
    const pick = isFire ? 'starlight_beam' : 'arcane_cast';
    if (
      this.playRealSfx(pick, {
        channel: 'magic',
        volume: 0.28,
        offset: 0.01,
        duration: 0.34,
        rate: isFire ? 0.92 : 1.0,
        minIntervalMs: 65,
      })
    ) {
      return;
    }
    this.playTone(isFire ? 340 : 580, isFire ? 180 : 940, 0.14, isFire ? 'sawtooth' : 'sine', 0.11);
  }

  public playFrostHit(isSkill = false): void {
    if (
      this.playRealSfx('frost_arrow', {
        channel: 'frost',
        volume: isSkill ? 0.42 : 0.26,
        offset: 0.01,
        duration: isSkill ? 0.52 : 0.32,
        minIntervalMs: 70,
      })
    ) {
      return;
    }
    this.playTone(1350, 2150, isSkill ? 0.2 : 0.1, 'sine', isSkill ? 0.18 : 0.1);
  }

  public playUnitKill(): void {
    if (
      this.playRealSfx('takedown_chime', {
        channel: 'kill',
        volume: 0.44,
        offset: 0.0,
        duration: 0.52,
        rate: 1.05,
        minIntervalMs: 90,
      })
    ) {
      return;
    }
    this.playTone(540, 980, 0.16, 'triangle', 0.2, 0);
  }

  public playSharkEruption(): void {
    if (
      this.playRealSfx('abyssal_surge', {
        channel: 'fizz',
        volume: 0.48,
        offset: 0.0,
        duration: 1.0,
        minIntervalMs: 120,
      })
    ) {
      return;
    }
    this.playFrostHit(true);
  }

  public playFireExplosion(large = false): void {
    this.playNoiseBurst(large ? 0.34 : 0.14, large ? 520 : 950, large ? 0.36 : 0.18);
    this.playTone(large ? 130 : 190, 38, large ? 0.36 : 0.15, 'sawtooth', large ? 0.28 : 0.16);
  }

  public playAssassinJump(): void {
    this.playNoiseBurst(0.22, 1600, 0.18);
    this.playTone(260, 620, 0.22, 'sine', 0.15);
  }

  public playLuxLaserChargeAndFire(): void {
    // Rising charge shimmer
    this.playTone(420, 1280, 0.35, 'sine', 0.16, 0);
    // Massive Final Spark laser blast
    this.playNoiseBurst(0.55, 1400, 0.34, 0.36);
    this.playTone(660, 220, 0.58, 'sawtooth', 0.24, 0.36);
    this.playTone(1320, 880, 0.52, 'triangle', 0.18, 0.36);
  }

  public playBraumGlacialFissure(): void {
    // Shield ground slam + cascading ice crystal spikes
    this.playTone(115, 36, 0.35, 'sawtooth', 0.34, 0);
    this.playNoiseBurst(0.22, 480, 0.32, 0);
    for (let i = 0; i < 6; i++) {
      this.playTone(880 + i * 160, 1600 + i * 180, 0.14, 'sine', 0.13, 0.06 + i * 0.065);
    }
  }

  public playOlafRagnarok(): void {
    // Deep war-horn roar + raging power swell
    this.playTone(95, 165, 0.55, 'sawtooth', 0.26, 0);
    this.playTone(190, 285, 0.5, 'square', 0.12, 0.08);
    this.playNoiseBurst(0.35, 780, 0.22, 0.05);
  }

  public playZedDeathMark(isDetonate: boolean): void {
    if (
      this.playRealSfx('shadow_dash', {
        channel: 'zed',
        volume: isDetonate ? 0.46 : 0.34,
        offset: isDetonate ? 0.12 : 0.0,
        duration: isDetonate ? 0.5 : 0.38,
        minIntervalMs: 80,
      })
    ) {
      return;
    }
    if (!isDetonate) {
      this.playNoiseBurst(0.18, 2600, 0.24, 0);
      this.playTone(540, 180, 0.22, 'sawtooth', 0.2, 0);
    } else {
      this.playTone(160, 42, 0.38, 'sawtooth', 0.35, 0);
      this.playNoiseBurst(0.28, 950, 0.32, 0);
    }
  }

  public playMalphiteSlam(): void {
    if (
      this.playRealSfx('earth_shatter', {
        channel: 'slam',
        volume: 0.48,
        offset: 0.0,
        duration: 0.72,
        minIntervalMs: 100,
      })
    ) {
      return;
    }
    this.playTone(98, 32, 0.45, 'sawtooth', 0.38, 0);
    this.playNoiseBurst(0.38, 380, 0.36, 0);
  }

  public playOrbPickup(tier: 'white' | 'blue' | 'gold' | 'champion'): void {
    if (tier === 'gold') {
      // Shimmering crystalline gold arpeggio
      this.playTone(587.33, 659.25, 0.14, 'triangle', 0.2, 0);
      this.playTone(783.99, 880, 0.18, 'triangle', 0.22, 0.07);
      this.playTone(1174.66, 1567.98, 0.28, 'sine', 0.22, 0.14);
    } else if (tier === 'blue') {
      this.playTone(523.25, 783.99, 0.16, 'sine', 0.18, 0);
      this.playTone(987.77, 1318.5, 0.22, 'triangle', 0.18, 0.08);
    } else if (tier === 'champion') {
      this.playTone(440, 659.25, 0.14, 'triangle', 0.18, 0);
      this.playTone(880, 1174.66, 0.2, 'sine', 0.16, 0.08);
    } else {
      this.playTone(620, 920, 0.14, 'sine', 0.15, 0);
    }
  }

  public playStreakFanfare(streak: number): void {
    const absStreak = Math.abs(streak);
    if (absStreak < 3) return;
    if (streak > 0) {
      // Triumphant rising brass/chime chord for 3+/5+ win streak
      const notes = absStreak >= 5 ? [440, 554.37, 659.25, 880] : [440, 554.37, 659.25];
      notes.forEach((n, idx) => {
        this.playTone(n, n * 1.02, 0.24, 'triangle', 0.16, idx * 0.065);
      });
    } else {
      // Subtle dramatic low horn for loss-streak comeback economy
      this.playTone(220, 196, 0.22, 'triangle', 0.12, 0);
      this.playTone(174.6, 164.8, 0.26, 'sine', 0.12, 0.09);
    }
  }

  public playOvertimeHorn(): void {
    // Urgent TFT URF Overtime brass war-horn + heartbeat accent
    this.playTone(110, 146.83, 0.45, 'sawtooth', 0.24, 0);
    this.playTone(220, 293.66, 0.45, 'triangle', 0.2, 0.04);
    this.playTone(329.63, 440, 0.55, 'sawtooth', 0.18, 0.18);
    this.playNoiseBurst(0.24, 900, 0.18, 0.12);
  }

  public playDariusDunk(): void {
    this.playTone(180, 52, 0.34, 'sawtooth', 0.34, 0);
    this.playNoiseBurst(0.24, 1100, 0.3, 0.02);
  }

  public playKatarinaLotus(): void {
    for (let i = 0; i < 6; i++) {
      this.playNoiseBurst(0.07, 3200, 0.15, i * 0.24);
      this.playTone(1280, 740, 0.08, 'triangle', 0.11, i * 0.24);
    }
  }

  public playStunOrInterrupt(): void {
    this.playTone(680, 420, 0.12, 'triangle', 0.2, 0);
    this.playTone(420, 260, 0.18, 'sine', 0.2, 0.1);
  }

  public playCoinClink(comboIndex = 0): void {
    const base = 1280 + Math.min(comboIndex, 8) * 115;
    this.playTone(base, base * 1.48, 0.11, 'sine', 0.18, 0);
    this.playTone(base * 2.0, base * 2.25, 0.09, 'triangle', 0.09, 0.025);
  }

  public playVictoryFanfare(isVictory: boolean): void {
    if (isVictory) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => this.playTone(n, n, 0.35, 'triangle', 0.22, i * 0.11));
    } else {
      const notes = [392.0, 349.23, 311.13, 261.63];
      notes.forEach((n, i) => this.playTone(n, n * 0.96, 0.38, 'sawtooth', 0.14, i * 0.14));
    }
  }

  private getVoiceAssetKey(modelKey: ModelKey, variant: 1 | 2): string {
    return `${modelKey}_${variant}`;
  }

  private getVoiceAssetUrl(modelKey: ModelKey, variant: 1 | 2): string {
    return `/assets/voices/${modelKey}_${variant}.mp3`;
  }

  private async loadVoiceBuffer(modelKey: ModelKey, variant: 1 | 2): Promise<AudioBuffer | null> {
    const cacheKey = this.getVoiceAssetKey(modelKey, variant);
    if (this.voiceBufferCache.has(cacheKey)) {
      return this.voiceBufferCache.get(cacheKey) ?? null;
    }
    const existing = this.voicePending.get(cacheKey);
    if (existing) return existing;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(this.getVoiceAssetUrl(modelKey, variant));
        if (!res.ok) {
          this.voiceBufferCache.set(cacheKey, null);
          return null;
        }
        const arrayBuf = await res.arrayBuffer();
        if (!this.ctx) this.unlock();
        if (!this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        this.voiceBufferCache.set(cacheKey, decoded);
        return decoded;
      } catch {
        this.voiceBufferCache.set(cacheKey, null);
        return null;
      } finally {
        this.voicePending.delete(cacheKey);
      }
    })();

    this.voicePending.set(cacheKey, promise);
    return promise;
  }

  /**
   * Original harmonic ultimate signature preload (zero third-party voice downloads).
   */
  public preloadHeroVoices(_keys: ModelKey[]): void {
    // All hero ultimate chimes are synthesized cleanly via Web Audio with zero 404 network overhead.
  }

  /**
   * Plays an original harmonic celestial signature chime tailored to each hero's pitch & archetype,
   * and returns the original Starlight Realm ultimate battle-cry text for the skill banner.
   */
  public speakHeroUlt(
    modelKey: ModelKey,
    options?: { force?: boolean; variant?: 1 | 2; volume?: number },
  ): string | null {
    const profile = HERO_ULT_VOICES[modelKey];
    const lineText = profile?.line ?? null;
    if (!profile) return null;

    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') {
      return lineText;
    }

    const now = performance.now();
    if (!options?.force && now - this.lastVoiceTime < 1350) {
      return lineText;
    }
    this.lastVoiceTime = now;

    const vol = Math.max(0.08, Math.min(0.24, 0.16 * (options?.volume ?? 1.0)));
    const baseHz = (profile.preferFemale ? 520 : 280) * Math.max(0.65, Math.min(1.5, profile.pitch));
    const wave: OscillatorType = profile.preferFemale ? 'triangle' : 'sawtooth';
    this.playTone(baseHz, baseHz * 1.25, 0.14, wave, vol * 0.75, 0);
    this.playTone(baseHz * 1.5, baseHz * 2.0, 0.22, 'sine', vol, 0.07);
    return lineText;
  }
}
