import { GAME_CONFIG } from '../config/gameConfig.js';
import { Bullet } from '../entities/Bullet.js';
import { degToRad, isPointInsideBounds } from '../utils/MathUtils.js';

const NORMAL_BULLET_TEXTURE_KEY = 'player_bullet';
const DISRUPTED_BULLET_TEXTURE_KEY = 'player_bullet_disrupted';

/**
 * Manages pooled player bullets, firing cooldown enforcement,
 * procedural normal & disrupted bullet textures, zigzag trajectory updates,
 * and strict damage-boundary cleanup.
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
    this.disruptCfg = GAME_CONFIG.bulletDisruption;
    this.firingCfg = GAME_CONFIG.firing;

    this.lastFireTimeMs = -Infinity;
    this.volleyCounter = 0;

    this.createBulletTextures();

    this.group = scene.physics.add.group({
      classType: Bullet,
      maxSize: this.bulletCfg.maxPoolSize,
      runChildUpdate: false,
    });

    // Pre-allocate initial pool so normal firing creates zero runtime objects.
    for (let i = 0; i < this.bulletCfg.poolSize; i += 1) {
      const bullet = new Bullet(scene, -100, -100, NORMAL_BULLET_TEXTURE_KEY);
      this.group.add(bullet, true);
      bullet.deactivate();
    }
  }

  /**
   * Generates crisp procedural textures for normal yellow/orange and disrupted purple bullets.
   */
  createBulletTextures() {
    const { colors } = this.bulletCfg;
    this.createCapsuleTexture(NORMAL_BULLET_TEXTURE_KEY, colors.core, colors.mid, colors.glow);
    this.createCapsuleTexture(
      DISRUPTED_BULLET_TEXTURE_KEY,
      colors.disruptedCore,
      colors.disruptedMid,
      colors.disruptedGlow
    );
  }

  /**
   * Helper to render a glowing capsule projectile texture once.
   */
  createCapsuleTexture(key, coreColor, midColor, glowColor) {
    if (this.scene.textures.exists(key)) {
      return;
    }

    const { length, radius } = this.bulletCfg;
    const width = length + 14;
    const height = radius * 2 + 14;
    const cx = width / 2;
    const cy = height / 2;

    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    g.fillStyle(glowColor, 0.25);
    g.fillRoundedRect(
      cx - length / 2 - 4,
      cy - radius - 4,
      length + 8,
      (radius + 4) * 2,
      radius + 4
    );

    g.fillStyle(glowColor, 0.65);
    g.fillRoundedRect(
      cx - length / 2 - 1,
      cy - radius - 1.5,
      length + 2,
      (radius + 1.5) * 2,
      radius + 1.5
    );

    g.fillStyle(midColor, 1);
    g.fillRoundedRect(cx - length / 2, cy - radius + 0.5, length, (radius - 0.5) * 2, radius - 0.5);

    g.fillStyle(coreColor, 1);
    g.fillEllipse(cx + length * 0.16, cy, length * 0.52, radius * 1.15);

    g.generateTexture(key, width, height);
    g.destroy();
  }

  /**
   * Fires a synchronized volley from all unblocked barrel tips if effective cooldown elapsed.
   * Supports Rapid Fire cooldown multiplier and Triple Shot angular spread cleanly.
   * @param {Array<{ index: number, x: number, y: number, angleRad: number }>} barrelTips
   * @param {{
   *   isBarrelBlocked?: (index: number) => boolean,
   *   isDisrupted?: boolean,
   *   cooldownMultiplier?: number,
   *   bulletsPerMouth?: number,
   *   spreadAngleDeg?: number,
   * }} [options]
   * @returns {{ fired: boolean, firedIndices: number[] }}
   */
  tryFireVolley(barrelTips, options = {}) {
    const cooldownMultiplier = options.cooldownMultiplier ?? 1;
    const effectiveCooldownMs = this.firingCfg.cooldownMs * cooldownMultiplier;
    const now = this.scene.time.now;
    if (now - this.lastFireTimeMs < effectiveCooldownMs) {
      return { fired: false, firedIndices: [] };
    }

    const isBarrelBlocked = options.isBarrelBlocked ?? (() => false);
    const isDisrupted = Boolean(options.isDisrupted);
    const bulletsPerMouth = Math.max(1, options.bulletsPerMouth ?? 1);
    const spreadAngleRad = degToRad(options.spreadAngleDeg ?? 0);
    const textureKey = isDisrupted ? DISRUPTED_BULLET_TEXTURE_KEY : NORMAL_BULLET_TEXTURE_KEY;

    // Symmetrical angular offsets (e.g., 1 => [0], 3 => [-spread, 0, +spread]).
    const halfCount = (bulletsPerMouth - 1) / 2;

    const firedIndices = [];
    for (let i = 0; i < barrelTips.length; i += 1) {
      const tip = barrelTips[i];
      if (isBarrelBlocked(tip.index)) {
        continue;
      }

      if (!isPointInsideBounds(tip.x, tip.y, this.damageBounds)) {
        continue;
      }

      let mouthFired = false;
      for (let b = 0; b < bulletsPerMouth; b += 1) {
        const angleOffset = (b - halfCount) * spreadAngleRad;
        const bullet = this.group.get(tip.x, tip.y, textureKey);
        if (!bullet) {
          continue;
        }

        const initialSign = (this.volleyCounter + tip.index + b) % 2 === 0 ? 1 : -1;
        bullet.fire(
          tip.x,
          tip.y,
          tip.angleRad + angleOffset,
          this.bulletCfg.speed,
          this.bulletCfg.damage,
          {
            isDisrupted,
            textureKey,
            lateralSpeedPxPerSec: this.disruptCfg.lateralSpeedPxPerSec,
            halfPeriodSec: this.disruptCfg.halfPeriodSec,
            forwardSpeedMultiplier: this.disruptCfg.forwardSpeedMultiplier,
            initialSign,
          }
        );
        mouthFired = true;
      }

      if (mouthFired) {
        firedIndices.push(tip.index);
      }
    }

    if (firedIndices.length > 0) {
      this.lastFireTimeMs = now;
      this.volleyCounter += 1;
      return { fired: true, firedIndices };
    }

    return { fired: false, firedIndices };
  }

  /**
   * Updates disrupted zigzag bullet trajectories and enforces strict damage boundary limits.
   * @param {number} deltaSec
   */
  update(deltaSec) {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const bullet = children[i];
      if (!bullet.active) {
        continue;
      }

      if (bullet.isDisrupted) {
        bullet.updateTrajectory(deltaSec);
      }

      if (!isPointInsideBounds(bullet.x, bullet.y, this.damageBounds)) {
        bullet.deactivate();
      }
    }
  }

  /**
   * Deactivates all active bullets and resets cooldown (used on Game Over / Restart).
   */
  clearAll() {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const bullet = children[i];
      if (bullet.active || bullet.visible) {
        bullet.deactivate();
      }
    }
    this.lastFireTimeMs = -Infinity;
    this.volleyCounter = 0;
  }

  /**
   * Returns the Phaser physics group for collision/overlap registration.
   * @returns {Phaser.Physics.Arcade.Group}
   */
  getGroup() {
    return this.group;
  }

  /**
   * Returns the number of currently active bullets.
   * @returns {number}
   */
  getActiveCount() {
    return this.group.countActive(true);
  }

  destroy() {
    this.group.clear(true, true);
  }
}
