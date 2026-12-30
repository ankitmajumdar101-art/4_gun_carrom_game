import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { isPointInsideBounds, randomRange } from '../utils/MathUtils.js';

/**
 * Pooled top-down enemy aircraft supporting five data-driven types.
 * Moves continuously along straight, diagonal, or gently curved paths
 * unrestricted by the bullet damage boundary, and attacking types periodically
 * release their specialized bomb while continuing smoothly along their path.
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
    this.elapsedSec = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    this.attackTimerMs = 0;

    // Flight trajectory vectors (pre-allocated fields to avoid GC in update loop).
    this.baseDirX = 1;
    this.baseDirY = 0;
    this.perpDirX = 0;
    this.perpDirY = 1;
    this.curveAmplitude = 0;
    this.curveFrequency = 0;
    this.curvePhase = 0;
  }

  /**
   * Initializes and launches the aircraft along the given flight parameters.
   * @param {{
   *   typeConfig: import('../config/EnemyTypeConfig.js').ENEMY_TYPES[number],
   *   x: number,
   *   y: number,
   *   dirX: number,
   *   dirY: number,
   *   speed: number,
   *   pathType: 'straight' | 'diagonal' | 'curved',
   *   curveAmplitude?: number,
   *   curveFrequency?: number,
   *   curvePhase?: number,
   * }} config
   */
  spawn(config) {
    this.typeConfig = config.typeConfig;
    this.pathType = config.pathType;
    this.speed = config.speed;
    this.baseDirX = config.dirX;
    this.baseDirY = config.dirY;
    this.perpDirX = -config.dirY;
    this.perpDirY = config.dirX;
    this.curveAmplitude = config.curveAmplitude ?? 0;
    this.curveFrequency = config.curveFrequency ?? 0;
    this.curvePhase = config.curvePhase ?? 0;
    this.elapsedSec = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    // Randomized initial attack delay prevents all aircraft attacking simultaneously.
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
    this.enableBody(true, config.x, config.y, true, true);
    this.setDepth(12);

    const hitboxRadius = this.typeConfig.hitboxRadius ?? GAME_CONFIG.enemies.hitboxRadius;
    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        hitboxRadius,
        (this.width - hitboxRadius * 2) / 2,
        (this.height - hitboxRadius * 2) / 2
      );
    }

    this.applyVelocity(0);
  }

  /**
   * Advances movement state, aligns aircraft nose with instantaneous velocity,
   * and returns whether the aircraft should release a bomb this frame.
   * Attack cooldown and elapsed timer remain un-slowed while speedMultiplier
   * slows physical movement cleanly without mutating base speed.
   * @param {number} deltaSec Frame delta time in seconds.
   * @param {number} deltaMs Frame delta time in milliseconds.
   * @param {{ x: number, y: number, width: number, height: number }} damageBounds
   * @param {{ x: number, y: number }} turretPos
   * @param {boolean} canAttackNow
   * @param {number} [speedMultiplier=1]
   * @returns {boolean} True when this aircraft should drop its specialized bomb now.
   */
  updateFlight(deltaSec, deltaMs, damageBounds, turretPos, canAttackNow, speedMultiplier = 1) {
    if (!this.active || this.isDestroyed) {
      return false;
    }

    this.elapsedSec += deltaSec * speedMultiplier;
    this.applyVelocity(this.elapsedSec, speedMultiplier);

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

    // Do not drop bombs directly on top of the central firing machine.
    const distToTurret = Math.hypot(this.x - turretPos.x, this.y - turretPos.y);
    if (distToTurret < GAME_CONFIG.enemies.minBombReleaseDistFromTurret) {
      return false;
    }

    this.attackTimerMs -= this.typeConfig.attackCooldownMs;
    return true;
  }

  /**
   * Computes and applies velocity vector and rotation angle at elapsed time t.
   * @param {number} t Elapsed flight time in seconds.
   * @param {number} [speedMultiplier=1] Derived movement multiplier (e.g. Time Slow = 0.5).
   */
  applyVelocity(t, speedMultiplier = 1) {
    const effectiveSpeed = this.speed * speedMultiplier;
    let vx = this.baseDirX * effectiveSpeed;
    let vy = this.baseDirY * effectiveSpeed;

    if (this.pathType === 'curved' && this.curveAmplitude > 0) {
      const lateralSpeed =
        this.curveAmplitude *
        this.curveFrequency *
        Math.cos(this.curveFrequency * t + this.curvePhase) *
        speedMultiplier;
      vx += this.perpDirX * lateralSpeed;
      vy += this.perpDirY * lateralSpeed;
    }

    if (this.body) {
      this.body.setVelocity(vx, vy);
    }

    // All five textures are drawn nose-pointing +X (right).
    this.setRotation(Math.atan2(vy, vx));
  }

  /**
   * Marks the aircraft destroyed and returns it to the pool.
   * Returns true only on the first call to prevent duplicate kills.
   * @returns {boolean}
   */
  markDestroyed() {
    if (this.isDestroyed || !this.active) {
      return false;
    }
    this.isDestroyed = true;
    this.deactivate();
    return true;
  }

  /**
   * Immediately disables and hides the aircraft for reuse by the spawner pool.
   */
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
