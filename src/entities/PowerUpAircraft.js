import Phaser from 'phaser';
import { POWER_UP_SPAWN_CONFIG } from '../config/PowerUpConfig.js';

/**
 * Pooled non-attacking special RGB power-up aircraft.
 * Uses a paired pre-generated white silhouette glow sprite smoothly tinted
 * across the rainbow HSV spectrum every frame, while the main aircraft sprite
 * preserves each power's consistent identification symbol & colour.
 */
export class PowerUpAircraft extends Phaser.Physics.Arcade.Image {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {string} textureKey
   */
  constructor(scene, x, y, textureKey) {
    super(scene, x, y, textureKey);

    this.typeConfig = null;
    this.pathType = 'straight';
    this.speed = 50;
    this.elapsedSec = 0;
    this.hasEnteredViewport = false;
    this.isDestroyed = false;

    this.baseDirX = 1;
    this.baseDirY = 0;
    this.perpDirX = 0;
    this.perpDirY = 1;
    this.curveAmplitude = 0;
    this.curveFrequency = 0;
    this.curvePhase = 0;

    this.hue = Math.random();

    // Paired RGB outline glow sprite synced to this aircraft (reused from pool).
    this.outlineSprite = scene.add.image(x, y, textureKey);
    this.outlineSprite.setDepth(13);
    this.outlineSprite.setBlendMode(Phaser.BlendModes.ADD);
    this.outlineSprite.setVisible(false);
    this.outlineSprite.setActive(false);

    // Subtle upright symbol badge hovering at the aircraft center so the icon
    // stays instantly legible at any rotation angle.
    this.symbolText = scene.add.text(x, y, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#020617',
      strokeThickness: 3,
    });
    this.symbolText.setOrigin(0.5, 0.5);
    this.symbolText.setDepth(15);
    this.symbolText.setVisible(false);
  }

  /**
   * Launches the power-up aircraft along its smooth non-aggressive path.
   */
  spawn(config) {
    this.typeConfig = config.typeConfig;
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

    this.setTexture(this.typeConfig.textureKey);
    this.enableBody(true, config.x, config.y, true, true);
    this.setDepth(14);

    this.outlineSprite.setTexture(this.typeConfig.outlineTextureKey);
    this.outlineSprite.setPosition(config.x, config.y);
    this.outlineSprite.setActive(true);
    this.outlineSprite.setVisible(true);
    this.outlineSprite.setAlpha(0.88);

    this.symbolText.setText(this.typeConfig.iconText);
    this.symbolText.setColor(this.typeConfig.symbolColor);
    this.symbolText.setPosition(config.x, config.y);
    this.symbolText.setVisible(true);

    const hitboxRadius = this.typeConfig.hitboxRadius ?? 21;
    if (this.body) {
      this.body.setAllowGravity(false);
      this.body.setCircle(
        hitboxRadius,
        (this.width - hitboxRadius * 2) / 2,
        (this.height - hitboxRadius * 2) / 2
      );
    }

    this.applyVelocity(0);
    this.syncVisuals(0);
  }

  /**
   * Updates smooth movement (unaffected by Time Slow) and RGB rainbow outline cycling.
   * @param {number} deltaSec
   */
  updateFlight(deltaSec) {
    if (!this.active || this.isDestroyed) {
      return;
    }

    this.elapsedSec += deltaSec;
    this.applyVelocity(this.elapsedSec);
    this.syncVisuals(deltaSec);
  }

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

    const angle = Math.atan2(vy, vx);
    this.setRotation(angle);
    this.outlineSprite.setRotation(angle);
  }

  syncVisuals(deltaSec) {
    this.outlineSprite.setPosition(this.x, this.y);
    this.symbolText.setPosition(this.x, this.y);

    // Smooth rainbow RGB outline transition (red -> orange -> yellow -> green -> cyan -> blue -> purple).
    this.hue = (this.hue + POWER_UP_SPAWN_CONFIG.rgbCycleSpeed * deltaSec) % 1;
    const rgb = Phaser.Display.Color.HSVToRGB(this.hue, 0.92, 1);
    const tint = Phaser.Display.Color.GetColor(rgb.r, rgb.g, rgb.b);
    this.outlineSprite.setTint(tint);

    // Gentle neon pulse (never rapid flashing).
    const pulse = 1 + 0.045 * Math.sin(this.elapsedSec * 4.5);
    this.outlineSprite.setScale(pulse);
  }

  /**
   * Marks destroyed exactly once to prevent duplicate power activations.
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
