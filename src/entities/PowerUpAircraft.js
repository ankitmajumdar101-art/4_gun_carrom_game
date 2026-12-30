import Phaser from 'phaser';
import { POWER_UP_SPAWN_CONFIG } from '../config/PowerUpConfig.js';
import {
  computeAvoidanceSteering,
  enforceRestrictedZoneBoundary,
} from '../utils/RestrictedZoneAvoidance.js';

/**
 * Pooled non-attacking futuristic RGB power-up aircraft.
 * Phase 5:
 * - Smooth predictive avoidance of the central aircraft restricted zone.
 * - Hard non-penetration guard using full collision shape + safety margin.
 * - Smooth HSV rainbow neon outline & subtle rainbow exhaust trail.
 */
export class PowerUpAircraft extends Phaser.Physics.Arcade.Image {
  constructor(scene, x, y, textureKey) {
    super(scene, x, y, textureKey);

    this.typeConfig = null;
    this.pathType = 'straight';
    this.speed = 50;
    this.hitboxRadius = 21;
    this.elapsedSec = 0;
    this.exhaustTimerMs = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    this.baseDirX = 1;
    this.baseDirY = 0;
    this.perpDirX = 0;
    this.perpDirY = 1;
    this.dirX = 1;
    this.dirY = 0;
    this.avoidSide = 0;

    this.curveAmplitude = 0;
    this.curveFrequency = 0;
    this.curvePhase = 0;

    this.hue = Math.random();
    this.currentTint = 0xffffff;

    this.outlineSprite = scene.add.image(x, y, textureKey);
    this.outlineSprite.setDepth(13);
    this.outlineSprite.setBlendMode(Phaser.BlendModes.ADD);
    this.outlineSprite.setVisible(false);
    this.outlineSprite.setActive(false);

    this.symbolText = scene.add.text(x, y, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#020617',
      strokeThickness: 3,
    });
    this.symbolText.setOrigin(0.5, 0.5);
    this.symbolText.setDepth(15);
    this.symbolText.setVisible(false);
  }

  spawn(config) {
    this.typeConfig = config.typeConfig;
    this.pathType = config.pathType;
    this.speed = config.speed;
    this.hitboxRadius = this.typeConfig.hitboxRadius ?? 21;

    this.baseDirX = config.dirX;
    this.baseDirY = config.dirY;
    this.perpDirX = -config.dirY;
    this.perpDirY = config.dirX;
    this.dirX = config.dirX;
    this.dirY = config.dirY;
    this.avoidSide = 0;

    this.curveAmplitude = config.curveAmplitude ?? 0;
    this.curveFrequency = config.curveFrequency ?? 0;
    this.curvePhase = config.curvePhase ?? 0;
    this.elapsedSec = 0;
    this.exhaustTimerMs = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    this.setTexture(this.typeConfig.textureKey);
    this.setScale(1, 1);
    this.enableBody(true, config.x, config.y, true, true);
    this.setDepth(14);

    this.outlineSprite.setTexture(this.typeConfig.outlineTextureKey);
    this.outlineSprite.setPosition(config.x, config.y);
    this.outlineSprite.setActive(true);
    this.outlineSprite.setVisible(true);
    this.outlineSprite.setAlpha(0.9);

    this.symbolText.setText(this.typeConfig.iconText);
    this.symbolText.setColor(this.typeConfig.symbolColor);
    this.symbolText.setPosition(config.x, config.y);
    this.symbolText.setVisible(true);

    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        this.hitboxRadius,
        (this.width - this.hitboxRadius * 2) / 2,
        (this.height - this.hitboxRadius * 2) / 2
      );
      this.body.setVelocity(this.dirX * this.speed, this.dirY * this.speed);
    }

    const angle = Math.atan2(this.dirY, this.dirX);
    this.setRotation(angle);
    this.outlineSprite.setRotation(angle);
    this.syncVisuals(0);
  }

  /**
   * Updates smooth movement (unaffected by Time Slow), restricted-zone avoidance,
   * rainbow RGB outline animation, and subtle rainbow engine trails.
   */
  updateFlight(deltaSec, deltaMs, turretPos, restrictedRadius = 180, effects = null) {
    if (!this.active || this.isDestroyed) {
      return;
    }

    this.elapsedSec += deltaSec;

    let desX = this.baseDirX;
    let desY = this.baseDirY;
    if (this.pathType === 'curved' && this.curveAmplitude > 0) {
      const lateralRatio =
        (this.curveAmplitude *
          this.curveFrequency *
          Math.cos(this.curveFrequency * this.elapsedSec + this.curvePhase)) /
        Math.max(30, this.speed);
      desX += this.perpDirX * lateralRatio;
      desY += this.perpDirY * lateralRatio;
    }

    const steer = computeAvoidanceSteering({
      x: this.x,
      y: this.y,
      dirX: this.dirX,
      dirY: this.dirY,
      baseDirX: this.baseDirX,
      baseDirY: this.baseDirY,
      desiredDirX: desX,
      desiredDirY: desY,
      avoidSide: this.avoidSide,
      hitboxRadius: this.hitboxRadius,
      speed: this.speed,
      deltaSec,
      centerX: turretPos.x,
      centerY: turretPos.y,
      restrictedRadius,
    });

    this.dirX = steer.dirX;
    this.dirY = steer.dirY;
    this.avoidSide = steer.avoidSide;

    const guard = enforceRestrictedZoneBoundary(
      this.x,
      this.y,
      this.hitboxRadius,
      turretPos.x,
      turretPos.y,
      restrictedRadius
    );
    if (guard.clamped) {
      this.setPosition(guard.x, guard.y);
      const vn = this.dirX * guard.normalX + this.dirY * guard.normalY;
      if (vn < 0) {
        const tx = this.dirX - guard.normalX * vn;
        const ty = this.dirY - guard.normalY * vn;
        const tLen = Math.hypot(tx, ty) || 1;
        this.dirX = tx / tLen;
        this.dirY = ty / tLen;
      }
    }

    if (this.body) {
      this.body.setVelocity(this.dirX * this.speed, this.dirY * this.speed);
    }

    const angle = Math.atan2(this.dirY, this.dirX);
    this.setRotation(angle);
    this.outlineSprite.setRotation(angle);

    this.syncVisuals(deltaSec);

    if (effects) {
      this.exhaustTimerMs -= deltaMs;
      if (this.exhaustTimerMs <= 0) {
        const tx = this.x - this.dirX * 24;
        const ty = this.y - this.dirY * 24;
        effects.emitExhaust(tx, ty, this.currentTint, 1);
        this.exhaustTimerMs = 115;
      }
    }
  }

  syncVisuals(deltaSec) {
    this.outlineSprite.setPosition(this.x, this.y);
    this.symbolText.setPosition(this.x, this.y);

    this.hue = (this.hue + POWER_UP_SPAWN_CONFIG.rgbCycleSpeed * deltaSec) % 1;
    const rgb = Phaser.Display.Color.HSVToRGB(this.hue, 0.92, 1);
    this.currentTint = Phaser.Display.Color.GetColor(rgb.r, rgb.g, rgb.b);
    this.outlineSprite.setTint(this.currentTint);

    const pulse = 1 + 0.04 * Math.sin(this.elapsedSec * 4.5);
    this.outlineSprite.setScale(pulse);
  }

  markDestroyed() {
    if (this.isDestroyed || !this.active) {
      return false;
    }
    this.isDestroyed = true;
    this.deactivate();
    return true;
  }

  deactivate() {
    if (this.outlineSprite) {
      this.outlineSprite.setVisible(false);
      this.outlineSprite.setActive(false);
    }
    if (this.symbolText) {
      this.symbolText.setVisible(false);
    }
    if (!this.active && !this.visible) {
      return;
    }
    this.disableBody(true, true);
    if (this.body) {
      this.body.stop();
    }
  }

  destroy(fromScene) {
    if (this.outlineSprite) {
      this.outlineSprite.destroy(fromScene);
      this.outlineSprite = null;
    }
    if (this.symbolText) {
      this.symbolText.destroy(fromScene);
      this.symbolText = null;
    }
    super.destroy(fromScene);
  }
}
