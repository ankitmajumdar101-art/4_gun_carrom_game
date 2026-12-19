import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { degToRad, projectPoint } from '../utils/MathUtils.js';

/**
 * Central 4-barrel mechanical firing machine.
 * Permanently fixed at the exact center of the battlefield and rotates
 * all four weapon barrels together as a single rigid unit.
 */
export class Turret {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x Fixed center X position.
   * @param {number} y Fixed center Y position.
   */
  constructor(scene, x, y) {
    this.scene = scene;
    this.fixedX = x;
    this.fixedY = y;
    this.cfg = GAME_CONFIG.turret;

    // Continuous unbounded angle in degrees (starts diagonally at 45 degrees).
    this.angleDeg = this.cfg.initialAngleDeg;
    this.barrelOffsetsRad = [];

    for (let i = 0; i < this.cfg.barrelCount; i += 1) {
      this.barrelOffsetsRad.push(degToRad(i * this.cfg.barrelSpacingDeg));
    }

    // Root container pinned to the battlefield center.
    this.container = scene.add.container(this.fixedX, this.fixedY);
    this.container.setDepth(20);

    // Subtle non-rotating base shadow & mounting ring beneath the turret.
    this.basePlate = scene.add.graphics();
    this.drawBasePlate(this.basePlate);
    this.basePlate.setPosition(this.fixedX, this.fixedY);
    this.basePlate.setDepth(18);

    // Rotating mechanical graphics (body + 4 barrels).
    this.turretGraphics = scene.add.graphics();
    this.drawTurretBodyAndBarrels(this.turretGraphics);
    this.container.add(this.turretGraphics);

    // Dedicated muzzle flash graphics drawn at each barrel tip.
    this.muzzleFlashGraphics = scene.add.graphics();
    this.drawMuzzleFlashes(this.muzzleFlashGraphics);
    this.muzzleFlashGraphics.setAlpha(0);
    this.container.add(this.muzzleFlashGraphics);

    this.muzzleFlashTimerMs = 0;

    // Pre-allocated tip descriptor objects to avoid per-shot allocations.
    this.tipDescriptors = Array.from({ length: this.cfg.barrelCount }, () => ({
      x: 0,
      y: 0,
      angleRad: 0,
    }));

    this.syncTransform();
  }

  /**
   * Draws the fixed circular pedestal beneath the rotating turret.
   * @param {Phaser.GameObjects.Graphics} g
   */
  drawBasePlate(g) {
    const { bodyRadius, colors } = this.cfg;

    // Soft outer shadow
    g.fillStyle(colors.baseShadow, 0.55);
    g.fillCircle(0, 0, bodyRadius + 14);

    // Outer mounting ring
    g.lineStyle(2, colors.outerRing, 0.55);
    g.strokeCircle(0, 0, bodyRadius + 11);

    // Subtle degree ticks every 45 degrees on the stationary mount
    g.lineStyle(1.5, colors.outerRingHighlight, 0.35);
    for (let deg = 0; deg < 360; deg += 45) {
      const rad = degToRad(deg);
      const inner = bodyRadius + 8;
      const outer = bodyRadius + (deg % 90 === 0 ? 18 : 14);
      g.beginPath();
      g.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
      g.lineTo(Math.cos(rad) * outer, Math.sin(rad) * outer);
      g.strokePath();
    }
  }

  /**
   * Draws the rotating circular mechanical housing and four symmetrical barrels.
   * @param {Phaser.GameObjects.Graphics} g
   */
  drawTurretBodyAndBarrels(g) {
    const { bodyRadius, innerHubRadius, barrelLength, barrelWidth, colors } = this.cfg;
    const halfBarrel = barrelWidth / 2;

    // Draw the four weapon barrels extending radially from the central housing.
    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const angle = this.barrelOffsetsRad[i];
      g.save();
      g.translateCanvas(0, 0);
      g.rotateCanvas(angle);

      // Barrel housing collar where barrel meets turret body
      g.fillStyle(colors.barrelDark, 1);
      g.fillRoundedRect(bodyRadius - 12, -halfBarrel - 3, 18, barrelWidth + 6, 3);
      g.lineStyle(1.5, colors.outerRingHighlight, 0.65);
      g.strokeRoundedRect(bodyRadius - 12, -halfBarrel - 3, 18, barrelWidth + 6, 3);

      // Main metallic barrel shaft
      g.fillStyle(colors.barrelMain, 1);
      g.fillRect(bodyRadius + 2, -halfBarrel, barrelLength - bodyRadius - 6, barrelWidth);

      // Top metallic highlight strip for 3D cylindrical readability
      g.fillStyle(colors.outerRingHighlight, 0.45);
      g.fillRect(bodyRadius + 2, -halfBarrel + 2, barrelLength - bodyRadius - 6, 3);

      // Bottom shadow strip
      g.fillStyle(colors.barrelTip, 0.55);
      g.fillRect(bodyRadius + 2, halfBarrel - 3, barrelLength - bodyRadius - 6, 3);

      // Accent ring near muzzle
      g.fillStyle(colors.barrelRing, 0.9);
      g.fillRect(barrelLength - 13, -halfBarrel - 1, 4, barrelWidth + 2);

      // Dark muzzle brake tip
      g.fillStyle(colors.barrelTip, 1);
      g.fillRect(barrelLength - 6, -halfBarrel - 1.5, 6, barrelWidth + 3);
      g.lineStyle(1, colors.outerRingHighlight, 0.7);
      g.strokeRect(barrelLength - 6, -halfBarrel - 1.5, 6, barrelWidth + 3);

      g.restore();
    }

