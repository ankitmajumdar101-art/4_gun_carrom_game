import Phaser from 'phaser';
import { VISUAL_CONFIG } from '../config/VisualConfig.js';
import { randomRange } from './MathUtils.js';

/**
 * Lightweight procedural VFX & particle manager for Phase 5.
 * Uses pooled Phaser particle emitters and short-lived tweens for:
 * - Aircraft destruction (flash, energy sparks, metallic debris, fading smoke)
 * - Heavy Destroyer layered blast
 * - Bomb neutralization pop
 * - RGB power-up rainbow burst
 * - Player damage sparks & Game Over turret explosion
 * - Subtle aircraft engine exhaust trails & damage smoke/sparks
 */
export class EffectsManager {
  /**
   * @param {Phaser.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.q = VISUAL_CONFIG.quality;
    this.density = this.q.particleDensity;

    this.createParticleTextures();

    this.sparkEmitter = scene.add.particles(0, 0, 'fx_spark', {
      speed: { min: 60, max: 190 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.0, end: 0.08 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 180, max: 380 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    this.sparkEmitter.setDepth(32);

    this.smokeEmitter = scene.add.particles(0, 0, 'fx_smoke', {
      speed: { min: 12, max: 48 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.55, end: 1.45 },
      alpha: { start: 0.34, end: 0 },
      lifespan: { min: 280, max: 520 },
      emitting: false,
    });
    this.smokeEmitter.setDepth(28);

    this.debrisEmitter = scene.add.particles(0, 0, 'fx_debris', {
      speed: { min: 45, max: 165 },
      angle: { min: 0, max: 360 },
      rotate: { min: 0, max: 360 },
      scale: { start: 1.0, end: 0.4 },
      alpha: { start: 0.95, end: 0 },
      lifespan: { min: 320, max: 620 },
      emitting: false,
    });
    this.debrisEmitter.setDepth(31);

    this.exhaustEmitter = scene.add.particles(0, 0, 'fx_spark', {
      speed: { min: 8, max: 26 },
      scale: { start: 0.48, end: 0.05 },
      alpha: { start: 0.55, end: 0 },
      lifespan: 220,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    this.exhaustEmitter.setDepth(11);

    this.activeRings = new Set();
  }

  createParticleTextures() {
    if (!this.scene.textures.exists('fx_spark')) {
      const tex = this.scene.textures.createCanvas('fx_spark', 14, 14);
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(7, 7, 0.5, 7, 7, 6.5);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(7, 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      tex.refresh();
    }

    if (!this.scene.textures.exists('fx_smoke')) {
      const tex = this.scene.textures.createCanvas('fx_smoke', 24, 24);
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
      g.addColorStop(0, 'rgba(148,163,184,0.8)');
      g.addColorStop(0.55, 'rgba(71,85,105,0.35)');
      g.addColorStop(1, 'rgba(30,41,59,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(12, 12, 11, 0, Math.PI * 2);
      ctx.fill();
      tex.refresh();
    }

    if (!this.scene.textures.exists('fx_debris')) {
      const tex = this.scene.textures.createCanvas('fx_debris', 10, 6);
      const ctx = tex.getContext();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(1, 1, 8, 4);
      ctx.fillStyle = '#475569';
      ctx.fillRect(1, 3, 8, 2);
      tex.refresh();
    }
  }

  spawnRing(x, y, startR, endR, duration, color, fillAlpha = 0.25) {
    const ring = this.scene.add.circle(x, y, startR);
    ring.setStrokeStyle(2.6, color, 0.95);
    ring.setFillStyle(color, fillAlpha);
    ring.setDepth(29);
    this.activeRings.add(ring);

    this.scene.tweens.add({
      targets: ring,
      scale: endR / startR,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.activeRings.delete(ring);
        ring.destroy();
      },
    });
  }

  /**
   * Standard or heavy enemy aircraft destruction burst.
   */
  spawnAircraftExplosion(x, y, isHeavy = false, accentColor = 0xf97316) {
    const sparkCount = Math.max(4, Math.round((isHeavy ? 28 : 14) * this.density));
    const smokeCount = Math.max(2, Math.round((isHeavy ? 9 : 4) * this.density));
    const debrisCount = this.q.enableDebris
      ? Math.max(2, Math.round((isHeavy ? 10 : 5) * this.density))
      : 0;

    this.sparkEmitter.setParticleTint([0xfef08a, accentColor, 0xf97316]);
    this.sparkEmitter.explode(sparkCount, x, y);

    this.smokeEmitter.explode(smokeCount, x, y);
    if (debrisCount > 0) {
      this.debrisEmitter.setParticleTint(isHeavy ? 0xef4444 : 0x94a3b8);
      this.debrisEmitter.explode(debrisCount, x, y);
    }

    this.spawnRing(x, y, isHeavy ? 10 : 6, isHeavy ? 72 : 42, isHeavy ? 380 : 250, accentColor, 0.28);
    if (isHeavy) {
      this.spawnRing(x, y, 6, 48, 220, 0xfef08a, 0.4);
    }
  }

