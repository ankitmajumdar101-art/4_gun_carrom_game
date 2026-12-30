import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { isPointInsideBounds, randomRange } from '../utils/MathUtils.js';
import {
  computeAvoidanceSteering,
  enforceRestrictedZoneBoundary,
} from '../utils/RestrictedZoneAvoidance.js';

/**
 * Pooled top-down enemy aircraft supporting five data-driven types.
 * Phase 5:
 * - Smooth predictive avoidance of the central aircraft restricted zone
 *   (accounting for full aircraft collision radius + safety margin).
 * - Subtle visual wing banking during curved/avoidance turns.
 * - Lightweight engine exhaust trails matched to aircraft type.
 */
export class EnemyAircraft extends Phaser.Physics.Arcade.Image {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {string} textureKey
   */
  constructor(scene, x, y, textureKey) {
    super(scene, x, y, textureKey);

    this.typeConfig = null;
    this.pathType = 'straight';
    this.speed = 100;
    this.hitboxRadius = GAME_CONFIG.enemies.hitboxRadius;
    this.elapsedSec = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    this.attackTimerMs = 0;
    this.exhaustTimerMs = 0;

    // Desired base flight direction
    this.baseDirX = 1;
    this.baseDirY = 0;
    this.perpDirX = 0;
    this.perpDirY = 1;

    // Live steered heading (starts matching baseDir; smoothly curves around restricted zone)
    this.dirX = 1;
    this.dirY = 0;
    this.avoidSide = 0;

    this.curveAmplitude = 0;
    this.curveFrequency = 0;
    this.curvePhase = 0;
  }

