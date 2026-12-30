import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { degToRad, distancePointToSegment, projectPoint } from '../utils/MathUtils.js';

/**
 * Central 4-barrel mechanical firing machine.
 * Permanently fixed at the exact center of the battlefield and rotates
 * all four weapon barrels together as a single rigid unit.
 *
 * Phase 2 additions:
 * - Dynamic rotated world-space barrel segment collision checks (accurate per barrel).
 * - Per-barrel muzzle flashes (only for barrels that actually fired).
 * - Per-barrel blocked warning glow, red cross, and upright countdown text.
 * - Rotation-disabled electric blue lock ring overlay.
 * - Bullet-disruption purple distortion wave overlay.
 * - Brief red damage flash on destructive bomb impacts.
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

    this.angleDeg = this.cfg.initialAngleDeg;
    this.isDestroyed = false;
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

    // Independent muzzle flash graphics for each of the 4 barrels.
    this.muzzleFlashGraphics = [];
    this.muzzleFlashTimersMs = new Array(this.cfg.barrelCount).fill(0);
    for (let i = 0; i < this.cfg.barrelCount; i += 1) {
      const flash = scene.add.graphics();
      this.drawSingleMuzzleFlash(flash, this.barrelOffsetsRad[i]);
      flash.setAlpha(0);
      this.container.add(flash);
      this.muzzleFlashGraphics.push(flash);
    }

    // World-space dynamic status overlays (drawn upright around the turret).
    this.statusOverlayGraphics = scene.add.graphics();
    this.statusOverlayGraphics.setDepth(25);

    this.damageFlashGraphics = scene.add.graphics();
    this.damageFlashGraphics.setPosition(this.fixedX, this.fixedY);
    this.damageFlashGraphics.setDepth(26);
    this.damageFlashGraphics.fillStyle(this.cfg.colors.damageFlash, 0.55);
    this.damageFlashGraphics.fillCircle(0, 0, this.cfg.bodyRadius + 10);
    this.damageFlashGraphics.setAlpha(0);
    this.damageFlashTimerMs = 0;

    // Upright per-barrel countdown texts near each blocked firing mouth.
    this.barrelCountdownTexts = [];
    for (let i = 0; i < this.cfg.barrelCount; i += 1) {
      const txt = scene.add.text(0, 0, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fecaca',
        backgroundColor: '#7f1d1d',
        padding: { x: 3, y: 1 },
      });
      txt.setOrigin(0.5, 0.5);
      txt.setDepth(27);
      txt.setVisible(false);
      this.barrelCountdownTexts.push(txt);
    }

    // Pre-allocated tip descriptors to avoid per-shot allocations.
    this.tipDescriptors = Array.from({ length: this.cfg.barrelCount }, (_, index) => ({
      index,
      x: 0,
      y: 0,
      angleRad: 0,
    }));

    this.effectAnimTimeSec = 0;
    this.shieldRadius = this.cfg.barrelLength + 18;
    this.shieldImpactTimerMs = 0;
    this.healPulseTimerMs = 0;
    this.syncTransform();
  }

  drawBasePlate(g) {
    const { bodyRadius, colors } = this.cfg;

    g.fillStyle(colors.baseShadow, 0.55);
    g.fillCircle(0, 0, bodyRadius + 14);

    g.lineStyle(2, colors.outerRing, 0.55);
    g.strokeCircle(0, 0, bodyRadius + 11);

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

  drawTurretBodyAndBarrels(g) {
    const { bodyRadius, innerHubRadius, barrelLength, barrelWidth, colors } = this.cfg;
    const halfBarrel = barrelWidth / 2;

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

      // Highlight and shadow strips
      g.fillStyle(colors.outerRingHighlight, 0.45);
      g.fillRect(bodyRadius + 2, -halfBarrel + 2, barrelLength - bodyRadius - 6, 3);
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

  drawSingleMuzzleFlash(g, angleRad) {
    const { barrelLength, colors } = this.cfg;

    g.save();
    g.translateCanvas(0, 0);
    g.rotateCanvas(angleRad);

    const x0 = barrelLength + 1;
    g.fillStyle(colors.muzzleFlashOuter, 0.9);
    g.beginPath();
    g.moveTo(x0, -8);
    g.lineTo(x0 + 19, 0);
    g.lineTo(x0, 8);
    g.closePath();
    g.fillPath();

    g.fillCircle(x0 + 2, 0, 6);

    g.fillStyle(colors.muzzleFlashInner, 1);
    g.beginPath();
    g.moveTo(x0, -4);
    g.lineTo(x0 + 12, 0);
    g.lineTo(x0, 4);
    g.closePath();
    g.fillPath();

    g.restore();
  }

  /**
   * Rotates the turret around its fixed center pivot by deltaDeg degrees.
   * @param {number} deltaDeg
   */
  rotateByDegrees(deltaDeg) {
    if (this.isDestroyed || deltaDeg === 0) {
      return;
    }
    this.angleDeg += deltaDeg;
    this.syncTransform();
  }

  syncTransform() {
    this.container.setPosition(this.fixedX, this.fixedY);
    this.container.setRotation(degToRad(this.angleDeg));
  }

  /**
   * Updates muzzle flashes, damage flash, and live status-effect + power-up visual overlays.
   * @param {number} deltaMs
   * @param {import('../systems/StatusEffectSystem.js').StatusEffectSystem} statusEffects
   * @param {import('../systems/PowerUpSystem.js').PowerUpSystem} [powerUps]
   */
  update(deltaMs, statusEffects, powerUps) {
    this.effectAnimTimeSec += deltaMs / 1000;

    for (let i = 0; i < this.muzzleFlashTimersMs.length; i += 1) {
      if (this.muzzleFlashTimersMs[i] > 0) {
        this.muzzleFlashTimersMs[i] = Math.max(0, this.muzzleFlashTimersMs[i] - deltaMs);
        const progress = this.muzzleFlashTimersMs[i] / this.cfg.muzzleFlashDurationMs;
        this.muzzleFlashGraphics[i].setAlpha(progress);
      }
    }

    if (this.damageFlashTimerMs > 0) {
      this.damageFlashTimerMs = Math.max(0, this.damageFlashTimerMs - deltaMs);
      const progress = this.damageFlashTimerMs / this.cfg.damageFlashDurationMs;
      this.damageFlashGraphics.setAlpha(progress);
    }

    if (this.shieldImpactTimerMs > 0) {
      this.shieldImpactTimerMs = Math.max(0, this.shieldImpactTimerMs - deltaMs);
    }

    if (this.healPulseTimerMs > 0) {
      this.healPulseTimerMs = Math.max(0, this.healPulseTimerMs - deltaMs);
    }

    this.renderStatusOverlays(statusEffects, powerUps);
  }

  /**
   * Renders dynamic per-barrel jam markers, rotation-lock electric ring,
   * bullet-disruption distortion aura, and Phase 4 power-up visual cues.
   * @param {import('../systems/StatusEffectSystem.js').StatusEffectSystem} statusEffects
   * @param {import('../systems/PowerUpSystem.js').PowerUpSystem} [powerUps]
   */
  renderStatusOverlays(statusEffects, powerUps) {
    const g = this.statusOverlayGraphics;
    g.clear();

    if (this.isDestroyed) {
      for (let i = 0; i < this.barrelCountdownTexts.length; i += 1) {
        this.barrelCountdownTexts[i].setVisible(false);
      }
      return;
    }

    const { bodyRadius, barrelLength, colors } = this.cfg;
    const baseAngleRad = degToRad(this.angleDeg);
    const pulse = 0.5 + 0.5 * Math.sin(this.effectAnimTimeSec * 12);

    // 0. Power-up visuals around the turret
    if (powerUps) {
      // Rapid Fire subtle orange hub glow
      if (powerUps.isRapidFireActive()) {
        g.lineStyle(3, 0xf97316, 0.45 + pulse * 0.3);
        g.strokeCircle(this.fixedX, this.fixedY, bodyRadius + 6);
      }

      // Triple Shot subtle purple muzzle rings
      if (powerUps.isTripleShotActive()) {
        g.lineStyle(2, 0xc084fc, 0.6 + pulse * 0.25);
        for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
          if (statusEffects && statusEffects.isBarrelBlocked(i)) continue;
          const worldAngle = baseAngleRad + this.barrelOffsetsRad[i];
          const muzzlePos = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength);
          g.strokeCircle(muzzlePos.x, muzzlePos.y, 9);
        }
      }

      // Health Recovery expanding green pulse
      if (this.healPulseTimerMs > 0) {
        const t = 1 - this.healPulseTimerMs / 480;
        const r = bodyRadius + 8 + t * 52;
        g.lineStyle(4, 0x22c55e, (1 - t) * 0.9);
        g.strokeCircle(this.fixedX, this.fixedY, r);
        g.fillStyle(0x22c55e, (1 - t) * 0.16);
        g.fillCircle(this.fixedX, this.fixedY, r);
      }

      // Protective cyan energy shield dome
      if (powerUps.isShieldActive()) {
        const impactBoost = this.shieldImpactTimerMs > 0 ? this.shieldImpactTimerMs / 180 : 0;
        const sR = this.shieldRadius + impactBoost * 4;
        g.fillStyle(0x22d3ee, 0.08 + impactBoost * 0.16);
        g.fillCircle(this.fixedX, this.fixedY, sR);
        g.lineStyle(3 + impactBoost * 2, impactBoost > 0.2 ? 0xe0f2fe : 0x22d3ee, 0.72 + pulse * 0.18);
        g.strokeCircle(this.fixedX, this.fixedY, sR);

        // Rotating futuristic shield arcs
        const arcSpin = this.effectAnimTimeSec * 1.4;
        g.lineStyle(2, 0xa5f3fc, 0.75);
        for (let i = 0; i < 3; i += 1) {
          const a0 = arcSpin + (i * Math.PI * 2) / 3;
          g.beginPath();
          g.arc(this.fixedX, this.fixedY, sR + 5, a0, a0 + 0.7);
          g.strokePath();
        }
      }
    }

    if (!statusEffects) {
      for (let i = 0; i < this.barrelCountdownTexts.length; i += 1) {
        this.barrelCountdownTexts[i].setVisible(false);
      }
      return;
    }

    // 1. Per-barrel blocked warning glow, red cross, and upright countdown badge.
    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const remainingMs = statusEffects.getBarrelRemainingMs(i);
      const txt = this.barrelCountdownTexts[i];

      if (remainingMs > 0) {
        const worldAngle = baseAngleRad + this.barrelOffsetsRad[i];
        const muzzlePos = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength - 2);
        const labelPos = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength + 24);

        g.fillStyle(colors.blockedGlow, 0.25 + pulse * 0.2);
        g.fillCircle(muzzlePos.x, muzzlePos.y, 13);

        g.lineStyle(3, colors.blockedCross, 0.95);
        g.beginPath();
        g.moveTo(muzzlePos.x - 8, muzzlePos.y - 8);
        g.lineTo(muzzlePos.x + 8, muzzlePos.y + 8);
        g.moveTo(muzzlePos.x + 8, muzzlePos.y - 8);
        g.lineTo(muzzlePos.x - 8, muzzlePos.y + 8);
        g.strokePath();

        txt.setText(`${(remainingMs / 1000).toFixed(1)}s`);
        txt.setPosition(labelPos.x, labelPos.y);
        txt.setVisible(true);
      } else {
        txt.setVisible(false);
      }
    }

    // 2. Rotation-disabled electric blue lock ring around the turret.
    if (statusEffects.isRotationDisabled()) {
      const ringRadius = bodyRadius + 16;
      g.lineStyle(3, colors.rotationLock, 0.55 + pulse * 0.35);
      g.strokeCircle(this.fixedX, this.fixedY, ringRadius);

      // Four crackling lock clamps spaced around the ring.
      const rotSpin = this.effectAnimTimeSec * 0.9;
      g.lineStyle(2.5, 0xe0f2fe, 0.9);
      for (let i = 0; i < 4; i += 1) {
        const startA = rotSpin + (i * Math.PI) / 2;
        g.beginPath();
        g.arc(this.fixedX, this.fixedY, ringRadius + 4, startA, startA + 0.55);
        g.strokePath();
      }
    }

    // 3. Bullet-disruption purple wavy distortion aura.
    if (statusEffects.isBulletDisruptionActive()) {
      const baseR = bodyRadius + 24;
      const segments = 32;
      g.lineStyle(2.2, colors.disruptionRing, 0.65 + pulse * 0.25);
      g.beginPath();
      for (let s = 0; s <= segments; s += 1) {
        const theta = (s / segments) * Math.PI * 2;
        const wobble = Math.sin(theta * 8 + this.effectAnimTimeSec * 14) * 4;
        const px = this.fixedX + Math.cos(theta) * (baseR + wobble);
        const py = this.fixedY + Math.sin(theta) * (baseR + wobble);
        if (s === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.strokePath();
    }
  }

  /**
   * Triggers muzzle flashes only for the specified fired barrel indices.
   * @param {number[]} [barrelIndices]
   */
  triggerMuzzleFlash(barrelIndices) {
    const indices = barrelIndices ?? [0, 1, 2, 3];
    for (let i = 0; i < indices.length; i += 1) {
      const idx = indices[i];
      if (this.muzzleFlashGraphics[idx]) {
        this.muzzleFlashTimersMs[idx] = this.cfg.muzzleFlashDurationMs;
        this.muzzleFlashGraphics[idx].setAlpha(1);
      }
    }
  }

  /**
   * Triggers a brief red damage flash when struck by a destructive bomb.
   */
  triggerDamageFlash() {
    this.damageFlashTimerMs = this.cfg.damageFlashDurationMs;
    this.damageFlashGraphics.setAlpha(0.75);
  }

  /**
   * Triggers a green healing pulse around the turret.
   */
  triggerHealPulse() {
    this.healPulseTimerMs = 480;
  }

  /**
   * Triggers a brief cyan impact shimmer on the active shield dome.
   */
  triggerShieldImpact() {
    this.shieldImpactTimerMs = 180;
  }

  getShieldRadius() {
    return this.shieldRadius;
  }

  /**
   * Checks whether a bomb at (x, y) with radius collides with any rotated barrel segment.
   * Returns the index of the closest hit barrel (0..3), or -1 if no barrel is hit.
   * @param {number} x
   * @param {number} y
   * @param {number} bombRadius
   * @returns {number}
   */
  getCollidingBarrelIndex(x, y, bombRadius) {
    const { bodyRadius, barrelLength, barrelWidth, barrelHitboxPadding } = this.cfg;
    const baseAngleRad = degToRad(this.angleDeg);
    const hitThreshold = barrelWidth / 2 + barrelHitboxPadding + bombRadius;

    let closestIndex = -1;
    let closestDist = Infinity;

    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const worldAngle = baseAngleRad + this.barrelOffsetsRad[i];
      const start = projectPoint(this.fixedX, this.fixedY, worldAngle, bodyRadius + 1);
      const end = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength + 1);
      const dist = distancePointToSegment(x, y, start.x, start.y, end.x, end.y);

      if (dist <= hitThreshold && dist < closestDist) {
        closestDist = dist;
        closestIndex = i;
      }
    }

    return closestIndex;
  }

  /**
   * Checks whether a bomb at (x, y) with radius collides with the central circular body.
   * @param {number} x
   * @param {number} y
   * @param {number} bombRadius
   * @returns {boolean}
   */
  isCollidingBody(x, y, bombRadius) {
    const dist = Math.hypot(x - this.fixedX, y - this.fixedY);
    return dist <= this.cfg.bodyRadius + bombRadius;
  }

  /**
   * Computes exact world-space barrel muzzle tip positions and outward firing angles.
   * @returns {Array<{ index: number, x: number, y: number, angleRad: number }>}
   */
  getBarrelTips() {
    const baseAngleRad = degToRad(this.angleDeg);
    const tipDistance = this.cfg.barrelLength + this.cfg.muzzleTipOffset;

    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const worldAngleRad = baseAngleRad + this.barrelOffsetsRad[i];
      const point = projectPoint(this.fixedX, this.fixedY, worldAngleRad, tipDistance);
      const descriptor = this.tipDescriptors[i];
      descriptor.index = i;
      descriptor.x = point.x;
      descriptor.y = point.y;
      descriptor.angleRad = worldAngleRad;
    }

    return this.tipDescriptors;
  }

  /**
   * Toggles destroyed state when player health reaches zero.
   * @param {boolean} destroyed
   */
  setDestroyed(destroyed) {
    this.isDestroyed = destroyed;
    this.container.setVisible(!destroyed);
    this.damageFlashGraphics.setAlpha(0);
    if (destroyed) {
      this.statusOverlayGraphics.clear();
      for (let i = 0; i < this.barrelCountdownTexts.length; i += 1) {
        this.barrelCountdownTexts[i].setVisible(false);
      }
    }
  }

  /**
   * Resets turret angle, visibility, and transient flashes for a fresh game.
   */
  reset() {
    this.angleDeg = this.cfg.initialAngleDeg;
    this.isDestroyed = false;
    this.container.setVisible(true);
    this.damageFlashTimerMs = 0;
    this.shieldImpactTimerMs = 0;
    this.healPulseTimerMs = 0;
    this.damageFlashGraphics.setAlpha(0);
    this.muzzleFlashTimersMs.fill(0);
    for (let i = 0; i < this.muzzleFlashGraphics.length; i += 1) {
      this.muzzleFlashGraphics[i].setAlpha(0);
    }
    this.statusOverlayGraphics.clear();
    for (let i = 0; i < this.barrelCountdownTexts.length; i += 1) {
      this.barrelCountdownTexts[i].setVisible(false);
    }
    this.syncTransform();
  }

  getAngleDegrees() {
    return this.angleDeg;
  }

  getBodyRadius() {
    return this.cfg.bodyRadius;
  }

  destroy() {
    this.basePlate.destroy();
    this.statusOverlayGraphics.destroy();
    this.damageFlashGraphics.destroy();
    for (let i = 0; i < this.barrelCountdownTexts.length; i += 1) {
      this.barrelCountdownTexts[i].destroy();
    }
    this.container.destroy(true);
  }
}