  /**
   * Compact bomb neutralization or impact pop.
   */
  spawnBombExplosion(x, y, color = 0x38bdf8, isHeavyImpact = false) {
    const count = Math.max(4, Math.round((isHeavyImpact ? 24 : 9) * this.density));
    this.sparkEmitter.setParticleTint([0xffffff, color, 0xfbbf24]);
    this.sparkEmitter.explode(count, x, y);

    if (isHeavyImpact) {
      this.smokeEmitter.explode(Math.round(7 * this.density), x, y);
      this.debrisEmitter.setParticleTint(0x94a3b8);
      this.debrisEmitter.explode(Math.round(6 * this.density), x, y);
    }

    this.spawnRing(
      x,
      y,
      isHeavyImpact ? 10 : 4,
      isHeavyImpact ? 76 : 26,
      isHeavyImpact ? 360 : 185,
      color,
      isHeavyImpact ? 0.32 : 0.22
    );
  }

  /**
   * Vibrant rainbow RGB particle burst for special power-up aircraft destruction.
   */
  spawnPowerUpExplosion(x, y, symbolHex) {
    this.sparkEmitter.setParticleTint([0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7]);
    this.sparkEmitter.explode(Math.max(10, Math.round(24 * this.density)), x, y);

    this.spawnRing(x, y, 8, 56, 320, symbolHex, 0.3);
    this.spawnRing(x, y, 12, 76, 420, 0xffffff, 0.14);
  }

  /**
   * Dramatic turret destruction sequence on Game Over.
   */
  spawnTurretDestruction(x, y) {
    this.sparkEmitter.setParticleTint([0xfef08a, 0xf97316, 0xef4444, 0x38bdf8]);
    this.sparkEmitter.explode(Math.round(48 * this.density), x, y);
    this.smokeEmitter.explode(Math.round(14 * this.density), x, y);
    this.debrisEmitter.setParticleTint(0x64748b);
    this.debrisEmitter.explode(Math.round(16 * this.density), x, y);

    this.spawnRing(x, y, 12, 130, 560, 0xf97316, 0.36);
    this.spawnRing(x, y, 18, 170, 740, 0xef4444, 0.16);
  }

  /**
   * Small directional muzzle sparks when a turret barrel fires.
   */
  spawnMuzzleSparks(x, y, color = 0xfef08a) {
    if (!this.q.enableGlow) return;
    this.sparkEmitter.setParticleTint(color);
    this.sparkEmitter.explode(2, x, y);
  }

  /**
   * Subtle aircraft engine exhaust trail puff.
   */
  emitExhaust(x, y, tint = 0x60a5fa, count = 1) {
    if (!this.q.enableExhaustTrails) return;
    this.exhaustEmitter.setParticleTint(tint);
    this.exhaustEmitter.emitParticleAt(x, y, count);
  }

  /**
   * Occasional damage sparks / smoke from damaged turret states.
   */
  emitTurretDamage(x, y, isCritical) {
    const ox = x + randomRange(-24, 24);
    const oy = y + randomRange(-24, 24);
    if (isCritical) {
      this.sparkEmitter.setParticleTint([0xef4444, 0xfbbf24]);
      this.sparkEmitter.emitParticleAt(ox, oy, 2);
    }
    this.smokeEmitter.emitParticleAt(ox, oy, 1);
  }

  clearTransient() {
    for (const ring of this.activeRings) {
      this.scene.tweens.killTweensOf(ring);
      ring.destroy();
    }
    this.activeRings.clear();
  }

  destroy() {
    this.clearTransient();
    this.sparkEmitter.destroy();
    this.smokeEmitter.destroy();
    this.debrisEmitter.destroy();
    this.exhaustEmitter.destroy();
  }
}
