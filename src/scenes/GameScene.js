import Phaser from 'phaser';
import {
  GAME_CONFIG,
  getCenterPosition,
  getDamageBoundary,
  getViewportBounds,
} from '../config/gameConfig.js';
import { Turret } from '../entities/Turret.js';
import { BulletSystem } from '../systems/BulletSystem.js';
import { EnemySpawner } from '../systems/EnemySpawner.js';
import { InputSystem } from '../systems/InputSystem.js';
import { isPointInsideBounds } from '../utils/MathUtils.js';

const SPARK_TEXTURE_KEY = 'explosion_spark';

/**
 * Primary Phase 1 gameplay scene.
 * Renders the tactical battlefield and damage boundary, wires input to the fixed
 * central turret and pooled bullet/enemy systems, handles valid collisions, and
 * spawns lightweight explosion feedback.
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });

    this.damageBounds = getDamageBoundary();
    this.viewportBounds = getViewportBounds();
    this.centerPos = getCenterPosition();

    this.turret = null;
    this.inputSystem = null;
    this.bulletSystem = null;
    this.enemySpawner = null;
    this.explosionEmitter = null;
    this.overlapCollider = null;
  }

  create() {
    this.cameras.main.setBackgroundColor(GAME_CONFIG.backgroundColor);

    this.drawBattlefield();
    this.createExplosionTexture();

    this.turret = new Turret(this, this.centerPos.x, this.centerPos.y);
    this.bulletSystem = new BulletSystem(this, this.damageBounds);
    this.enemySpawner = new EnemySpawner(this, this.viewportBounds);

    this.inputSystem = new InputSystem(this, {
      onFireRequested: () => this.handleFireVolley(),
    });

    this.overlapCollider = this.physics.add.overlap(
      this.bulletSystem.getGroup(),
      this.enemySpawner.getGroup(),
      this.handleBulletEnemyOverlap,
      null,
      this
    );

    // Ensure listeners, groups, and emitters are cleaned up on scene shutdown/destroy.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup, this);
  }

  /**
   * Renders the dark tactical grid, subdued outer buffer zone,
   * center reticle ring, and prominent rectangular bullet damage boundary.
   */
  drawBattlefield() {
    const { width, height, battlefield } = GAME_CONFIG;
    const { colors, gridMinorSize, gridMajorSize } = battlefield;
    const b = this.damageBounds;

    const g = this.add.graphics();
    g.setDepth(0);

    // Darker outer zone (enemies pass through here safely; bullets cannot enter).
    g.fillStyle(colors.outerZone, 1);
    g.fillRect(0, 0, width, height);

    // Subtle outer grid lines across the full viewport.
    g.lineStyle(1, colors.outerGrid, 0.55);
    g.beginPath();
    for (let x = 0; x <= width; x += gridMinorSize) {
      g.moveTo(x, 0);
      g.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridMinorSize) {
      g.moveTo(0, y);
      g.lineTo(width, y);
    }
    g.strokePath();

    // Inner bullet damage area background.
    g.fillStyle(colors.innerZone, 1);
    g.fillRect(b.x, b.y, b.width, b.height);

    // Minor tactical grid inside damage boundary.
    g.lineStyle(1, colors.minorGrid, 0.85);
    g.beginPath();
    for (let x = Math.ceil(b.x / gridMinorSize) * gridMinorSize; x < b.x + b.width; x += gridMinorSize) {
      g.moveTo(x, b.y);
      g.lineTo(x, b.y + b.height);
    }
    for (let y = Math.ceil(b.y / gridMinorSize) * gridMinorSize; y < b.y + b.height; y += gridMinorSize) {
      g.moveTo(b.x, y);
      g.lineTo(b.x + b.width, y);
    }
    g.strokePath();

    // Major tactical grid inside damage boundary.
    g.lineStyle(1.5, colors.majorGrid, 0.9);
    g.beginPath();
    for (let x = Math.ceil(b.x / gridMajorSize) * gridMajorSize; x < b.x + b.width; x += gridMajorSize) {
      g.moveTo(x, b.y);
      g.lineTo(x, b.y + b.height);
    }
    for (let y = Math.ceil(b.y / gridMajorSize) * gridMajorSize; y < b.y + b.height; y += gridMajorSize) {
      g.moveTo(b.x, y);
      g.lineTo(b.x + b.width, y);
    }
    g.strokePath();

    // Subtle center radar rings & crosshair lines aligned to the fixed turret pivot.
    const cx = this.centerPos.x;
    const cy = this.centerPos.y;
    g.lineStyle(1, colors.centerReticle, 0.35);
    g.strokeCircle(cx, cy, 120);
    g.strokeCircle(cx, cy, 240);

    g.lineStyle(1, colors.centerReticle, 0.25);
    g.beginPath();
    g.moveTo(b.x, cy);
    g.lineTo(b.x + b.width, cy);
    g.moveTo(cx, b.y);
    g.lineTo(cx, b.y + b.height);
    g.strokePath();

    // Prominent layered boundary border marking the exact bullet damage perimeter.
    g.lineStyle(6, colors.boundaryGlow, 0.16);
    g.strokeRect(b.x, b.y, b.width, b.height);

    g.lineStyle(2.5, colors.boundaryStroke, 0.92);
    g.strokeRect(b.x, b.y, b.width, b.height);

    // High-visibility amber corner brackets for instant spatial readability.
    const bracketLen = 28;
    g.lineStyle(4, colors.cornerBracket, 0.95);
    g.beginPath();
    // Top-left
    g.moveTo(b.x, b.y + bracketLen);
    g.lineTo(b.x, b.y);
    g.lineTo(b.x + bracketLen, b.y);
    // Top-right
    g.moveTo(b.x + b.width - bracketLen, b.y);
    g.lineTo(b.x + b.width, b.y);
    g.lineTo(b.x + b.width, b.y + bracketLen);
    // Bottom-right
    g.moveTo(b.x + b.width, b.y + b.height - bracketLen);
    g.lineTo(b.x + b.width, b.y + b.height);
    g.lineTo(b.x + b.width - bracketLen, b.y + b.height);
    // Bottom-left
    g.moveTo(b.x + bracketLen, b.y + b.height);
    g.lineTo(b.x, b.y + b.height);
    g.lineTo(b.x, b.y + b.height - bracketLen);
    g.strokePath();
  }

  /**
   * Generates a soft radial spark texture and configures the reusable explosion emitter.
   */
  createExplosionTexture() {
    if (!this.textures.exists(SPARK_TEXTURE_KEY)) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 5);
      g.generateTexture(SPARK_TEXTURE_KEY, 12, 12);
      g.destroy();
    }

    const expCfg = GAME_CONFIG.explosions;
    this.explosionEmitter = this.add.particles(0, 0, SPARK_TEXTURE_KEY, {
      speed: { min: expCfg.particleMinSpeed, max: expCfg.particleMaxSpeed },
      angle: { min: 0, max: 360 },
      scale: { start: 1.0, end: 0.1 },
      alpha: { start: 1, end: 0 },
      lifespan: expCfg.particleLifespanMs,
      tint: expCfg.colors,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    this.explosionEmitter.setDepth(30);
  }

  /**
   * Fires a 4-barrel volley simultaneously from the turret's current barrel tips.
   */
  handleFireVolley() {
    if (!this.turret || !this.bulletSystem) {
      return;
    }

    const barrelTips = this.turret.getBarrelTips();
    const fired = this.bulletSystem.tryFireVolley(barrelTips);
    if (fired) {
      this.turret.triggerMuzzleFlash();
    }
  }

  /**
   * Arcade Physics overlap handler between active bullets and enemy aircraft.
   * Strictly enforces that both objects are inside the bullet damage boundary
   * and prevents duplicate destruction of the same aircraft.
   * @param {import('../entities/Bullet.js').Bullet} bullet
   * @param {import('../entities/EnemyAircraft.js').EnemyAircraft} enemy
   */
  handleBulletEnemyOverlap(bullet, enemy) {
    if (!bullet.active || !enemy.active || enemy.isDestroyed) {
      return;
    }

    // Never allow damage outside the rectangular bullet damage boundary.
    if (
      !isPointInsideBounds(bullet.x, bullet.y, this.damageBounds) ||
      !isPointInsideBounds(enemy.x, enemy.y, this.damageBounds)
    ) {
      return;
    }

    // Consume bullet first and guard enemy destruction to prevent double-kills.
    const hitX = enemy.x;
    const hitY = enemy.y;
    bullet.deactivate();

    if (enemy.markDestroyed()) {
      this.spawnExplosion(hitX, hitY);
    }
  }

  /**
   * Displays a temporary burst + expanding shockwave ring at the destruction point.
   * @param {number} x
   * @param {number} y
   */
  spawnExplosion(x, y) {
    const expCfg = GAME_CONFIG.explosions;

    if (this.explosionEmitter) {
      this.explosionEmitter.explode(expCfg.particleCount, x, y);
    }

    // Temporary expanding shockwave ring that self-destroys when tween completes.
    const ring = this.add.circle(x, y, expCfg.shockwaveStartRadius);
    ring.setStrokeStyle(3, 0xfbbf24, 0.95);
    ring.setFillStyle(0xf97316, 0.35);
    ring.setDepth(29);

    this.tweens.add({
      targets: ring,
      scale: expCfg.shockwaveEndRadius / expCfg.shockwaveStartRadius,
      alpha: 0,
      duration: expCfg.shockwaveDurationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        ring.destroy();
      },
    });
  }

  /**
   * Main frame-rate-independent update loop.
   * @param {number} _time Total elapsed game time in ms.
   * @param {number} delta Frame delta time in ms.
   */
  update(_time, delta) {
    // Clamp abnormally large deltas (e.g. after switching browser tabs) to avoid huge jumps.
    const safeDeltaMs = Math.min(delta, 50);
    const deltaSec = safeDeltaMs / 1000;

    // 1. Update turret rotation from continuous keyboard & smoothed wheel inputs.
    const rotationDeltaDeg = this.inputSystem.consumeRotationDeltaDeg(deltaSec);
    this.turret.rotateByDegrees(rotationDeltaDeg);
    this.turret.update(safeDeltaMs);

    // 2. Enforce bullet damage boundary immediately.
    this.bulletSystem.update();

    // 3. Spawn, steer, and clean up enemy aircraft.
    this.enemySpawner.update(safeDeltaMs);
  }

  /**
   * Cleans up owned systems and event listeners to avoid memory leaks.
   */
  cleanup() {
    if (this.overlapCollider) {
      this.overlapCollider.destroy();
      this.overlapCollider = null;
    }

    if (this.inputSystem) {
      this.inputSystem.destroy();
      this.inputSystem = null;
    }

    if (this.bulletSystem) {
      this.bulletSystem.destroy();
      this.bulletSystem = null;
    }

    if (this.enemySpawner) {
      this.enemySpawner.destroy();
      this.enemySpawner = null;
    }

    if (this.turret) {
      this.turret.destroy();
      this.turret = null;
    }

    if (this.explosionEmitter) {
      this.explosionEmitter.destroy();
      this.explosionEmitter = null;
    }
  }
}
