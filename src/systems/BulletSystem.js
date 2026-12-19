import { GAME_CONFIG } from '../config/gameConfig.js';
import { Bullet } from '../entities/Bullet.js';
import { isPointInsideBounds } from '../utils/MathUtils.js';

const BULLET_TEXTURE_KEY = 'player_bullet';

/**
 * Manages pooled player bullets, firing cooldown enforcement,
 * procedural bullet texture generation, and strict damage-boundary cleanup.
 */
export class BulletSystem {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} damageBounds
   */
  constructor(scene, damageBounds) {
    this.scene = scene;
    this.damageBounds = damageBounds;
    this.bulletCfg = GAME_CONFIG.bullets;
    this.firingCfg = GAME_CONFIG.firing;

    this.lastFireTimeMs = -Infinity;

    this.createBulletTexture();

    this.group = scene.physics.add.group({
      classType: Bullet,
      maxSize: this.bulletCfg.maxPoolSize,
      runChildUpdate: false,
    });

    // Pre-allocate initial pool so normal firing creates zero runtime objects.
    for (let i = 0; i < this.bulletCfg.poolSize; i += 1) {
      const bullet = new Bullet(scene, -100, -100, BULLET_TEXTURE_KEY);
      this.group.add(bullet, true);
      bullet.deactivate();
    }
  }

  /**
   * Generates a crisp glowing yellow-orange capsule projectile texture procedurally.
   */
  createBulletTexture() {
    if (this.scene.textures.exists(BULLET_TEXTURE_KEY)) {
      return;
    }

    const { length, radius, colors } = this.bulletCfg;
    const width = length + 14;
    const height = radius * 2 + 14;
    const cx = width / 2;
    const cy = height / 2;

    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Soft outer orange halo
    g.fillStyle(colors.glow, 0.25);
    g.fillRoundedRect(cx - length / 2 - 4, cy - radius - 4, length + 8, (radius + 4) * 2, radius + 4);

    // Stronger orange-amber mid glow
    g.fillStyle(colors.glow, 0.65);
    g.fillRoundedRect(cx - length / 2 - 1, cy - radius - 1.5, length + 2, (radius + 1.5) * 2, radius + 1.5);

    // Bright amber body
    g.fillStyle(colors.mid, 1);
    g.fillRoundedRect(cx - length / 2, cy - radius + 0.5, length, (radius - 0.5) * 2, radius - 0.5);

    // Hot white-yellow nose core
    g.fillStyle(colors.core, 1);
    g.fillEllipse(cx + length * 0.16, cy, length * 0.52, radius * 1.15);

    g.generateTexture(BULLET_TEXTURE_KEY, width, height);
    g.destroy();
  }

  /**
   * Fires a synchronized volley from all provided barrel tips if cooldown has elapsed.
   * @param {Array<{ x: number, y: number, angleRad: number }>} barrelTips
   * @returns {boolean} True if a volley was fired, false if blocked by cooldown.
   */
  tryFireVolley(barrelTips) {
    const now = this.scene.time.now;
    if (now - this.lastFireTimeMs < this.firingCfg.cooldownMs) {
      return false;
    }

    this.lastFireTimeMs = now;
    let firedCount = 0;

    for (let i = 0; i < barrelTips.length; i += 1) {
      const tip = barrelTips[i];
      if (!isPointInsideBounds(tip.x, tip.y, this.damageBounds)) {
        continue;
      }

      const bullet = this.group.get(tip.x, tip.y, BULLET_TEXTURE_KEY);
      if (bullet) {
        bullet.fire(
          tip.x,
          tip.y,
          tip.angleRad,
          this.bulletCfg.speed,
          this.bulletCfg.damage
        );
        firedCount += 1;
      }
    }

    return firedCount > 0;
  }

  /**
   * Enforces strict rectangular damage boundary limits on all active bullets.
   * Bullets reaching or crossing the boundary are immediately deactivated and pooled.
   */
  update() {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const bullet = children[i];
      if (!bullet.active) {
        continue;
      }

      if (!isPointInsideBounds(bullet.x, bullet.y, this.damageBounds)) {
        bullet.deactivate();
      }
    }
  }

  /**
   * Returns the Phaser physics group for collision/overlap registration.
   * @returns {Phaser.Physics.Arcade.Group}
   */
  getGroup() {
    return this.group;
  }

  /**
   * Returns the number of currently active bullets (useful for debugging/tests).
   * @returns {number}
   */
  getActiveCount() {
    return this.group.countActive(true);
  }

  /**
   * Destroys the bullet pool cleanly.
   */
  destroy() {
    this.group.clear(true, true);
  }
}
