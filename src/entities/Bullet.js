import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Pooled player projectile entity.
 * Travels in a straight line at a constant velocity from its spawn barrel tip
 * and is deactivated immediately upon hitting an enemy or crossing the damage boundary.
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
  }

  /**
   * Activates this bullet from the pool and launches it along angleRad.
   * @param {number} x World spawn X (barrel tip).
   * @param {number} y World spawn Y (barrel tip).
   * @param {number} angleRad Direction angle in radians at the moment of firing.
   * @param {number} speed Travel speed in pixels per second.
   * @param {number} damage Damage value.
   */
  fire(x, y, angleRad, speed, damage) {
    this.damage = damage;
    this.enableBody(true, x, y, true, true);
    this.setRotation(angleRad);
    this.setDepth(15);

    const radius = GAME_CONFIG.bullets.radius;
    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        radius,
        (this.width - radius * 2) / 2,
        (this.height - radius * 2) / 2
      );
      this.body.setVelocity(Math.cos(angleRad) * speed, Math.sin(angleRad) * speed);
    }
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