  spawn(config) {
    this.typeConfig = config.typeConfig;
    this.pathType = config.pathType;
    this.speed = config.speed;
    this.hitboxRadius = this.typeConfig.hitboxRadius ?? GAME_CONFIG.enemies.hitboxRadius;

    this.baseDirX = config.dirX;
    this.baseDirY = config.dirY;
    this.perpDirX = -config.dirY;
    this.perpDirY = config.dirX;
    this.dirX = config.dirX;
    this.dirY = config.dirY;
    this.avoidSide = 0;

    this.curveAmplitude = config.curveAmplitude ?? 0;
    this.curveFrequency = config.curveFrequency ?? 0;
    this.curvePhase = config.curvePhase ?? 0;
    this.elapsedSec = 0;
    this.exhaustTimerMs = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    if (this.typeConfig.canAttack) {
      const initialDelayMs = randomRange(
        this.typeConfig.initialAttackDelayMinMs,
        this.typeConfig.initialAttackDelayMaxMs
      );
      this.attackTimerMs = Math.max(0, this.typeConfig.attackCooldownMs - initialDelayMs);
    } else {
      this.attackTimerMs = 0;
    }

    this.setTexture(this.typeConfig.textureKey);
    this.setScale(1, 1);
    this.enableBody(true, config.x, config.y, true, true);
    this.setDepth(12);

    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        this.hitboxRadius,
        (this.width - this.hitboxRadius * 2) / 2,
        (this.height - this.hitboxRadius * 2) / 2
      );
      this.body.setVelocity(this.dirX * this.speed, this.dirY * this.speed);
    }

    this.setRotation(Math.atan2(this.dirY, this.dirX));
  }

  /**
   * Advances movement with smooth restricted-zone avoidance, hard non-penetration
   * clamping, subtle wing banking, exhaust trail puffs, and attack timer checks.
   */
  updateFlight(
    deltaSec,
    deltaMs,
    damageBounds,
    turretPos,
    canAttackNow,
    speedMultiplier = 1,
    restrictedRadius = 180,
    effects = null
  ) {
    if (!this.active || this.isDestroyed) {
      return false;
    }

    const effectiveDeltaSec = deltaSec * speedMultiplier;
    this.elapsedSec += effectiveDeltaSec;

    // 1. Compute desired heading (includes gentle sinusoidal curve if curved path).
    let desX = this.baseDirX;
    let desY = this.baseDirY;
    if (this.pathType === 'curved' && this.curveAmplitude > 0) {
      const lateralRatio =
        (this.curveAmplitude *
          this.curveFrequency *
          Math.cos(this.curveFrequency * this.elapsedSec + this.curvePhase)) /
        Math.max(40, this.speed);
      desX += this.perpDirX * lateralRatio;
      desY += this.perpDirY * lateralRatio;
    }

    // 2. Steer smoothly around the central restricted zone while keeping exact speed.
    const steer = computeAvoidanceSteering({
      x: this.x,
      y: this.y,
      dirX: this.dirX,
      dirY: this.dirY,
      baseDirX: this.baseDirX,
      baseDirY: this.baseDirY,
      desiredDirX: desX,
      desiredDirY: desY,
      avoidSide: this.avoidSide,
      hitboxRadius: this.hitboxRadius,
      speed: this.speed,
      deltaSec: effectiveDeltaSec,
      centerX: turretPos.x,
      centerY: turretPos.y,
      restrictedRadius,
    });

    this.dirX = steer.dirX;
    this.dirY = steer.dirY;
    this.avoidSide = steer.avoidSide;

    // 3. Hard safety clamp guaranteeing zero penetration even on large frame deltas.
    const guard = enforceRestrictedZoneBoundary(
      this.x,
      this.y,
      this.hitboxRadius,
      turretPos.x,
      turretPos.y,
      restrictedRadius
    );
    if (guard.clamped) {
      this.setPosition(guard.x, guard.y);
      const vn = this.dirX * guard.normalX + this.dirY * guard.normalY;
      if (vn < 0) {
        const tx = this.dirX - guard.normalX * vn;
        const ty = this.dirY - guard.normalY * vn;
        const tLen = Math.hypot(tx, ty) || 1;
        this.dirX = tx / tLen;
        this.dirY = ty / tLen;
      }
    }

    const effectiveSpeed = this.speed * speedMultiplier;
    if (this.body) {
      this.body.setVelocity(this.dirX * effectiveSpeed, this.dirY * effectiveSpeed);
    }

    this.setRotation(Math.atan2(this.dirY, this.dirX));

    // Subtle visual banking squeeze during curved/avoidance turns (hitbox unaffected).
    const bankScaleY = 1 - Math.abs(steer.bankAmount) * 0.1;
    this.setScale(1, bankScaleY);

    // Lightweight engine exhaust trail
    if (effects && this.typeConfig) {
      this.exhaustTimerMs -= deltaMs;
      if (this.exhaustTimerMs <= 0) {
        const tailDist = this.typeConfig.id === 'heavy_destroyer' ? 28 : 20;
        const tx = this.x - this.dirX * tailDist;
        const ty = this.y - this.dirY * tailDist;
        const tint = this.typeConfig.colors?.thrusterOuter ?? 0x60a5fa;
        effects.emitExhaust(tx, ty, tint, this.typeConfig.id === 'heavy_destroyer' ? 2 : 1);
        this.exhaustTimerMs = this.typeConfig.id === 'heavy_destroyer' ? 75 : 105;
      }
    }

    if (!canAttackNow || !this.typeConfig || !this.typeConfig.canAttack) {
      return false;
    }

    const insideBattlefield = isPointInsideBounds(this.x, this.y, damageBounds, 12);
    if (!insideBattlefield) {
      return false;
    }

    this.attackTimerMs += deltaMs;
    if (this.attackTimerMs < this.typeConfig.attackCooldownMs) {
      return false;
    }

    const distToTurret = Math.hypot(this.x - turretPos.x, this.y - turretPos.y);
    if (distToTurret < GAME_CONFIG.enemies.minBombReleaseDistFromTurret) {
      return false;
    }

    this.attackTimerMs -= this.typeConfig.attackCooldownMs;
    return true;
  }

  markDestroyed() {
    if (this.isDestroyed || !this.active) {
      return false;
    }
    this.isDestroyed = true;
    this.deactivate();
    return true;
  }

  deactivate() {
    if (!this.active && !this.visible) {
      return;
    }
    this.disableBody(true, true);
    if (this.body) {
      this.body.stop();
    }
  }
}
