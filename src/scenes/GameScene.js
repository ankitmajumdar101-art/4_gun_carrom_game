import Phaser from 'phaser';
import { BOMB_CONFIGS, BOMB_TYPES } from '../config/BombConfig.js';
import { POWER_UP_IDS } from '../config/PowerUpConfig.js';
import { SCORE_CONFIG } from '../config/ScoreConfig.js';
import {
  GAME_CONFIG,
  getCenterPosition,
  getDamageBoundary,
  getViewportBounds,
} from '../config/gameConfig.js';
import { Turret } from '../entities/Turret.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { BombSystem } from '../systems/BombSystem.js';
import { BulletSystem } from '../systems/BulletSystem.js';
import { DifficultySystem } from '../systems/DifficultySystem.js';
import { EnemySpawner } from '../systems/EnemySpawner.js';
import { HealthSystem } from '../systems/HealthSystem.js';
import { InputSystem } from '../systems/InputSystem.js';
import { PowerUpSpawner } from '../systems/PowerUpSpawner.js';
import { PowerUpSystem } from '../systems/PowerUpSystem.js';
import { ScoreSystem } from '../systems/ScoreSystem.js';
import { StatusEffectSystem } from '../systems/StatusEffectSystem.js';
import { GameOverUI } from '../ui/GameOverUI.js';
import { HUD } from '../ui/HUD.js';
import { PowerUpHUD } from '../ui/PowerUpHUD.js';
import { isPointInsideBounds, randomInt } from '../utils/MathUtils.js';

const SPARK_TEXTURE_KEY = 'explosion_spark';