    // Outer metallic armored body ring
    g.fillStyle(colors.outerRing, 1);
    g.fillCircle(0, 0, bodyRadius);
    g.lineStyle(2.5, colors.outerRingHighlight, 0.85);
    g.strokeCircle(0, 0, bodyRadius);

    // Main dark-steel chassis plate
    g.fillStyle(colors.bodyFill, 1);
    g.fillCircle(0, 0, bodyRadius - 5);

    // Structural cross ribs aligning with the four barrels
    g.lineStyle(3, colors.innerHub, 0.9);
    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const a = this.barrelOffsetsRad[i];
      g.beginPath();
      g.moveTo(Math.cos(a) * innerHubRadius, Math.sin(a) * innerHubRadius);
      g.lineTo(Math.cos(a) * (bodyRadius - 6), Math.sin(a) * (bodyRadius - 6));
      g.strokePath();
    }

    // Perimeter rivets between barrels
    const rivetRingRadius = bodyRadius - 10;
    g.fillStyle(colors.rivet, 0.85);
    for (let deg = 45; deg < 360; deg += 90) {
      const rad = degToRad(deg);
      g.fillCircle(Math.cos(rad) * rivetRingRadius, Math.sin(rad) * rivetRingRadius, 2.2);
    }

    // Center hub cap
    g.fillStyle(colors.innerHub, 1);
    g.fillCircle(0, 0, innerHubRadius);
    g.lineStyle(2, colors.outerRingHighlight, 0.75);
    g.strokeCircle(0, 0, innerHubRadius);

    // Central illuminated pivot indicator
    g.fillStyle(colors.coreAccent, 0.9);
    g.fillCircle(0, 0, 5);
    g.fillStyle(0xe0f2fe, 1);
    g.fillCircle(-1, -1, 2);
  }

  /**
   * Draws subtle muzzle flashes at all four barrel tips.
   * @param {Phaser.GameObjects.Graphics} g
   */
  drawMuzzleFlashes(g) {
    const { barrelLength, colors } = this.cfg;

    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const angle = this.barrelOffsetsRad[i];
      g.save();
      g.translateCanvas(0, 0);
      g.rotateCanvas(angle);

      const x0 = barrelLength + 1;

      // Outer orange flare triangle/diamond
      g.fillStyle(colors.muzzleFlashOuter, 0.9);
      g.beginPath();
      g.moveTo(x0, -8);
      g.lineTo(x0 + 19, 0);
      g.lineTo(x0, 8);
      g.closePath();
      g.fillPath();

      // Side sparks
      g.fillCircle(x0 + 2, 0, 6);

      // Inner bright yellow-white core
      g.fillStyle(colors.muzzleFlashInner, 1);
      g.beginPath();
      g.moveTo(x0, -4);
      g.lineTo(x0 + 12, 0);
      g.lineTo(x0, 4);
      g.closePath();
      g.fillPath();

      g.restore();
    }
  }

  /**
   * Rotates the turret around its fixed center pivot by deltaDeg degrees.
   * Positive values rotate clockwise; negative values rotate anticlockwise.
   * @param {number} deltaDeg
   */
  rotateByDegrees(deltaDeg) {
    if (deltaDeg === 0) {
      return;
    }
    this.angleDeg += deltaDeg;
    this.syncTransform();
  }

  /**
   * Keeps the turret strictly pinned at the center and applies current rotation.
   */
  syncTransform() {
    this.container.setPosition(this.fixedX, this.fixedY);
    this.container.setRotation(degToRad(this.angleDeg));
  }

  /**
   * Updates transient visual effects such as muzzle flash fadeout.
   * @param {number} deltaMs Frame delta in milliseconds.
   */
  update(deltaMs) {
    if (this.muzzleFlashTimerMs > 0) {
      this.muzzleFlashTimerMs = Math.max(0, this.muzzleFlashTimerMs - deltaMs);
      const progress = this.muzzleFlashTimerMs / this.cfg.muzzleFlashDurationMs;
      this.muzzleFlashGraphics.setAlpha(progress);
    }
  }

  /**
   * Triggers the muzzle flash effect at all four barrels.
   */
  triggerMuzzleFlash() {
    this.muzzleFlashTimerMs = this.cfg.muzzleFlashDurationMs;
    this.muzzleFlashGraphics.setAlpha(1);
  }

  /**
   * Computes exact world-space barrel muzzle tip positions and outward firing angles.
   * Dynamically reflects the turret's current rotation angle.
   * @returns {Array<{ x: number, y: number, angleRad: number }>}
   */
  getBarrelTips() {
    const baseAngleRad = degToRad(this.angleDeg);
    const tipDistance = this.cfg.barrelLength + this.cfg.muzzleTipOffset;

    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const worldAngleRad = baseAngleRad + this.barrelOffsetsRad[i];
      const point = projectPoint(this.fixedX, this.fixedY, worldAngleRad, tipDistance);
      const descriptor = this.tipDescriptors[i];
      descriptor.x = point.x;
      descriptor.y = point.y;
      descriptor.angleRad = worldAngleRad;
    }

    return this.tipDescriptors;
  }

  /**
   * Returns current rotation angle in degrees (unbounded).
   * @returns {number}
   */
  getAngleDegrees() {
    return this.angleDeg;
  }

  /**
   * Cleans up owned display objects.
   */
  destroy() {
    this.basePlate.destroy();
    this.container.destroy(true);
  }
}
