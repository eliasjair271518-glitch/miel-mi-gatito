/**
 * Soft synthesized Web Audio API sound effects matching a cozy children's storybook.
 * Unlocked automatically on first user gesture; completely zero external audio files.
 */

const HOME_BGM_PRIMARY = './assets/bg-music.mp3';
const HOME_BGM_FALLBACK_TRACKS = [
  './assets/aistudio/My_cat__3dd39bd9.mp3',
  './assets/aistudio/My_cat___1__39c4a9b4.mp3',
] as const;

const MINIGAME_BGM_TRACK = './assets/aistudio/Mod_hunter_0b7d3506.mp3';

// Optional short SFX files the user can drop under ./assets/sfx/ after export
const OPTIONAL_SFX_BASE = './assets/sfx/';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgm: HTMLAudioElement | null = null;
  private bgmBound = false;
  private musicMode: 'home' | 'minigame' = 'home';
  private homeTrackIndex = 0;
  private usingFallback = false;
  private bgmStarted = false;
  private readonly homeBgmVolume = 0.26;
  private readonly minigameBgmVolume = 0.3;
  private readonly optionalSfxCache = new Map<string, HTMLAudioElement | 'loading' | 'missing'>();

  /** Attach an existing DOM <audio src="./assets/bg-music.mp3" loop> element for PWA / Capacitor compatibility */
  public attachBgmElement(el: HTMLAudioElement | null) {
    if (!el || this.bgm === el) return;
    this.bgm = el;
    this.bgmBound = false;
    this.configureBgm(el);
  }

  private configureBgm(audio: HTMLAudioElement) {
    if (this.bgmBound) return;
    this.bgmBound = true;
    audio.preload = 'auto';
    audio.volume = this.musicMode === 'minigame' ? this.minigameBgmVolume : this.homeBgmVolume;
    audio.loop = true;
    audio.muted = this.muted;

    audio.addEventListener('error', () => {
      if (this.musicMode === 'home' && !this.usingFallback) {
        this.usingFallback = true;
        audio.src = HOME_BGM_FALLBACK_TRACKS[this.homeTrackIndex];
        audio.loop = true;
        if (this.bgmStarted && !this.muted) {
          audio.play().catch(() => undefined);
        }
      }
    });

    audio.addEventListener('ended', () => {
      if (this.musicMode === 'minigame') {
        audio.currentTime = 0;
        if (!this.muted) audio.play().catch(() => undefined);
        return;
      }
      if (this.usingFallback) {
        this.homeTrackIndex = (this.homeTrackIndex + 1) % HOME_BGM_FALLBACK_TRACKS.length;
        audio.src = HOME_BGM_FALLBACK_TRACKS[this.homeTrackIndex];
      }
      audio.volume = this.homeBgmVolume;
      if (!this.muted) {
        audio.play().catch(() => undefined);
      }
    });
  }

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.bgm) {
      const existing = document.getElementById('bg-music') as HTMLAudioElement | null;
      if (existing) {
        this.bgm = existing;
      } else {
        const audio = new Audio(HOME_BGM_PRIMARY);
        this.bgm = audio;
      }
    }
    this.configureBgm(this.bgm);
    return this.bgm;
  }

  /**
   * Optional local SFX hook: plays ./assets/sfx/<filename> if present,
   * otherwise fails silently and falls back to the built-in Web Audio chime.
   */
  public playOptionalSfx(filename: string, volume = 0.4): boolean {
    if (this.muted || typeof window === 'undefined' || typeof Audio === 'undefined') return false;
    const state = this.optionalSfxCache.get(filename);
    if (state === 'missing' || state === 'loading') return false;

    if (state instanceof HTMLAudioElement) {
      try {
        state.currentTime = 0;
        state.volume = volume;
        state.play().catch(() => undefined);
        return true;
      } catch {
        return false;
      }
    }

    // Check once per session without throwing if the optional file hasn't been added yet
    this.optionalSfxCache.set(filename, 'loading');
    const url = `${OPTIONAL_SFX_BASE}${filename}`;
    fetch(url, { method: 'HEAD' })
      .then((res) => {
        if (!res.ok) {
          this.optionalSfxCache.set(filename, 'missing');
          return;
        }
        const sfx = new Audio(url);
        sfx.preload = 'auto';
        sfx.volume = volume;
        this.optionalSfxCache.set(filename, sfx);
      })
      .catch(() => {
        this.optionalSfxCache.set(filename, 'missing');
      });
    return false;
  }

  public startMusic() {
    this.bgmStarted = true;
    const audio = this.ensureBgm();
    if (!audio) return;
    audio.volume = this.musicMode === 'minigame' ? this.minigameBgmVolume : this.homeBgmVolume;
    audio.muted = this.muted;
    if (this.muted) {
      audio.pause();
      return;
    }
    if (audio.paused) {
      audio.play().catch(() => {
        // Browser blocked autoplay before gesture; next user gesture will retry
      });
    }
  }

  public setMusicMode(mode: 'home' | 'minigame') {
    const audio = this.ensureBgm();
    if (!audio) {
      this.musicMode = mode;
      return;
    }
    if (this.musicMode === mode) {
      this.startMusic();
      return;
    }
    this.musicMode = mode;
    if (mode === 'minigame') {
      audio.loop = true;
      audio.src = MINIGAME_BGM_TRACK;
      audio.volume = this.minigameBgmVolume;
      audio.currentTime = 0;
    } else {
      audio.loop = true;
      audio.src = this.usingFallback ? HOME_BGM_FALLBACK_TRACKS[this.homeTrackIndex] : HOME_BGM_PRIMARY;
      audio.volume = this.homeBgmVolume;
      audio.currentTime = 0;
    }
    this.startMusic();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.bgm) {
      this.bgm.muted = muted;
      if (muted) {
        this.bgm.pause();
      } else if (this.bgmStarted) {
        this.bgm.play().catch(() => undefined);
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock() {
    this.getCtx();
    this.startMusic();
  }

  public playMeow(isAdult = false) {
    if (this.playOptionalSfx(isAdult ? 'meow-adult.mp3' : 'meow.mp3', 0.42)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc2.type = 'sine';
    const base = isAdult ? 410 : 680;
    osc.frequency.setValueAtTime(base * 0.9, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 1.12, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.42);

    osc2.frequency.setValueAtTime(base * 1.8, now);
    osc2.frequency.exponentialRampToValueAtTime(base * 2.5, now + 0.11);
    osc2.frequency.exponentialRampToValueAtTime(base * 1.5, now + 0.4);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isAdult ? 1600 : 2400, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.46);
    osc2.stop(now + 0.46);
  }

  public playPurr() {
    if (this.playOptionalSfx('purr.mp3', 0.35)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(30, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(12, now);
    lfoGain.gain.setValueAtTime(0.035, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(170, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.12);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.75);
    lfo.stop(now + 0.75);
  }

  public playEat() {
    if (this.playOptionalSfx('eat.mp3', 0.4)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bites = [0, 0.14, 0.28];
    bites.forEach((offset, i) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const freq = 340 + i * 35;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, t + 0.05);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, t + 0.11);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playDrink() {
    if (this.playOptionalSfx('drink.mp3', 0.38)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.16, 0.34].forEach((offset, i) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420 + i * 65, t);
      osc.frequency.exponentialRampToValueAtTime(760 + i * 50, t + 0.08);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playWash() {
    if (this.playOptionalSfx('wash.mp3', 0.38)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, t);
      osc.frequency.exponentialRampToValueAtTime(n * 1.12, t + 0.14);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playPlayBounce() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playTvToggle(on: boolean) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (on) {
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.11);
    } else {
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playRoomSwitch() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37].forEach((freq, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playSoftClick() {
    if (this.playOptionalSfx('click.mp3', 0.3)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.05);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playSleepChime() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 392.0].forEach((freq, i) => {
      const t = now + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playKettleSteam() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.linearRampToValueAtTime(1040, now + 0.25);
    osc.frequency.linearRampToValueAtTime(980, now + 0.4);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playSoapBubbles() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pops = [580, 740, 920];
    pops.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.4, t + 0.06);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playShowerRinse() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.45);
  }

  public playHairDryer() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.3;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.55);
  }

  public playMouseCatch() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Happy coin + playful pop chime
    [659.25, 880.0, 1174.66].forEach((freq, i) => {
      const t = now + i * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playMouseEscape() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playMinigameEnd() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }

  public playGrowthFanfare() {
    if (this.playOptionalSfx('fanfare.mp3', 0.45)) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((freq, i) => {
      const t = now + i * 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }
}

export const soundEngine = new SoundEngine();
