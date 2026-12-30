import Phaser from 'phaser';
import { BOMB_TYPES } from '../config/BombConfig.js';
import { randomInt } from '../utils/MathUtils.js';

/**
 * Pooled specialized enemy bomb projectile.
 * Moves in a straight, non-homing line toward the target coordinates computed
 * at release time so players have a fair opportunity to intercept it.
 */
export class EnemyBomb extends Phaser.Physics.Arcade.Image {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {string} textureKey
   */
  constructor(scene, x, y, textureKey) {
    super(scene, x, y, textureKey);

    this.bombType = BOMB_TYPES.BARREL_JAM;
    this.bombConfig = null;
    this.damage = 0;
    this.effectDurationMs = 0;
    this.radius = 9;
    this.ageMs = 0;
    this.maxLifetimeMs = 8000;
    this.baseDirX = 1;
    this.baseDirY = 0;
    this.baseSpeed = 80;
    this.currentSpeedMultiplier = 1;
    this.spinSpeedRadPerSec = 0;
    this.isNeutralized = false;
    this.isConsumed = false;
  }

  /**
   * Activates and launches the bomb from (x, y) toward (targetX, targetY).
   * @param {number} x
   * @param {number} y
   * @param {number} targetX
   * @param {number} targetY
   * @param {import('../config/BombConfig.js').BOMB_CONFIGS[keyof typeof import('../config/BombConfig.js').BOMB_CONFIGS]} config
   */
  launch(x, y, targetX, targetY, config) {
    this.bombType = config.type;
    this.bombConfig = config;
    this.radius = config.radius;
    this.effectDurationMs = config.effectDurationMs;
    this.maxLifetimeMs = config.maxLifetimeMs;
    this.ageMs = 0;
    this.isNeutralized = false;
    this.isConsumed = false;

    this.damage =
      config.damageMax > config.damageMin
        ? randomInt(config.damageMin, config.damageMax)
        : config.damageMin;

    this.setTexture(config.textureKey);
    this.enableBody(true, x, y, true, true);
    this.setDepth(14);
    this.setScale(1);

    const dx = targetX - x;
    const dy = targetY - y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;
    const travelAngle = Math.atan2(dirY, dirX);

    this.baseDirX = dirX;
    this.baseDirY = dirY;
    this.baseSpeed = config.speed;
    this.currentSpeedMultiplier = 1;

    if (config.type === BOMB_TYPES.HEALTH_DAMAGE) {
      this.setRotation(travelAngle);
      this.spinSpeedRadPerSec = 0;
    } else if (config.type === BOMB_TYPES.ROTATION_DISABLE) {
      this.setRotation(0);
      this.spinSpeedRadPerSec = 3.2;
    } else if (config.type === BOMB_TYPES.BULLET_DISRUPTION) {
      this.setRotation(0);
      this.spinSpeedRadPerSec = -2.8;
    } else {
      this.setRotation(travelAngle);
      this.spinSpeedRadPerSec = 1.6;
    }

    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        config.radius,
        (this.width - config.radius * 2) / 2,
        (this.height - config.radius * 2) / 2
      );
      this.body.setVelocity(dirX * config.speed, dirY * config.speed);
    }
  }

  /**
   * Updates speed multiplier (e.g. Time Slow = 0.5) without altering baseSpeed.
   * @param {number} speedMultiplier
   */
  applySpeedMultiplier(speedMultiplier) {
    this.currentSpeedMultiplier = speedMultiplier;
    if (this.body) {
      const effectiveSpeed = this.baseSpeed * speedMultiplier;
      this.body.setVelocity(this.baseDirX * effectiveSpeed, this.baseDirY * effectiveSpeed);
    }
  }

  /**
   * Updates lifetime (scaled by speed multiplier so slowed bombs still reach target)
   * and applies derived movement speed.
   * @param {number} deltaMs
   * @param {number} [speedMultiplier=1]
   * @returns {boolean}
   */
  updateBomb(deltaMs, speedMultiplier = 1) {
    if (!this.active || this.isNeutralized || this.isConsumed) {
      return false;
    }

    if (speedMultiplier !== this.currentSpeedMultiplier) {
      this.applySpeedMultiplier(speedMultiplier);
    }

    this.ageMs += deltaMs * speedMultiplier;
    if (this.spinSpeedRadPerSec !== 0) {
      this.rotation += this.spinSpeedRadPerSec * speedMultiplier * (deltaMs / 1000);
    }

    return this.ageMs >= this.maxLifetimeMs;
  }

  /**
   * Neutralizes the bomb due to player bullet interception.
   * Returns true only on the first call to prevent duplicate handling.
   * @returns {boolean}
   */
  neutralize() {
    if (!this.active || this.isNeutralized || this.isConsumed) {
      return false;
    }
    this.isNeutralized = true;
    this.deactivate();
    return true;
  }

  /**
   * Consumes the bomb after contacting the turret or expiring.
   * Returns true only on the first call to prevent duplicate handling.
   * @returns {boolean}
   */
  consume() {
    if (!this.active || this.isNeutralized || this.isConsumed) {
      return false;
    }
    this.isConsumed = true;
    this.deactivate();
    return true;
  }

  /**
   * Stops, hides, and returns the bomb to the pool.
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
