import { ENEMY_TYPE_IDS } from '../config/EnemyTypeConfig.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Lightweight procedural Web Audio synthesizer for arcade sound effects.
 * - Zero external audio assets or network calls.
 * - Gracefully degrades if Web Audio or localStorage is unavailable.
 * - Uses a master DynamicsCompressorNode to prevent clipping/distortion.
 * - Throttles overlapping triggers per sound key.
 * - Persists mute/unmute preference in localStorage.
 */
export class AudioSystem {
  constructor() {
    this.cfg = GAME_CONFIG.audio;
    this.masterVolume = this.cfg.defaultMasterVolume;
    this.muted = this.loadMutePreference();

    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;

    this.lastPlayedAtMs = new Map();
    this.isDestroyed = false;

    this.handleUnlockGesture = this.unlock.bind(this);
    this.handleVisibilityChange = this.onVisibilityChange.bind(this);
    window.addEventListener('pointerdown', this.handleUnlockGesture, { passive: true });
    window.addEventListener('keydown', this.handleUnlockGesture, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  onVisibilityChange() {
    if (!this.ctx) return;
    if (document.hidden && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!document.hidden && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  loadMutePreference() {
    try {
      return window.localStorage.getItem(this.cfg.muteStorageKey) === 'true';
    } catch {
      return false;
    }
  }

  saveMutePreference(muted) {
    try {
      window.localStorage.setItem(this.cfg.muteStorageKey, String(Boolean(muted)));
    } catch {
      // Ignore storage errors gracefully.
    }
  }

  /**
   * Lazily creates and resumes the AudioContext after the first user interaction.
   */
  unlock() {
    if (this.isDestroyed) {
      return;
    }

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }

      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(
          this.muted ? 0 : this.masterVolume,
          this.ctx.currentTime
        );

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(0.6);
      } catch {
        this.ctx = null;
        return;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  createNoiseBuffer(durationSec) {
    if (!this.ctx) return null;
    const length = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Enforces per-sound minimum repeat gaps to avoid harsh stacking/distortion.
   * @param {string} key
   * @param {number} [minGapMs]
   * @returns {boolean}
   */
  canPlay(key, minGapMs = this.cfg.minRepeatGapMs) {
    if (this.isDestroyed || this.muted || !this.ctx || this.ctx.state !== 'running') {
      return false;
    }

    const now = performance.now();
    const prev = this.lastPlayedAtMs.get(key) ?? -Infinity;
    if (now - prev < minGapMs) {
      return false;
    }
    this.lastPlayedAtMs.set(key, now);
    return true;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.saveMutePreference(this.muted);

    if (this.ctx && this.masterGain) {
      const target = this.muted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
  }

  toggleMute() {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTone({
    type = 'sine',
    startFreq,
    endFreq,
    durationSec,
    volume = 0.25,
    delaySec = 0,
  }) {
    if (!this.ctx || !this.compressor) return;
    const t0 = this.ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t0);
    if (endFreq !== undefined && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  playNoise({ durationSec, volume = 0.22, filterFreq = 900, filterEndFreq = 220, delaySec = 0 }) {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterEndFreq), t1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(t0);
    src.stop(t1 + 0.02);
  }

  // --- 11 Game Sound Effects ---

  /** 1. Player firing (once per volley, never when all barrels blocked). */
  playFire(isDisrupted = false) {
    if (!this.canPlay('fire', 70)) return;
    if (isDisrupted) {
      this.playTone({ type: 'sawtooth', startFreq: 520, endFreq: 210, durationSec: 0.09, volume: 0.16 });
      this.playTone({ type: 'triangle', startFreq: 740, endFreq: 320, durationSec: 0.07, volume: 0.11, delaySec: 0.015 });
    } else {
      this.playTone({ type: 'square', startFreq: 480, endFreq: 130, durationSec: 0.085, volume: 0.13 });
      this.playNoise({ durationSec: 0.055, volume: 0.12, filterFreq: 1800, filterEndFreq: 450 });
    }
  }

  /** 2. Enemy aircraft destruction. */
  playEnemyDestroy(enemyTypeId) {
    if (!this.canPlay('enemy_destroy', 55)) return;
    const isHeavy = enemyTypeId === ENEMY_TYPE_IDS.HEAVY_DESTROYER;
    this.playNoise({
      durationSec: isHeavy ? 0.36 : 0.2,
      volume: isHeavy ? 0.32 : 0.22,
      filterFreq: isHeavy ? 720 : 1200,
      filterEndFreq: isHeavy ? 110 : 180,
    });
    this.playTone({
      type: 'triangle',
      startFreq: isHeavy ? 140 : 210,
      endFreq: isHeavy ? 36 : 55,
      durationSec: isHeavy ? 0.3 : 0.16,
      volume: isHeavy ? 0.28 : 0.18,
    });
  }

  /** 3. Enemy bomb release. */
  playBombRelease() {
    if (!this.canPlay('bomb_release', 140)) return;
    this.playTone({ type: 'sine', startFreq: 340, endFreq: 165, durationSec: 0.12, volume: 0.1 });
  }

  /** 4. Enemy bomb neutralization. */
  playBombNeutralize() {
    if (!this.canPlay('bomb_neutralize', 50)) return;
    this.playTone({ type: 'triangle', startFreq: 560, endFreq: 980, durationSec: 0.09, volume: 0.16 });
    this.playNoise({ durationSec: 0.08, volume: 0.12, filterFreq: 2000, filterEndFreq: 700 });
  }

  /** 5. Barrel-blocking impact. */
  playBarrelJam() {
    if (!this.canPlay('barrel_jam', 90)) return;
    this.playTone({ type: 'sawtooth', startFreq: 210, endFreq: 120, durationSec: 0.14, volume: 0.18 });
    this.playTone({ type: 'square', startFreq: 155, endFreq: 95, durationSec: 0.16, volume: 0.12, delaySec: 0.05 });
  }

  /** 6. Rotation-disabling EMP impact. */
  playRotationDisable() {
    if (!this.canPlay('rotation_disable', 100)) return;
    this.playTone({ type: 'sawtooth', startFreq: 860, endFreq: 150, durationSec: 0.26, volume: 0.18 });
    this.playTone({ type: 'sine', startFreq: 420, endFreq: 110, durationSec: 0.24, volume: 0.14, delaySec: 0.03 });
  }

  /** 7. Bullet-disruption impact. */
  playBulletDisruption() {
    if (!this.canPlay('bullet_disruption', 100)) return;
    this.playTone({ type: 'triangle', startFreq: 360, endFreq: 780, durationSec: 0.12, volume: 0.17 });
    this.playTone({ type: 'sine', startFreq: 780, endFreq: 280, durationSec: 0.14, volume: 0.16, delaySec: 0.09 });
    this.playTone({ type: 'triangle', startFreq: 310, endFreq: 660, durationSec: 0.12, volume: 0.14, delaySec: 0.18 });
  }

  /** 8. Player health damage. */
  playPlayerDamage() {
    if (!this.canPlay('player_damage', 90)) return;
    this.playNoise({ durationSec: 0.28, volume: 0.34, filterFreq: 640, filterEndFreq: 95 });
    this.playTone({ type: 'sawtooth', startFreq: 130, endFreq: 38, durationSec: 0.26, volume: 0.28 });
  }

  /** 9. Difficulty stage transition chime. */
  playStageUp() {
    if (!this.canPlay('stage_up', 300)) return;
    this.playTone({ type: 'triangle', startFreq: 440, endFreq: 440, durationSec: 0.11, volume: 0.16, delaySec: 0 });
    this.playTone({ type: 'triangle', startFreq: 587, endFreq: 587, durationSec: 0.11, volume: 0.18, delaySec: 0.1 });
    this.playTone({ type: 'triangle', startFreq: 880, endFreq: 880, durationSec: 0.22, volume: 0.2, delaySec: 0.2 });
  }

  /** 10. Player destruction and Game Over. */
  playGameOver() {
    if (!this.canPlay('game_over', 250)) return;
    this.playNoise({ durationSec: 0.55, volume: 0.38, filterFreq: 900, filterEndFreq: 80 });
    this.playTone({ type: 'sawtooth', startFreq: 260, endFreq: 42, durationSec: 0.55, volume: 0.26 });
    this.playTone({ type: 'triangle', startFreq: 180, endFreq: 58, durationSec: 0.42, volume: 0.18, delaySec: 0.18 });
  }

  /** 11. Game restart ready sound. */
  playRestart() {
    if (!this.canPlay('restart', 150)) return;
    this.playTone({ type: 'sine', startFreq: 440, endFreq: 660, durationSec: 0.1, volume: 0.16 });
    this.playTone({ type: 'triangle', startFreq: 660, endFreq: 880, durationSec: 0.14, volume: 0.15, delaySec: 0.08 });
  }

  // --- Phase 4 Power-Up Sound Effects ---

  /** Special RGB power-up aircraft destruction pop. */
  playPowerUpDestroy() {
    if (!this.canPlay('powerup_destroy', 80)) return;
    this.playTone({ type: 'triangle', startFreq: 520, endFreq: 1040, durationSec: 0.12, volume: 0.16 });
    this.playNoise({ durationSec: 0.12, volume: 0.1, filterFreq: 2400, filterEndFreq: 900 });
  }

  /** Plays a single tailored chime for each power-up acquisition (no loud stacking). */
  playPowerUpAcquire(powerId) {
    if (!this.canPlay('powerup_acquire', 80)) return;
    if (powerId === 'repair') {
      // Soft rising healing chime
      this.playTone({ type: 'sine', startFreq: 523, endFreq: 659, durationSec: 0.14, volume: 0.18 });
      this.playTone({ type: 'sine', startFreq: 659, endFreq: 784, durationSec: 0.2, volume: 0.18, delaySec: 0.09 });
    } else if (powerId === 'shield') {
      // Futuristic shield activation hum
      this.playTone({ type: 'triangle', startFreq: 330, endFreq: 660, durationSec: 0.2, volume: 0.18 });
      this.playTone({ type: 'sine', startFreq: 660, endFreq: 990, durationSec: 0.18, volume: 0.14, delaySec: 0.08 });
    } else if (powerId === 'rapid_fire') {
      // Crisp energetic power surge
      this.playTone({ type: 'sawtooth', startFreq: 420, endFreq: 940, durationSec: 0.12, volume: 0.13 });
      this.playTone({ type: 'triangle', startFreq: 620, endFreq: 1240, durationSec: 0.14, volume: 0.14, delaySec: 0.06 });
    } else if (powerId === 'multi_shot') {
      // Triple ascending spread chord
      this.playTone({ type: 'triangle', startFreq: 440, endFreq: 554, durationSec: 0.09, volume: 0.14 });
      this.playTone({ type: 'triangle', startFreq: 554, endFreq: 659, durationSec: 0.09, volume: 0.14, delaySec: 0.05 });
      this.playTone({ type: 'triangle', startFreq: 659, endFreq: 880, durationSec: 0.14, volume: 0.16, delaySec: 0.1 });
    } else if (powerId === 'freeze') {
      // Crystalline icy descend
      this.playTone({ type: 'sine', startFreq: 1180, endFreq: 740, durationSec: 0.16, volume: 0.15 });
      this.playTone({ type: 'sine', startFreq: 880, endFreq: 440, durationSec: 0.22, volume: 0.15, delaySec: 0.08 });
    } else if (powerId === 'bonus') {
      // Golden celebratory double-ding
      this.playTone({ type: 'triangle', startFreq: 659, endFreq: 659, durationSec: 0.1, volume: 0.17 });
      this.playTone({ type: 'triangle', startFreq: 988, endFreq: 1318, durationSec: 0.22, volume: 0.18, delaySec: 0.09 });
    } else {
      this.playTone({ type: 'sine', startFreq: 520, endFreq: 880, durationSec: 0.16, volume: 0.16 });
    }
  }

  /** Shield neutralizing an incoming enemy bomb. */
  playShieldImpact() {
    if (!this.canPlay('shield_impact', 70)) return;
    this.playTone({ type: 'sine', startFreq: 760, endFreq: 380, durationSec: 0.12, volume: 0.16 });
    this.playTone({ type: 'triangle', startFreq: 1120, endFreq: 620, durationSec: 0.08, volume: 0.1, delaySec: 0.01 });
  }

  /** Short subtle cue when a timed power expires. */
  playPowerExpire() {
    if (!this.canPlay('power_expire', 120)) return;
    this.playTone({ type: 'sine', startFreq: 440, endFreq: 260, durationSec: 0.14, volume: 0.11 });
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    window.removeEventListener('pointerdown', this.handleUnlockGesture);
    window.removeEventListener('keydown', this.handleUnlockGesture);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.lastPlayedAtMs.clear();

    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;
    }
  }
}
