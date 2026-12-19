import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Pooled top-down enemy fighter aircraft.
 * Moves continuously across the battlefield along straight, diagonal, or gently
 * curved paths without being blocked by the bullet damage boundary.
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

    this.pathType = 'straight';
    this.speed = 100;
    this.elapsedSec = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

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

    this.enableBody(true, config.x, config.y, true, true);
    this.setDepth(12);

    const hitboxRadius = GAME_CONFIG.enemies.hitboxRadius;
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
   * Advances movement state and aligns aircraft nose with its instantaneous velocity.
   * @param {number} deltaSec Frame delta time in seconds.
   */
  updateFlight(deltaSec) {
    if (!this.active || this.isDestroyed) {
      return;
    }

    this.elapsedSec += deltaSec;
    this.applyVelocity(this.elapsedSec);
  }

  /**
   * Computes and applies velocity vector and rotation angle at elapsed time t.
   * For curved paths, lateral velocity is the derivative of A * sin(omega * t + phi),
   * producing smooth gentle arcs while keeping forward speed consistent.
   * @param {number} t Elapsed flight time in seconds.
   */
  applyVelocity(t) {
    let vx = this.baseDirX * this.speed;
    let vy = this.baseDirY * this.speed;

    if (this.pathType === 'curved' && this.curveAmplitude > 0) {
      const lateralSpeed =
        this.curveAmplitude *
        this.curveFrequency *
        Math.cos(this.curveFrequency * t + this.curvePhase);
      vx += this.perpDirX * lateralSpeed;
      vy += this.perpDirY * lateralSpeed;
    }

    if (this.body) {
      this.body.setVelocity(vx, vy);
    }

    // Texture is drawn nose-pointing +X (right), so atan2(vy, vx) aligns heading directly.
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
