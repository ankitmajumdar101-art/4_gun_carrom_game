import Phaser from 'phaser';
import { BOMB_CONFIGS, BOMB_TYPES } from '../config/BombConfig.js';
import { POWER_UP_IDS } from '../config/PowerUpConfig.js';
import { SCORE_CONFIG } from '../config/ScoreConfig.js';
import { VISUAL_CONFIG } from '../config/VisualConfig.js';
import {
  GAME_CONFIG,
  getCenterPosition,
  getDamageBoundary,
  getRestrictedZoneRadius,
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
import { SpaceBackground } from '../systems/SpaceBackground.js';
import { StatusEffectSystem } from '../systems/StatusEffectSystem.js';
import { GameOverUI } from '../ui/GameOverUI.js';
import { HUD } from '../ui/HUD.js';
import { PowerUpHUD } from '../ui/PowerUpHUD.js';
import { EffectsManager } from '../utils/EffectsManager.js';
import { isPointInsideBounds, randomInt } from '../utils/MathUtils.js';

/**
 * Primary gameplay scene integrating Phases 1–5:
 * - Animated 7-layer deep-space parallax battlefield
 * - Holographic boundary, dual radar circles, and aircraft restricted zone (180 px)
 * - Realistic metallic enemy fighters, futuristic RGB support craft, recoil turret
 * - Full pooled bullets/bombs/enemies/power-ups, VFX debris/smoke/sparks, audio & HUD
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });

    this.damageBounds = getDamageBoundary();
    this.viewportBounds = getViewportBounds();
    this.centerPos = getCenterPosition();
    this.restrictedRadius = getRestrictedZoneRadius();

    this.isGameOver = false;

    this.spaceBackground = null;
    this.battlefieldGraphics = null;
    this.radarAnimGraphics = null;
    this.debugZoneGraphics = null;
    this.effects = null;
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
    this.timeSlowOverlay = null;
    this.radarSpinSec = 0;
    this.floatingTexts = new Set();
  }

  create() {
    this.isGameOver = false;
    this.cameras.main.setBackgroundColor('#02040a');

    // 1. Multi-layer animated deep-space parallax background (strictly decorative)
    this.spaceBackground = new SpaceBackground(this);

    // 2. Holographic tactical boundary, dual radar circles, & restricted-zone visual ring
    this.drawBattlefield();
    this.createTimeSlowOverlay();
    this.effects = new EffectsManager(this);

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

  /**
   * Draws holographic translucent battlefield boundary, subtle space grid,
   * the two existing radar circles (120px & 240px), and the restricted-zone ring (180px).
   */
  drawBattlefield() {
    const { battlefield } = GAME_CONFIG;
    const { colors, gridMinorSize, gridMajorSize, innerCircleRadius, outerCircleRadius } = battlefield;
    const b = this.damageBounds;
    const cx = this.centerPos.x;
    const cy = this.centerPos.y;
    const rZone = this.restrictedRadius;

    const g = this.add.graphics();
    g.setDepth(1);
    this.battlefieldGraphics = g;

    // Very subtle translucent tactical tint inside damage boundary so space shines through
    g.fillStyle(0x06101f, 0.24);
    g.fillRect(b.x, b.y, b.width, b.height);

    // Subtle holographic minor grid lines
    g.lineStyle(1, colors.minorGrid, 0.24);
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

    // Major grid lines
    g.lineStyle(1.2, colors.majorGrid, 0.34);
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

    // Crosshair sightlines aligned to central pivot
    g.lineStyle(1, colors.centerReticle, 0.16);
    g.beginPath();
    g.moveTo(b.x, cy);
    g.lineTo(b.x + b.width, cy);
    g.moveTo(cx, b.y);
    g.lineTo(cx, b.y + b.height);
    g.strokePath();

    // Subtle translucent tint denoting the restricted no-fly zone
    g.fillStyle(0x0ea5e9, 0.045);
    g.fillCircle(cx, cy, rZone);

    // Existing inner & outer holographic radar circles (120 px and 240 px)
    g.lineStyle(4, colors.centerReticle, 0.08);
    g.strokeCircle(cx, cy, innerCircleRadius);
    g.strokeCircle(cx, cy, outerCircleRadius);

    g.lineStyle(1.4, colors.centerReticle, 0.44);
    g.strokeCircle(cx, cy, innerCircleRadius);
    g.lineStyle(1.2, colors.centerReticle, 0.36);
    g.strokeCircle(cx, cy, outerCircleRadius);

    // Futuristic radar tick marks along inner & outer circles
    g.lineStyle(1.2, 0x7dd3fc, 0.4);
    for (let deg = 0; deg < 360; deg += 30) {
      const a = (deg * Math.PI) / 180;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (innerCircleRadius - 4), cy + Math.sin(a) * (innerCircleRadius - 4));
      g.lineTo(cx + Math.cos(a) * (innerCircleRadius + 4), cy + Math.sin(a) * (innerCircleRadius + 4));
      g.moveTo(cx + Math.cos(a) * (outerCircleRadius - 5), cy + Math.sin(a) * (outerCircleRadius - 5));
      g.lineTo(cx + Math.cos(a) * (outerCircleRadius + 5), cy + Math.sin(a) * (outerCircleRadius + 5));
      g.strokePath();
    }

    // Subtle dashed holographic boundary mark at restrictedRadius (180 px)
    const dashCount = 36;
    const step = (Math.PI * 2) / dashCount;
    g.lineStyle(1.3, 0x38bdf8, 0.48);
    for (let i = 0; i < dashCount; i += 1) {
      const a0 = i * step;
      const a1 = a0 + step * 0.46;
      g.beginPath();
      g.arc(cx, cy, rZone, a0, a1);
      g.strokePath();
    }

    // Outer holographic bullet damage boundary border
    g.lineStyle(7, colors.boundaryGlow, 0.14);
    g.strokeRect(b.x, b.y, b.width, b.height);
    g.lineStyle(2.2, colors.boundaryStroke, 0.9);
    g.strokeRect(b.x, b.y, b.width, b.height);

    // High-visibility amber corner brackets
    const bracketLen = 30;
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

    // Animated rotating holographic radar sweep arc (purely decorative)
    this.radarAnimGraphics = this.add.graphics();
    this.radarAnimGraphics.setDepth(2);

    // Development-only restricted zone collision debugger (disabled in production)
    if (VISUAL_CONFIG.restrictedZone.debugVisualization) {
      this.debugZoneGraphics = this.add.graphics();
      this.debugZoneGraphics.setDepth(80);
      this.debugZoneGraphics.lineStyle(2, 0xef4444, 0.85);
      this.debugZoneGraphics.strokeCircle(cx, cy, rZone);
    }
  }

  updateRadarSweep(deltaMs) {
    if (!this.radarAnimGraphics) return;
    this.radarSpinSec += deltaMs / 1000;

    const g = this.radarAnimGraphics;
    const cx = this.centerPos.x;
    const cy = this.centerPos.y;
    const r = this.restrictedRadius;

    g.clear();
    const spin = this.radarSpinSec * 0.45;
    g.lineStyle(2, 0x7dd3fc, 0.25);
    for (let i = 0; i < 2; i += 1) {
      const a0 = spin + i * Math.PI;
      g.beginPath();
      g.arc(cx, cy, r + 2, a0, a0 + 0.38);
      g.strokePath();
    }
  }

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

      // Subtle directional muzzle sparks only on active barrels that fired
      const sparkColor = isDisrupted ? 0xc084fc : 0xfef08a;
      for (const idx of result.firedIndices) {
        const tip = barrelTips[idx];
        if (tip) {
          this.effects.spawnMuzzleSparks(tip.x, tip.y, sparkColor);
        }
      }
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
    const ringColor = bomb.bombConfig?.colors?.body ?? 0x38bdf8;

    bullet.deactivate();
    if (bomb.neutralize()) {
      this.effects.spawnBombExplosion(bx, by, ringColor, false);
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
    const isHeavy = enemyTypeId === 'heavy_destroyer';
    const accentColor = enemy.typeConfig?.colors?.hull ?? 0xf97316;
    bullet.deactivate();

    if (enemy.markDestroyed()) {
      this.effects.spawnAircraftExplosion(hitX, hitY, isHeavy, accentColor);
      this.events.emit('enemyDestroyed', { enemyTypeId, x: hitX, y: hitY });
    }
  }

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

    this.effects.spawnPowerUpExplosion(hitX, hitY, cfg.symbolColorHex);
    this.audioSystem.playPowerUpDestroy();
    this.activatePowerUp(cfg);
  }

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

      if (shieldActive) {
        const distToCenter = Math.hypot(bomb.x - this.centerPos.x, bomb.y - this.centerPos.y);
        if (distToCenter <= shieldRadius + bomb.radius) {
          const hitX = bomb.x;
          const hitY = bomb.y;
          if (bomb.neutralize()) {
            this.turret.triggerShieldImpact();
            this.audioSystem.playShieldImpact();
            this.effects.spawnBombExplosion(hitX, hitY, 0x22d3ee, false);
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
            this.effects.spawnBombExplosion(hitX, hitY, BOMB_CONFIGS[BOMB_TYPES.BARREL_JAM].colors.body, false);
          }
          continue;
        }

        if (this.turret.isCollidingBody(bomb.x, bomb.y, bomb.radius)) {
          const hitX = bomb.x;
          const hitY = bomb.y;
          if (bomb.consume()) {
            this.effects.spawnBombExplosion(hitX, hitY, 0x94a3b8, false);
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
        this.effects.spawnBombExplosion(hitX, hitY, BOMB_CONFIGS[BOMB_TYPES.ROTATION_DISABLE].colors.body, false);
      } else if (bomb.bombType === BOMB_TYPES.BULLET_DISRUPTION) {
        this.statusEffects.enableBulletDisruption(bomb.effectDurationMs);
        this.audioSystem.playBulletDisruption();
        this.effects.spawnBombExplosion(hitX, hitY, BOMB_CONFIGS[BOMB_TYPES.BULLET_DISRUPTION].colors.body, false);
      } else if (bomb.bombType === BOMB_TYPES.HEALTH_DAMAGE) {
        this.turret.triggerDamageFlash();
        this.healthSystem.applyDamage(bomb.damage);
        this.effects.spawnBombExplosion(hitX, hitY, 0xef4444, true);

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
    this.effects.spawnTurretDestruction(this.centerPos.x, this.centerPos.y);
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
    this.effects.clearTransient();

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

  update(_time, delta) {
    const safeDeltaMs = Math.min(delta, 50);
    const deltaSec = safeDeltaMs / 1000;

    // Keep space parallax & radar sweep alive even on Game Over screen.
    if (this.spaceBackground) {
      this.spaceBackground.update(safeDeltaMs);
    }
    this.updateRadarSweep(safeDeltaMs);

    if (this.isGameOver) {
      return;
    }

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
    const healthRatio = this.healthSystem.getRatio();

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

    // Rotate turret & update recoil, core glow, damage visuals, status & power-up overlays
    const rotationDeltaDeg = this.inputSystem.consumeRotationDeltaDeg(deltaSec);
    this.turret.rotateByDegrees(rotationDeltaDeg);
    this.turret.update(
      safeDeltaMs,
      this.statusEffects,
      this.powerUpSystem,
      healthRatio,
      this.effects
    );

    this.bulletSystem.update(deltaSec);
    this.enemySpawner.update(safeDeltaMs, enemySpeedMultiplier, this.restrictedRadius, this.effects);
    this.powerUpSpawner.update(safeDeltaMs, this.centerPos, this.restrictedRadius, this.effects);
    this.bombSystem.update(safeDeltaMs, enemySpeedMultiplier);

    // Deterministic collision priority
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

    this.hud.animateHealth(safeDeltaMs);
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
    if (this.effects) {
      this.effects.destroy();
      this.effects = null;
    }
    if (this.spaceBackground) {
      this.spaceBackground.destroy();
      this.spaceBackground = null;
    }
    if (this.battlefieldGraphics) {
      this.battlefieldGraphics.destroy();
      this.battlefieldGraphics = null;
    }
    if (this.radarAnimGraphics) {
      this.radarAnimGraphics.destroy();
      this.radarAnimGraphics = null;
    }
    if (this.debugZoneGraphics) {
      this.debugZoneGraphics.destroy();
      this.debugZoneGraphics = null;
    }
    if (this.timeSlowOverlay) {
      this.timeSlowOverlay.destroy();
      this.timeSlowOverlay = null;
    }
  }
}