/**
 * Primary gameplay scene integrating Phases 1–4:
 * - Five normal enemy aircraft types with progressive difficulty (Easy -> Extreme)
 * - Six rare non-attacking RGB power-up aircraft granting immediate or timed powers
 * - Specialized enemy bombs, shield interception, and bullet-to-bomb interception priority
 * - Scoring, doubled score popups, persistent localStorage high score & mute toggle
 * - Procedural Web Audio arcade sound effects, HUD, Power-Up HUD, Game Over / Restart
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
    this.powerUpSpawner = null;
    this.bombSystem = null;
    this.statusEffects = null;
    this.powerUpSystem = null;
    this.healthSystem = null;
    this.difficultySystem = null;
    this.scoreSystem = null;
    this.audioSystem = null;
    this.hud = null;
    this.powerUpHUD = null;
    this.gameOverUI = null;
    this.explosionEmitter = null;
    this.timeSlowOverlay = null;
    this.floatingTexts = new Set();
  }

  create() {
    this.isGameOver = false;
    this.cameras.main.setBackgroundColor(GAME_CONFIG.backgroundColor);

    this.drawBattlefield();
    this.createTimeSlowOverlay();
    this.createExplosionTexture();

    this.audioSystem = new AudioSystem();
    this.statusEffects = new StatusEffectSystem(GAME_CONFIG.turret.barrelCount);
    this.powerUpSystem = new PowerUpSystem();

    this.hud = new HUD(this, this.damageBounds, {
      initialMuted: this.audioSystem.isMuted(),
      onToggleMute: () => {
        const nowMuted = this.audioSystem.toggleMute();
        this.hud.setMutedState(nowMuted);
      },
    });
    this.powerUpHUD = new PowerUpHUD(this, this.damageBounds);

    this.scoreSystem = new ScoreSystem((score, highScore) => {
      if (this.hud) {
        this.hud.updateScore(score, highScore);
      }
    });

    this.difficultySystem = new DifficultySystem((newStage) => {
      if (this.hud) {
        this.hud.updateStage(newStage);
        this.hud.showStageNotification(newStage);
      }
      if (this.audioSystem) {
        this.audioSystem.playStageUp();
      }
    });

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
      {
        onDropBomb: (enemy) => this.handleEnemyDropBomb(enemy),
        pickEnemyTypeId: () => this.difficultySystem.pickNextEnemyType().forcedTypeId,
      }
    );
    this.powerUpSpawner = new PowerUpSpawner(this, this.viewportBounds);

    this.inputSystem = new InputSystem(this, {
      onFireRequested: () => this.handleFireVolley(),
      isRotationDisabled: () =>
        Boolean(this.statusEffects && this.statusEffects.isRotationDisabled()),
      isInputEnabled: () => !this.isGameOver,
      shouldIgnorePointerDown: (gx, gy) =>
        Boolean(this.hud && this.hud.isPointOverAudioButton(gx, gy)),
    });

    this.gameOverUI = new GameOverUI(this, () => this.restartGame());

    this.bindGameplayEvents();

    const initialStage = this.difficultySystem.getCurrentStage();
    this.hud.updateHealth(this.healthSystem.getHealth(), this.healthSystem.getMaxHealth());
    this.hud.updateScore(this.scoreSystem.getScore(), this.scoreSystem.getHighScore());
    this.hud.updateTime(this.difficultySystem.getFormattedTime());
    this.hud.updateStage(initialStage);
    this.hud.showStageNotification(initialStage);
    this.hud.updateStatusEffects(this.statusEffects);
    this.hud.setDoubleScoreActive(false);
    this.powerUpHUD.update(this.powerUpSystem);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup, this);
  }

  bindGameplayEvents() {
    this.events.on('enemyDestroyed', this.onEnemyDestroyedEvent, this);
    this.events.on('bombNeutralized', this.onBombNeutralizedEvent, this);
  }

  onEnemyDestroyedEvent({ enemyTypeId, x, y }) {
    if (this.isGameOver) return;
    const multiplier = this.powerUpSystem.getScoreMultiplier();
    const points = this.scoreSystem.awardEnemyDestroyed(enemyTypeId, multiplier);
    if (points > 0) {
      const color = multiplier > 1 ? '#fde047' : '#fef08a';
      this.spawnFloatingScore(x, y, `+${points}`, color);
    }
    this.audioSystem.playEnemyDestroy(enemyTypeId);
  }

  onBombNeutralizedEvent({ x, y, color }) {
    if (this.isGameOver) return;
    const multiplier = this.powerUpSystem.getScoreMultiplier();
    const points = this.scoreSystem.awardBombNeutralized(multiplier);
    if (points > 0) {
      const hex =
        multiplier > 1
          ? '#fde047'
          : color
            ? `#${color.toString(16).padStart(6, '0')}`
            : '#7dd3fc';
      this.spawnFloatingScore(x, y, `+${points}`, hex);
    }
    this.audioSystem.playBombNeutralize();
  }

  drawBattlefield() {
    const { width, height, battlefield } = GAME_CONFIG;
    const { colors, gridMinorSize, gridMajorSize } = battlefield;
    const b = this.damageBounds;

    const g = this.add.graphics();
    g.setDepth(0);

    g.fillStyle(colors.outerZone, 1);
    g.fillRect(0, 0, width, height);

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

    g.fillStyle(colors.innerZone, 1);
    g.fillRect(b.x, b.y, b.width, b.height);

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

    g.lineStyle(6, colors.boundaryGlow, 0.16);
    g.strokeRect(b.x, b.y, b.width, b.height);

    g.lineStyle(2.5, colors.boundaryStroke, 0.92);
    g.strokeRect(b.x, b.y, b.width, b.height);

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
   * Subtle icy battlefield frost overlay shown only during Time Slow.
   */
  createTimeSlowOverlay() {
    const b = this.damageBounds;
    this.timeSlowOverlay = this.add.rectangle(
      b.x + b.width / 2,
      b.y + b.height / 2,
      b.width,
      b.height,
      0x38bdf8,
      1
    );
    this.timeSlowOverlay.setDepth(4);
    this.timeSlowOverlay.setAlpha(0);
  }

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

  handleFireVolley() {
    if (
      this.isGameOver ||
      !this.turret ||
      !this.bulletSystem ||
      !this.statusEffects ||
      !this.powerUpSystem
    ) {
      return;
    }

    const isDisrupted = this.statusEffects.isBulletDisruptionActive();
    const barrelTips = this.turret.getBarrelTips();
    const result = this.bulletSystem.tryFireVolley(barrelTips, {
      isBarrelBlocked: (index) => this.statusEffects.isBarrelBlocked(index),
      isDisrupted,
      cooldownMultiplier: this.powerUpSystem.getFiringCooldownMultiplier(),
      bulletsPerMouth: this.powerUpSystem.getBulletsPerMouth(),
      spreadAngleDeg: this.powerUpSystem.getSpreadAngleDeg(),
    });

    if (result.fired) {
      this.turret.triggerMuzzleFlash(result.firedIndices);
      this.audioSystem.playFire(isDisrupted);
    }
  }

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

    const speedMultiplier = this.powerUpSystem.getEnemySpeedMultiplier();
    const bomb = this.bombSystem.spawnBomb(
      bombType,
      enemy.x,
      enemy.y,
      targetX,
      targetY,
      speedMultiplier
    );
    if (bomb) {
      this.audioSystem.playBombRelease();
    }
  }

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
      this.events.emit('bombNeutralized', { x: bx, y: by, color: ringColor });
    }
  }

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
    const enemyTypeId = enemy.typeConfig?.id;
    bullet.deactivate();

    if (enemy.markDestroyed()) {
      this.spawnExplosion(hitX, hitY);
      this.events.emit('enemyDestroyed', { enemyTypeId, x: hitX, y: hitY });
    }
  }

  /**
   * Handles player bullet destruction of a special RGB power-up aircraft.
   * Grants NO destruction points; immediately activates the associated power once.
   */
  handleBulletPowerUpOverlap(bullet, powerUpAircraft) {
    if (
      this.isGameOver ||
      !bullet.active ||
      !powerUpAircraft.active ||
      powerUpAircraft.isDestroyed
    ) {
      return;
    }

    if (
      !isPointInsideBounds(bullet.x, bullet.y, this.damageBounds) ||
      !isPointInsideBounds(powerUpAircraft.x, powerUpAircraft.y, this.damageBounds)
    ) {
      return;
    }

    const hitX = powerUpAircraft.x;
    const hitY = powerUpAircraft.y;
    const cfg = powerUpAircraft.typeConfig;
    bullet.deactivate();

    if (!powerUpAircraft.markDestroyed() || !cfg) {
      return;
    }

    // Special RGB multi-ring destruction burst
    this.spawnExplosion(hitX, hitY, {
      particleCount: 22,
      shockwaveStartRadius: 8,
      shockwaveEndRadius: 56,
      shockwaveDurationMs: 340,
      ringColor: cfg.symbolColorHex,
    });
    this.spawnExplosion(hitX, hitY, {
      particleCount: 10,
      shockwaveStartRadius: 12,
      shockwaveEndRadius: 72,
      shockwaveDurationMs: 420,
      ringColor: 0xffffff,
    });

    this.audioSystem.playPowerUpDestroy();
    this.activatePowerUp(cfg);
  }

  /**
   * Applies an instant or timed player power-up safely.
   * @param {import('../config/PowerUpConfig.js').POWER_UP_TYPES[number]} cfg
   */
  activatePowerUp(cfg) {
    if (this.isGameOver || !cfg) {
      return;
    }

    if (cfg.id === POWER_UP_IDS.REPAIR) {
      const restored = this.healthSystem.heal(cfg.healAmount);
      this.turret.triggerHealPulse();
      this.audioSystem.playPowerUpAcquire(cfg.id);
      const label =
        restored > 0
          ? `HEALTH RESTORED (+${restored} HP)`
          : 'HEALTH RESTORED (MAX HP)';
      this.powerUpHUD.showNotification(label, cfg.symbolColor);
      return;
    }

    this.powerUpSystem.activateTimedPower(cfg.id);
    this.audioSystem.playPowerUpAcquire(cfg.id);
    this.powerUpHUD.showNotification(`POWER ACQUIRED — ${cfg.powerName}`, cfg.symbolColor);
  }

  checkBombTurretCollisions() {
    if (this.isGameOver || !this.bombSystem || !this.turret) {
      return;
    }

    const shieldActive = this.powerUpSystem.isShieldActive();
    const shieldRadius = this.turret.getShieldRadius();

    const bombs = this.bombSystem.getGroup().getChildren();
    for (let i = 0; i < bombs.length; i += 1) {
      const bomb = bombs[i];
      if (!bomb.active || bomb.isNeutralized || bomb.isConsumed) {
        continue;
      }

      // Shield intercepts and neutralizes incoming bombs WITHOUT awarding points or applying effects.
      if (shieldActive) {
        const distToCenter = Math.hypot(bomb.x - this.centerPos.x, bomb.y - this.centerPos.y);
        if (distToCenter <= shieldRadius + bomb.radius) {
          const hitX = bomb.x;
          const hitY = bomb.y;
          if (bomb.neutralize()) {
            this.turret.triggerShieldImpact();
            this.audioSystem.playShieldImpact();
            this.spawnExplosion(hitX, hitY, {
              particleCount: 8,
              shockwaveStartRadius: 4,
              shockwaveEndRadius: 24,
              shockwaveDurationMs: 180,
              ringColor: 0x22d3ee,
            });
          }
          continue;
        }
      }

      if (bomb.bombType === BOMB_TYPES.BARREL_JAM) {
        const hitBarrelIndex = this.turret.getCollidingBarrelIndex(bomb.x, bomb.y, bomb.radius);
        if (hitBarrelIndex >= 0) {
          const hitX = bomb.x;
          const hitY = bomb.y;
          if (bomb.consume()) {
            this.statusEffects.blockBarrel(hitBarrelIndex, bomb.effectDurationMs);
            this.audioSystem.playBarrelJam();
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
        this.audioSystem.playRotationDisable();
        this.spawnExplosion(hitX, hitY, {
          particleCount: 12,
          shockwaveStartRadius: 6,
          shockwaveEndRadius: 34,
          shockwaveDurationMs: 240,
          ringColor: BOMB_CONFIGS[BOMB_TYPES.ROTATION_DISABLE].colors.body,
        });
      } else if (bomb.bombType === BOMB_TYPES.BULLET_DISRUPTION) {
        this.statusEffects.enableBulletDisruption(bomb.effectDurationMs);
        this.audioSystem.playBulletDisruption();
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
        this.audioSystem.playPlayerDamage();
      }
    }
  }

  handleGameOver() {
    if (this.isGameOver) {
      return;
    }

    this.isGameOver = true;
    this.enemySpawner.setSpawningEnabled(false);
    this.enemySpawner.setAttackEnabled(false);
    this.powerUpSpawner.setSpawningEnabled(false);
    this.bombSystem.setEnabled(false);

    this.turret.setDestroyed(true);
    this.spawnExplosion(this.centerPos.x, this.centerPos.y, GAME_CONFIG.explosions.turretDestroyed);
    this.audioSystem.playGameOver();

    this.bulletSystem.clearAll();
    this.bombSystem.clearAll();
    this.enemySpawner.clearAll();
    this.powerUpSpawner.clearAll();
    this.statusEffects.reset();
    this.powerUpSystem.reset();

    this.timeSlowOverlay.setAlpha(0);
    this.hud.hideStageNotification();
    this.hud.setDoubleScoreActive(false);
    this.hud.updateStatusEffects(this.statusEffects);
    this.powerUpHUD.hideNotification();
    this.powerUpHUD.update(this.powerUpSystem);

    this.gameOverUI.show({
      score: this.scoreSystem.getScore(),
      highScore: this.scoreSystem.getHighScore(),
      isNewHighScore: this.scoreSystem.hasNewHighScore(),
      survivalTime: this.difficultySystem.getFormattedTime(),
      highestStage: this.difficultySystem.getHighestStage(),
    });
  }

  restartGame() {
    this.isGameOver = false;
    this.gameOverUI.hide();
    this.clearFloatingScores();

    this.statusEffects.reset();
    this.powerUpSystem.reset();
    this.difficultySystem.reset();
    this.scoreSystem.reset();
    this.healthSystem.reset();
    this.inputSystem.reset();

    this.bulletSystem.clearAll();
    this.bombSystem.clearAll();
    this.enemySpawner.clearAll();
    this.powerUpSpawner.clearAll();

    this.bombSystem.setEnabled(true);
    this.enemySpawner.setSpawningEnabled(true);
    this.enemySpawner.setAttackEnabled(true);
    this.powerUpSpawner.setSpawningEnabled(true);

    this.timeSlowOverlay.setAlpha(0);
    this.turret.reset();

    const startStage = this.difficultySystem.getCurrentStage();
    this.hud.updateHealth(this.healthSystem.getHealth(), this.healthSystem.getMaxHealth());
    this.hud.updateScore(this.scoreSystem.getScore(), this.scoreSystem.getHighScore());
    this.hud.updateTime(this.difficultySystem.getFormattedTime());
    this.hud.updateStage(startStage);
    this.hud.showStageNotification(startStage);
    this.hud.setDoubleScoreActive(false);
    this.hud.updateStatusEffects(this.statusEffects);
    this.powerUpHUD.hideNotification();
    this.powerUpHUD.update(this.powerUpSystem);

    this.audioSystem.playRestart();
  }

  spawnFloatingScore(x, y, label, color) {
    const txt = this.add.text(x, y, label, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color,
      stroke: '#020617',
      strokeThickness: 3,
    });
    txt.setOrigin(0.5, 0.5);
    txt.setDepth(45);
    this.floatingTexts.add(txt);

    this.tweens.add({
      targets: txt,
      y: y - SCORE_CONFIG.floatingTextRisePx,
      alpha: 0,
      duration: SCORE_CONFIG.floatingTextDurationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.floatingTexts.delete(txt);
        txt.destroy();
      },
    });
  }

  clearFloatingScores() {
    for (const txt of this.floatingTexts) {
      this.tweens.killTweensOf(txt);
      txt.destroy();
    }
    this.floatingTexts.clear();
  }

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

  update(_time, delta) {
    if (this.isGameOver) {
      return;
    }

    const safeDeltaMs = Math.min(delta, 50);
    const deltaSec = safeDeltaMs / 1000;

    // 1. Advance active survival timer, difficulty stage, status effects, and power-ups.
    const diffUpdate = this.difficultySystem.update(safeDeltaMs);
    if (diffUpdate.timeChanged) {
      this.hud.updateTime(this.difficultySystem.getFormattedTime());
    }
    this.statusEffects.update(safeDeltaMs);

    const expiredPowers = this.powerUpSystem.update(safeDeltaMs);
    if (expiredPowers.length > 0) {
      this.audioSystem.playPowerExpire();
    }

    const enemySpeedMultiplier = this.powerUpSystem.getEnemySpeedMultiplier();

    // Subtle icy tint fade during Time Slow.
    const targetFrostAlpha = this.powerUpSystem.isTimeSlowActive() ? 0.095 : 0;
    const currentAlpha = this.timeSlowOverlay.alpha;
    if (Math.abs(targetFrostAlpha - currentAlpha) > 0.002) {
      this.timeSlowOverlay.setAlpha(
        currentAlpha + (targetFrostAlpha - currentAlpha) * Math.min(1, deltaSec * 8)
      );
    } else if (targetFrostAlpha === 0 && currentAlpha !== 0) {
      this.timeSlowOverlay.setAlpha(0);
    }

    // 2. Rotate turret (ignored & unqueued while rotation-disabled).
    const rotationDeltaDeg = this.inputSystem.consumeRotationDeltaDeg(deltaSec);
    this.turret.rotateByDegrees(rotationDeltaDeg);
    this.turret.update(safeDeltaMs, this.statusEffects, this.powerUpSystem);

    // 3. Update bullets (player bullet speed unaffected by Time Slow) & damage boundary.
    this.bulletSystem.update(deltaSec);

    // 4. Spawn/update normal enemies (movement slowed during Time Slow; attack/spawn timers un-slowed).
    this.enemySpawner.update(safeDeltaMs, enemySpeedMultiplier);

    // 5. Spawn/update independent RGB power-up aircraft (unaffected by Time Slow).
    this.powerUpSpawner.update(safeDeltaMs);

    // 6. Update enemy bombs (movement slowed during Time Slow).
    this.bombSystem.update(safeDeltaMs, enemySpeedMultiplier);

    // 7. Deterministic collision priority:
    //    (a) Bullet vs Bomb interception
    //    (b) Bullet vs Normal Enemy Aircraft
    //    (c) Bullet vs Special RGB Power-Up Aircraft
    //    (d) Bomb vs Shield / Bomb vs Turret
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

    this.physics.overlap(
      this.bulletSystem.getGroup(),
      this.powerUpSpawner.getGroup(),
      this.handleBulletPowerUpOverlap,
      null,
      this
    );

    this.checkBombTurretCollisions();

    // 8. Refresh dynamic HUD indicators.
    this.hud.setDoubleScoreActive(this.powerUpSystem.isDoubleScoreActive());
    this.hud.updateStatusEffects(this.statusEffects);
    this.powerUpHUD.update(this.powerUpSystem);
  }

  cleanup() {
    this.events.off('enemyDestroyed', this.onEnemyDestroyedEvent, this);
    this.events.off('bombNeutralized', this.onBombNeutralizedEvent, this);
    this.clearFloatingScores();

    if (this.inputSystem) {
      this.inputSystem.destroy();
      this.inputSystem = null;
    }

    if (this.audioSystem) {
      this.audioSystem.destroy();
      this.audioSystem = null;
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

    if (this.powerUpSpawner) {
      this.powerUpSpawner.destroy();
      this.powerUpSpawner = null;
    }

    if (this.turret) {
      this.turret.destroy();
      this.turret = null;
    }

    if (this.hud) {
      this.hud.destroy();
      this.hud = null;
    }

    if (this.powerUpHUD) {
      this.powerUpHUD.destroy();
      this.powerUpHUD = null;
    }

    if (this.gameOverUI) {
      this.gameOverUI.destroy();
      this.gameOverUI = null;
    }

    if (this.explosionEmitter) {
      this.explosionEmitter.destroy();
      this.explosionEmitter = null;
    }

    if (this.timeSlowOverlay) {
      this.timeSlowOverlay.destroy();
      this.timeSlowOverlay = null;
    }
  }
}
