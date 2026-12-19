import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Pooled player projectile entity.
 * Normal bullets travel in a straight line at constant velocity.
 * Bullets fired while Bullet Disruption is active follow a smooth, frame-rate-
 * independent zigzag trajectory until they hit a target or exit the boundary.
 */
export class Bullet extends Phaser.Physics.Arcade.Image {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {string} textureKey
   */
  constructor(scene, x, y, textureKey) {
    super(scene, x, y, textureKey);
    this.damage = GAME_CONFIG.bullets.damage;

    this.isDisrupted = false;
    this.speed = GAME_CONFIG.bullets.speed;
    this.baseDirX = 1;
    this.baseDirY = 0;
    this.perpDirX = 0;
    this.perpDirY = 1;
    this.elapsedSec = 0;
    this.zigzagLateralSpeed = 0;
    this.zigzagHalfPeriodSec = 0.1;
    this.zigzagInitialSign = 1;
  }

  /**
   * Activates this bullet from the pool and launches it along angleRad.
   * @param {number} x World spawn X (barrel tip).
   * @param {number} y World spawn Y (barrel tip).
   * @param {number} angleRad Direction angle in radians at the moment of firing.
   * @param {number} speed Travel speed in pixels per second.
   * @param {number} damage Damage value.
   * @param {{
   *   isDisrupted?: boolean,
   *   textureKey?: string,
   *   lateralSpeedPxPerSec?: number,
   *   halfPeriodSec?: number,
   *   forwardSpeedMultiplier?: number,
   *   initialSign?: number,
   * }} [options]
   */
  fire(x, y, angleRad, speed, damage, options = {}) {
    this.damage = damage;
    this.isDisrupted = Boolean(options.isDisrupted);
    this.elapsedSec = 0;

    if (options.textureKey) {
      this.setTexture(options.textureKey);
    }

    this.baseDirX = Math.cos(angleRad);
    this.baseDirY = Math.sin(angleRad);
    this.perpDirX = -this.baseDirY;
    this.perpDirY = this.baseDirX;

    if (this.isDisrupted) {
      this.speed = speed * (options.forwardSpeedMultiplier ?? 0.96);
      this.zigzagLateralSpeed = options.lateralSpeedPxPerSec ?? 230;
      this.zigzagHalfPeriodSec = options.halfPeriodSec ?? 0.1;
      this.zigzagInitialSign = options.initialSign ?? 1;
    } else {
      this.speed = speed;
      this.zigzagLateralSpeed = 0;
    }

    this.enableBody(true, x, y, true, true);
    this.setDepth(15);

    const radius = GAME_CONFIG.bullets.radius;
    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        radius,
        (this.width - radius * 2) / 2,
        (this.height - radius * 2) / 2
      );
    }

    this.applyVelocity(0);
  }

  /**
   * Advances trajectory state for disrupted zigzag bullets.
   * Normal bullets keep their constant velocity vector.
   * @param {number} deltaSec
   */
  updateTrajectory(deltaSec) {
    if (!this.active || !this.isDisrupted) {
      return;
    }

    this.elapsedSec += deltaSec;
    this.applyVelocity(this.elapsedSec);
  }

  /**
   * Computes and applies instantaneous velocity and heading orientation.
   * @param {number} t Elapsed flight time in seconds.
   */
  applyVelocity(t) {
    let vx = this.baseDirX * this.speed;
    let vy = this.baseDirY * this.speed;

    if (this.isDisrupted && this.zigzagLateralSpeed > 0) {
      // Half-offset initial phase starts at center of the weave immediately on launch.
      const phaseTime = t + this.zigzagHalfPeriodSec * 0.5;
      const cycleIndex = Math.floor(phaseTime / this.zigzagHalfPeriodSec);
      const sign = (cycleIndex % 2 === 0 ? 1 : -1) * this.zigzagInitialSign;
      const lateral = this.zigzagLateralSpeed * sign;
      vx += this.perpDirX * lateral;
      vy += this.perpDirY * lateral;
    }

    if (this.body) {
      this.body.setVelocity(vx, vy);
    }

    this.setRotation(Math.atan2(vy, vx));
  }

  /**
   * Immediately stops, hides, and returns this bullet to the object pool.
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
