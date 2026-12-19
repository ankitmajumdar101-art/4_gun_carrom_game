import Phaser from 'phaser';
import { BOMB_CONFIGS, BOMB_TYPES } from '../config/BombConfig.js';
import {
  GAME_CONFIG,
  getCenterPosition,
  getDamageBoundary,
  getViewportBounds,
} from '../config/gameConfig.js';
import { Turret } from '../entities/Turret.js';
import { BombSystem } from '../systems/BombSystem.js';
import { BulletSystem } from '../systems/BulletSystem.js';
import { EnemySpawner } from '../systems/EnemySpawner.js';
import { HealthSystem } from '../systems/HealthSystem.js';
import { InputSystem } from '../systems/InputSystem.js';
import { StatusEffectSystem } from '../systems/StatusEffectSystem.js';
import { GameOverUI } from '../ui/GameOverUI.js';
import { HUD } from '../ui/HUD.js';
import { isPointInsideBounds, randomInt } from '../utils/MathUtils.js';

const SPARK_TEXTURE_KEY = 'explosion_spark';

/**
 * Primary gameplay scene integrating Phase 1 core mechanics with Phase 2:
 * five enemy aircraft types, four specialized bomb types, bullet-to-bomb
 * interception (prioritized over bomb-to-turret hits), independent status
 * effects, player health, minimal HUD, and Game Over / Restart flow.
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });

    this.damageBounds = getDamageBoundary();
    this.viewportBounds = getViewportBounds();
    this.centerPos = getCenterPosition();

    this.isGameOver = false;

    this.turret = null;
    this.inputSystem = null;
    this.bulletSystem = null;
    this.enemySpawner = null;
    this.bombSystem = null;
    this.statusEffects = null;
    this.healthSystem = null;
    this.hud = null;
    this.gameOverUI = null;
    this.explosionEmitter = null;
  }

  create() {
    this.isGameOver = false;
    this.cameras.main.setBackgroundColor(GAME_CONFIG.backgroundColor);

    this.drawBattlefield();
    this.createExplosionTexture();

    this.statusEffects = new StatusEffectSystem(GAME_CONFIG.turret.barrelCount);
    this.hud = new HUD(this, this.damageBounds);
    this.healthSystem = new HealthSystem(GAME_CONFIG.health.maxHealth, (hp, maxHp) => {
      if (this.hud) {
        this.hud.updateHealth(hp, maxHp);
      }
    });

    this.turret = new Turret(this, this.centerPos.x, this.centerPos.y);
    this.bulletSystem = new BulletSystem(this, this.damageBounds);
    this.bombSystem = new BombSystem(this, this.viewportBounds);
    this.enemySpawner = new EnemySpawner(
      this,
      this.viewportBounds,
      this.damageBounds,
      this.centerPos,
      (enemy) => this.handleEnemyDropBomb(enemy)
    );

    this.inputSystem = new InputSystem(this, {
      onFireRequested: () => this.handleFireVolley(),
      isRotationDisabled: () =>
        Boolean(this.statusEffects && this.statusEffects.isRotationDisabled()),
      isInputEnabled: () => !this.isGameOver,
    });

    this.gameOverUI = new GameOverUI(this, () => this.restartGame());

    this.hud.updateHealth(this.healthSystem.getHealth(), this.healthSystem.getMaxHealth());
    this.hud.updateStatusEffects(this.statusEffects);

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
    for (
      let x = Math.ceil(b.x / gridMinorSize) * gridMinorSize;
      x < b.x + b.width;
      x += gridMinorSize
    ) {
      g.moveTo(x, b.y);
      g.lineTo(x, b.y + b.height);
    }
    for (
      let y = Math.ceil(b.y / gridMinorSize) * gridMinorSize;
      y < b.y + b.height;
      y += gridMinorSize
    ) {
      g.moveTo(b.x, y);
      g.lineTo(b.x + b.width, y);
    }
    g.strokePath();

    // Major tactical grid inside damage boundary.
    g.lineStyle(1.5, colors.majorGrid, 0.9);
    g.beginPath();
    for (
      let x = Math.ceil(b.x / gridMajorSize) * gridMajorSize;
      x < b.x + b.width;
      x += gridMajorSize
    ) {
      g.moveTo(x, b.y);
      g.lineTo(x, b.y + b.height);
    }
    for (
      let y = Math.ceil(b.y / gridMajorSize) * gridMajorSize;
      y < b.y + b.height;
      y += gridMajorSize
    ) {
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
    g.moveTo(b.x, b.y + bracketLen);
    g.lineTo(b.x, b.y);
    g.lineTo(b.x + bracketLen, b.y);

    g.moveTo(b.x + b.width - bracketLen, b.y);
    g.lineTo(b.x + b.width, b.y);
    g.lineTo(b.x + b.width, b.y + bracketLen);

    g.moveTo(b.x + b.width, b.y + b.height - bracketLen);
    g.lineTo(b.x + b.width, b.y + b.height);
    g.lineTo(b.x + b.width - bracketLen, b.y + b.height);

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
   * Fires a synchronized volley from all unblocked turret firing mouths.
   * Respects active bullet disruption by launching zigzag bullets.
   */
  handleFireVolley() {
    if (this.isGameOver || !this.turret || !this.bulletSystem || !this.statusEffects) {
      return;
    }

    const barrelTips = this.turret.getBarrelTips();
    const result = this.bulletSystem.tryFireVolley(barrelTips, {
      isBarrelBlocked: (index) => this.statusEffects.isBarrelBlocked(index),
      isDisrupted: this.statusEffects.isBulletDisruptionActive(),
    });

    if (result.fired) {
      this.turret.triggerMuzzleFlash(result.firedIndices);
    }
  }

  /**
   * Spawns the appropriate specialized bomb from an attacking enemy aircraft.
   * Barrel-jamming bombs aim at a dynamically sampled firing mouth world position;
   * all other bombs aim at the central firing machine.
   * @param {import('../entities/EnemyAircraft.js').EnemyAircraft} enemy
   */
  handleEnemyDropBomb(enemy) {
    if (this.isGameOver || !enemy || !enemy.typeConfig || !enemy.typeConfig.bombType) {
      return;
    }

    const bombType = enemy.typeConfig.bombType;
    const bombCfg = BOMB_CONFIGS[bombType];
    if (!bombCfg) {
      return;
    }

    let targetX = this.centerPos.x;
    let targetY = this.centerPos.y;

    if (bombCfg.targetMode === 'barrel') {
      const tips = this.turret.getBarrelTips();
      const targetBarrel = tips[randomInt(0, tips.length - 1)];
      targetX = targetBarrel.x;
      targetY = targetBarrel.y;
    }

    this.bombSystem.spawnBomb(bombType, enemy.x, enemy.y, targetX, targetY);
  }

  /**
   * Handles bullet interception of any enemy bomb.
   * Prioritized before bomb-to-turret collisions within the same frame.
   * @param {import('../entities/Bullet.js').Bullet} bullet
   * @param {import('../entities/EnemyBomb.js').EnemyBomb} bomb
   */
  handleBulletBombOverlap(bullet, bomb) {
    if (!bullet.active || !bomb.active || bomb.isNeutralized || bomb.isConsumed) {
      return;
    }

    if (!isPointInsideBounds(bullet.x, bullet.y, this.damageBounds)) {
      return;
    }

    const bx = bomb.x;
    const by = bomb.y;
    const neutralCfg = GAME_CONFIG.explosions.bombNeutralize;
    const ringColor = bomb.bombConfig?.colors?.body ?? neutralCfg.ringColor;

    bullet.deactivate();
    if (bomb.neutralize()) {
      this.spawnExplosion(bx, by, {
        particleCount: neutralCfg.particleCount,
        shockwaveStartRadius: neutralCfg.shockwaveStartRadius,
        shockwaveEndRadius: neutralCfg.shockwaveEndRadius,
        shockwaveDurationMs: neutralCfg.shockwaveDurationMs,
        ringColor,
      });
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

    if (
      !isPointInsideBounds(bullet.x, bullet.y, this.damageBounds) ||
      !isPointInsideBounds(enemy.x, enemy.y, this.damageBounds)
    ) {
      return;
    }

    const hitX = enemy.x;
    const hitY = enemy.y;
    bullet.deactivate();

    if (enemy.markDestroyed()) {
      this.spawnExplosion(hitX, hitY);
    }
  }

  /**
   * Evaluates remaining active (non-neutralized) enemy bombs against the turret's
   * exact rotated barrel segments and central circular body.
   */
  checkBombTurretCollisions() {
    if (this.isGameOver || !this.bombSystem || !this.turret) {
      return;
    }

    const bombs = this.bombSystem.getGroup().getChildren();
    for (let i = 0; i < bombs.length; i += 1) {
      const bomb = bombs[i];
      if (!bomb.active || bomb.isNeutralized || bomb.isConsumed) {
        continue;
      }

      if (bomb.bombType === BOMB_TYPES.BARREL_JAM) {
        const hitBarrelIndex = this.turret.getCollidingBarrelIndex(bomb.x, bomb.y, bomb.radius);
        if (hitBarrelIndex >= 0) {
          const hitX = bomb.x;
          const hitY = bomb.y;
          if (bomb.consume()) {
            this.statusEffects.blockBarrel(hitBarrelIndex, bomb.effectDurationMs);
            this.spawnExplosion(hitX, hitY, {
              particleCount: 10,
              shockwaveStartRadius: 5,
              shockwaveEndRadius: 26,
              shockwaveDurationMs: 200,
              ringColor: BOMB_CONFIGS[BOMB_TYPES.BARREL_JAM].colors.body,
            });
          }
          continue;
        }

        // Body-only contact consumes barrel-jamming bombs without jamming any barrel.
        if (this.turret.isCollidingBody(bomb.x, bomb.y, bomb.radius)) {
          const hitX = bomb.x;
          const hitY = bomb.y;
          if (bomb.consume()) {
            this.spawnExplosion(hitX, hitY, {
              particleCount: 6,
              shockwaveStartRadius: 4,
              shockwaveEndRadius: 18,
              shockwaveDurationMs: 160,
              ringColor: 0x94a3b8,
            });
          }
        }
        continue;
      }

      // Non-barrel-specific bombs hit either the central body or any barrel.
      const hitTurret =
        this.turret.isCollidingBody(bomb.x, bomb.y, bomb.radius) ||
        this.turret.getCollidingBarrelIndex(bomb.x, bomb.y, bomb.radius) >= 0;

      if (!hitTurret) {
        continue;
      }

      const hitX = bomb.x;
      const hitY = bomb.y;
      if (!bomb.consume()) {
        continue;
      }

      if (bomb.bombType === BOMB_TYPES.ROTATION_DISABLE) {
        this.statusEffects.disableRotation(bomb.effectDurationMs);
        this.spawnExplosion(hitX, hitY, {
          particleCount: 12,
          shockwaveStartRadius: 6,
          shockwaveEndRadius: 34,
          shockwaveDurationMs: 240,
          ringColor: BOMB_CONFIGS[BOMB_TYPES.ROTATION_DISABLE].colors.body,
        });
      } else if (bomb.bombType === BOMB_TYPES.BULLET_DISRUPTION) {
        this.statusEffects.enableBulletDisruption(bomb.effectDurationMs);
        this.spawnExplosion(hitX, hitY, {
          particleCount: 12,
          shockwaveStartRadius: 6,
          shockwaveEndRadius: 34,
          shockwaveDurationMs: 240,
          ringColor: BOMB_CONFIGS[BOMB_TYPES.BULLET_DISRUPTION].colors.body,
        });
      } else if (bomb.bombType === BOMB_TYPES.HEALTH_DAMAGE) {
        const heavyCfg = GAME_CONFIG.explosions.heavyBombImpact;
        this.turret.triggerDamageFlash();
        this.healthSystem.applyDamage(bomb.damage);
        this.spawnExplosion(hitX, hitY, heavyCfg);

        if (this.healthSystem.isDead()) {
          this.handleGameOver();
          return;
        }
      }
    }
  }

  /**
   * Transitions the session cleanly into Game Over state.
   */
  handleGameOver() {
    if (this.isGameOver) {
      return;
    }

    this.isGameOver = true;
    this.enemySpawner.setSpawningEnabled(false);
    this.enemySpawner.setAttackEnabled(false);
    this.bombSystem.setEnabled(false);

    this.turret.setDestroyed(true);
    this.spawnExplosion(this.centerPos.x, this.centerPos.y, GAME_CONFIG.explosions.turretDestroyed);

    this.bulletSystem.clearAll();
    this.bombSystem.clearAll();
    this.enemySpawner.clearAll();
    this.statusEffects.reset();
    this.hud.updateStatusEffects(this.statusEffects);

    this.gameOverUI.show();
  }

  /**
   * Restores all Phase 1 and Phase 2 states cleanly for a fresh gameplay session
   * without duplicating listeners or leaving stale timers.
   */
  restartGame() {
    this.isGameOver = false;
    this.gameOverUI.hide();

    this.statusEffects.reset();
    this.healthSystem.reset();
    this.inputSystem.reset();

    this.bulletSystem.clearAll();
    this.bombSystem.clearAll();
    this.enemySpawner.clearAll();

    this.bombSystem.setEnabled(true);
    this.enemySpawner.setSpawningEnabled(true);
    this.enemySpawner.setAttackEnabled(true);

    this.turret.reset();
    this.hud.updateHealth(this.healthSystem.getHealth(), this.healthSystem.getMaxHealth());
    this.hud.updateStatusEffects(this.statusEffects);
  }

  /**
   * Displays a temporary particle burst + expanding shockwave ring at (x, y).
   * @param {number} x
   * @param {number} y
   * @param {{
   *   particleCount?: number,
   *   shockwaveStartRadius?: number,
   *   shockwaveEndRadius?: number,
   *   shockwaveDurationMs?: number,
   *   ringColor?: number,
   * }} [options]
   */
  spawnExplosion(x, y, options = {}) {
    const expCfg = GAME_CONFIG.explosions;
    const particleCount = options.particleCount ?? expCfg.particleCount;
    const startR = options.shockwaveStartRadius ?? expCfg.shockwaveStartRadius;
    const endR = options.shockwaveEndRadius ?? expCfg.shockwaveEndRadius;
    const duration = options.shockwaveDurationMs ?? expCfg.shockwaveDurationMs;
    const ringColor = options.ringColor ?? 0xfbbf24;

    if (this.explosionEmitter) {
      this.explosionEmitter.explode(particleCount, x, y);
    }

    const ring = this.add.circle(x, y, startR);
    ring.setStrokeStyle(3, ringColor, 0.95);
    ring.setFillStyle(ringColor, 0.25);
    ring.setDepth(29);

    this.tweens.add({
      targets: ring,
      scale: endR / startR,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        ring.destroy();
      },
    });
  }

  /**
   * Main frame-rate-independent update loop with explicit collision priority:
   * 1. Bullet vs Bomb interception (neutralizes before damage/status checks)
   * 2. Bullet vs Enemy Aircraft
   * 3. Bomb vs Turret (rotated barrel segments + central body)
   * @param {number} _time
   * @param {number} delta
   */
  update(_time, delta) {
    if (this.isGameOver) {
      return;
    }

    const safeDeltaMs = Math.min(delta, 50);
    const deltaSec = safeDeltaMs / 1000;

    // 1. Advance active-gameplay status clock.
    this.statusEffects.update(safeDeltaMs);

    // 2. Rotate turret (ignored & unqueued while rotation-disabled).
    const rotationDeltaDeg = this.inputSystem.consumeRotationDeltaDeg(deltaSec);
    this.turret.rotateByDegrees(rotationDeltaDeg);
    this.turret.update(safeDeltaMs, this.statusEffects);

    // 3. Update bullets (including disrupted zigzag trajectories) and damage boundary.
    this.bulletSystem.update(deltaSec);

    // 4. Spawn/update enemy aircraft and trigger eligible bomb drops.
    this.enemySpawner.update(safeDeltaMs);

    // 5. Update active enemy bombs and clean up expired/off-screen ones.
    this.bombSystem.update(safeDeltaMs);

    // 6. Deterministic collision priority: neutralize intercepted bombs FIRST.
    this.physics.overlap(
      this.bulletSystem.getGroup(),
      this.bombSystem.getGroup(),
      this.handleBulletBombOverlap,
      null,
      this
    );

    this.physics.overlap(
      this.bulletSystem.getGroup(),
      this.enemySpawner.getGroup(),
      this.handleBulletEnemyOverlap,
      null,
      this
    );

    this.checkBombTurretCollisions();

    // 7. Refresh dynamic status indicators on HUD.
    this.hud.updateStatusEffects(this.statusEffects);
  }

  cleanup() {
    if (this.inputSystem) {
      this.inputSystem.destroy();
      this.inputSystem = null;
    }

    if (this.bulletSystem) {
      this.bulletSystem.destroy();
      this.bulletSystem = null;
    }

    if (this.bombSystem) {
      this.bombSystem.destroy();
      this.bombSystem = null;
    }

    if (this.enemySpawner) {
      this.enemySpawner.destroy();
      this.enemySpawner = null;
    }

    if (this.turret) {
      this.turret.destroy();
      this.turret = null;
    }

    if (this.hud) {
      this.hud.destroy();
      this.hud = null;
    }

    if (this.gameOverUI) {
      this.gameOverUI.destroy();
      this.gameOverUI = null;
    }

    if (this.explosionEmitter) {
      this.explosionEmitter.destroy();
      this.explosionEmitter = null;
    }
  }
}
