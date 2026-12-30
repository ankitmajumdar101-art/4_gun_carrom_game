import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { VISUAL_CONFIG } from '../config/VisualConfig.js';
import { degToRad, distancePointToSegment, projectPoint } from '../utils/MathUtils.js';

/**
 * Realistic futuristic 4-barrel mechanical space-defence turret.
 * Permanently pinned at exact center (640, 360).
 *
 * Phase 5 upgrades:
 * - Detailed armored base pedestal with cooling vents & bolts.
 * - Brushed metallic rotating weapon platform with glowing energy core.
 * - Four independent recoil-animated mechanical barrel containers
 *   (visual kickback only — pivot and collision geometry never drift).
 * - Dynamic weapon damage visual states tied to current HP ratio:
 *     75-100: clean | 50-74: minor scratches | 25-49: scorch/smoke | 1-24: critical warning lights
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
    this.visCfg = VISUAL_CONFIG.turret;

    this.angleDeg = this.cfg.initialAngleDeg;
    this.isDestroyed = false;
    this.barrelOffsetsRad = [];

    for (let i = 0; i < this.cfg.barrelCount; i += 1) {
      this.barrelOffsetsRad.push(degToRad(i * this.cfg.barrelSpacingDeg));
    }

    // Stationary armored pedestal base
    this.basePlate = scene.add.graphics();
    this.drawBasePlate(this.basePlate);
    this.basePlate.setPosition(this.fixedX, this.fixedY);
    this.basePlate.setDepth(18);

    // Root rotating container pinned to center
    this.container = scene.add.container(this.fixedX, this.fixedY);
    this.container.setDepth(20);

    // Individual mechanical barrel assemblies (animated recoil along local +X axis)
    this.barrelContainers = [];
    this.barrelRecoilOffsets = new Array(this.cfg.barrelCount).fill(0);
    this.muzzleFlashGraphics = [];
    this.muzzleFlashTimersMs = new Array(this.cfg.barrelCount).fill(0);

    for (let i = 0; i < this.cfg.barrelCount; i += 1) {
      const barrelWrap = scene.add.container(0, 0);
      barrelWrap.setRotation(this.barrelOffsetsRad[i]);

      const bg = scene.add.graphics();
      this.drawSingleBarrel(bg);
      barrelWrap.add(bg);

      const flash = scene.add.graphics();
      this.drawSingleMuzzleFlash(flash);
      flash.setAlpha(0);
      barrelWrap.add(flash);

      this.container.add(barrelWrap);
      this.barrelContainers.push(barrelWrap);
      this.muzzleFlashGraphics.push(flash);
    }

    // Rotating armored central weapon platform (renders above barrel roots)
    this.platformGraphics = scene.add.graphics();
    this.drawPlatform(this.platformGraphics);
    this.container.add(this.platformGraphics);

    // Dynamic hull damage scratches/scorch overlay (visibility driven by HP)
    this.damageScratchesGraphics = scene.add.graphics();
    this.drawDamageScratches(this.damageScratchesGraphics);
    this.damageScratchesGraphics.setAlpha(0);
    this.container.add(this.damageScratchesGraphics);

    this.damageHeavyGraphics = scene.add.graphics();
    this.drawHeavyDamage(this.damageHeavyGraphics);
    this.damageHeavyGraphics.setAlpha(0);
    this.container.add(this.damageHeavyGraphics);

    // Central animated glowing reactor core
    this.coreGlowGraphics = scene.add.graphics();
    this.container.add(this.coreGlowGraphics);

    // World-space status, power-up, and critical warning overlays
    this.statusOverlayGraphics = scene.add.graphics();
    this.statusOverlayGraphics.setDepth(25);

    this.damageFlashGraphics = scene.add.graphics();
    this.damageFlashGraphics.setPosition(this.fixedX, this.fixedY);
    this.damageFlashGraphics.setDepth(26);
    this.damageFlashGraphics.fillStyle(this.cfg.colors.damageFlash, 0.55);
    this.damageFlashGraphics.fillCircle(0, 0, this.cfg.bodyRadius + 12);
    this.damageFlashGraphics.setAlpha(0);
    this.damageFlashTimerMs = 0;

    // Upright per-barrel countdown texts near each blocked firing mouth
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

    // Pre-allocated tip descriptors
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
    this.damageSmokeTimerMs = 0;

    this.syncTransform();
  }

  drawBasePlate(g) {
    const r = this.cfg.bodyRadius;

    // Deep drop shadow
    g.fillStyle(0x020408, 0.7);
    g.fillCircle(0, 0, r + 22);

    // Octagonal armored foundation deck
    g.fillStyle(0x162032, 1);
    g.lineStyle(2, 0x334155, 0.9);
    g.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * (r + 19);
      const py = Math.sin(a) * (r + 19);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Recessed turret ring groove
    g.fillStyle(0x090f1a, 1);
    g.fillCircle(0, 0, r + 13);
    g.lineStyle(2, 0x475569, 0.85);
    g.strokeCircle(0, 0, r + 13);

    // Mounting bolts & cardinal degree ticks
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const bx = Math.cos(a) * (r + 16);
      const by = Math.sin(a) * (r + 16);
      g.fillStyle(0x64748b, 0.9);
      g.fillCircle(bx, by, 2);
      g.fillStyle(0xcbd5e1, 0.7);
      g.fillCircle(bx - 0.6, by - 0.6, 0.8);
    }

    // Subtle holographic cyan accent ticks
    g.lineStyle(1.4, 0x38bdf8, 0.45);
    for (let deg = 0; deg < 360; deg += 45) {
      const rad = degToRad(deg);
      const inner = r + 10;
      const outer = r + (deg % 90 === 0 ? 22 : 16);
      g.beginPath();
      g.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
      g.lineTo(Math.cos(rad) * outer, Math.sin(rad) * outer);
      g.strokePath();
    }
  }

  /**
   * Draws a single realistic mechanical weapon barrel extending along local +X.
   */
  drawSingleBarrel(g) {
    const { bodyRadius, barrelLength, barrelWidth } = this.cfg;
    const h = barrelWidth / 2;

    // Armored recoil housing collar
    g.fillStyle(0x1e293b, 1);
    g.fillRoundedRect(bodyRadius - 14, -h - 4, 22, barrelWidth + 8, 3);
    g.lineStyle(1.2, 0x64748b, 0.9);
    g.strokeRoundedRect(bodyRadius - 14, -h - 4, 22, barrelWidth + 8, 3);

    // Main dark-steel barrel body
    const shaftStart = bodyRadius + 4;
    const shaftLen = barrelLength - bodyRadius - 10;
    g.fillStyle(0x334155, 1);
    g.fillRect(shaftStart, -h, shaftLen, barrelWidth);

    // Brushed metallic bevels (top light -> bottom shadow)
    g.fillStyle(0x94a3b8, 0.62);
    g.fillRect(shaftStart, -h + 1, shaftLen, 3.2);
    g.fillStyle(0xe2e8f0, 0.35);
    g.fillRect(shaftStart, -h + 1.5, shaftLen, 1.2);
    g.fillStyle(0x0f172a, 0.72);
    g.fillRect(shaftStart, h - 3.2, shaftLen, 3.2);

    // Cooling vent ribs
    g.fillStyle(0x0f172a, 0.9);
    for (let vx = shaftStart + 4; vx < shaftStart + shaftLen - 6; vx += 6) {
      g.fillRect(vx, -h + 4.5, 2.5, barrelWidth - 9);
    }

    // Glowing plasma rail strip along center
    g.fillStyle(0x38bdf8, 0.75);
    g.fillRect(shaftStart + 2, -1.1, shaftLen - 2, 2.2);

    // Amber mechanical muzzle clamp ring
    g.fillStyle(0xf59e0b, 0.95);
    g.fillRect(barrelLength - 13, -h - 1.5, 4, barrelWidth + 3);
    g.fillStyle(0xfef08a, 0.6);
    g.fillRect(barrelLength - 12.5, -h - 0.5, 1.5, barrelWidth - 2);

    // Heavy slotted muzzle brake tip
    g.fillStyle(0x1e293b, 1);
    g.fillRect(barrelLength - 8, -h - 2, 8, barrelWidth + 4);
    g.lineStyle(1.2, 0x94a3b8, 0.85);
    g.strokeRect(barrelLength - 8, -h - 2, 8, barrelWidth + 4);
    g.fillStyle(0x020617, 0.95);
    g.fillRect(barrelLength - 5, -h + 2, 3, barrelWidth - 4);
  }

  drawSingleMuzzleFlash(g) {
    const x0 = this.cfg.barrelLength + 1;

    g.fillStyle(0x38bdf8, 0.55);
    g.fillCircle(x0 + 4, 0, 10);

    g.fillStyle(0xf97316, 0.92);
    g.beginPath();
    g.moveTo(x0, -9);
    g.lineTo(x0 + 22, 0);
    g.lineTo(x0, 9);
    g.closePath();
    g.fillPath();

    g.fillStyle(0xfef08a, 1);
    g.beginPath();
    g.moveTo(x0, -4.5);
    g.lineTo(x0 + 14, 0);
    g.lineTo(x0, 4.5);
    g.closePath();
    g.fillPath();
  }

  /**
   * Draws the detailed metallic rotating central turret platform.
   */
  drawPlatform(g) {
    const { bodyRadius, innerHubRadius } = this.cfg;

    // Outer armored bevel ring
    g.fillStyle(0x1e293b, 1);
    g.fillCircle(0, 0, bodyRadius + 1);
    g.lineStyle(2.5, 0x64748b, 0.95);
    g.strokeCircle(0, 0, bodyRadius + 1);

    // Subtle top-left metallic sheen arc
    g.lineStyle(2, 0xe2e8f0, 0.5);
    g.beginPath();
    g.arc(0, 0, bodyRadius - 1, -2.6, -0.5);
    g.strokePath();

    // Main gunmetal chassis
    g.fillStyle(0x334155, 1);
    g.fillCircle(0, 0, bodyRadius - 4);

    // Inner segmented armor plates
    g.lineStyle(1.6, 0x0f172a, 0.9);
    for (let i = 0; i < 4; i += 1) {
      const a = this.barrelOffsetsRad[i] + Math.PI / 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * innerHubRadius, Math.sin(a) * innerHubRadius);
      g.lineTo(Math.cos(a) * (bodyRadius - 4), Math.sin(a) * (bodyRadius - 4));
      g.strokePath();
    }

    // Diagonal structural braces aligning to barrels
    g.lineStyle(4, 0x1e293b, 0.95);
    for (let i = 0; i < 4; i += 1) {
      const a = this.barrelOffsetsRad[i];
      g.beginPath();
      g.moveTo(Math.cos(a) * innerHubRadius, Math.sin(a) * innerHubRadius);
      g.lineTo(Math.cos(a) * (bodyRadius - 5), Math.sin(a) * (bodyRadius - 5));
      g.strokePath();
    }

    // Bright steel rivets & tiny status indicator LEDs
    for (let deg = 45; deg < 360; deg += 90) {
      const rad = degToRad(deg);
      const rx = Math.cos(rad) * (bodyRadius - 10);
      const ry = Math.sin(rad) * (bodyRadius - 10);
      g.fillStyle(0xcbd5e1, 0.9);
      g.fillCircle(rx, ry, 2.2);

      const lx = Math.cos(rad) * (bodyRadius - 18);
      const ly = Math.sin(rad) * (bodyRadius - 18);
      g.fillStyle(0x38bdf8, 0.9);
      g.fillCircle(lx, ly, 1.6);
    }

    // Inner reactor housing bezel
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(0, 0, innerHubRadius + 1);
    g.lineStyle(2.2, 0x94a3b8, 0.9);
    g.strokeCircle(0, 0, innerHubRadius + 1);

    // Reactor core socket
    g.fillStyle(0x082f49, 1);
    g.fillCircle(0, 0, innerHubRadius - 3);
  }

  drawDamageScratches(g) {
    g.lineStyle(1.4, 0x94a3b8, 0.75);
    g.beginPath();
    g.moveTo(-18, -12);
    g.lineTo(-9, -6);
    g.moveTo(14, -18);
    g.lineTo(20, -10);
    g.moveTo(-12, 18);
    g.lineTo(-3, 14);
    g.moveTo(11, 13);
    g.lineTo(19, 6);
    g.strokePath();
  }

  drawHeavyDamage(g) {
    // Scorch patches
    g.fillStyle(0x020617, 0.65);
    g.fillCircle(-16, -10, 8);
    g.fillCircle(14, 13, 9);
    g.fillCircle(10, -17, 6);

    g.lineStyle(1.8, 0xef4444, 0.65);
    g.beginPath();
    g.moveTo(-20, -14);
    g.lineTo(-11, -5);
    g.moveTo(8, 18);
    g.lineTo(21, 9);
    g.strokePath();
  }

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
   * Repositions the turret cleanly at the updated viewport center on resize
   * while preserving its current rotation angle and active states.
   * @param {number} x
   * @param {number} y
   */
  setCenterPosition(x, y) {
    this.fixedX = x;
    this.fixedY = y;
    this.basePlate.setPosition(x, y);
    this.damageFlashGraphics.setPosition(x, y);
    this.syncTransform();
  }

  /**
   * Updates recoil kickback, flashes, core glow, damage visuals, status & power-up overlays.
   * @param {number} deltaMs
   * @param {import('../systems/StatusEffectSystem.js').StatusEffectSystem} statusEffects
   * @param {import('../systems/PowerUpSystem.js').PowerUpSystem} [powerUps]
   * @param {number} [healthRatio=1]
   * @param {import('../utils/EffectsManager.js').EffectsManager} [effects]
   */
  update(deltaMs, statusEffects, powerUps, healthRatio = 1, effects = null) {
    const dt = deltaMs / 1000;
    this.effectAnimTimeSec += dt;

    // 1. Recover per-barrel recoil smoothly back to 0 without moving turret pivot.
    for (let i = 0; i < this.barrelContainers.length; i += 1) {
      if (this.barrelRecoilOffsets[i] > 0.01) {
        this.barrelRecoilOffsets[i] *= Math.exp(-this.visCfg.recoilRecoveryRate * dt);
        if (this.barrelRecoilOffsets[i] < 0.05) {
          this.barrelRecoilOffsets[i] = 0;
        }
        const off = -this.barrelRecoilOffsets[i];
        const a = this.barrelOffsetsRad[i];
        this.barrelContainers[i].setPosition(Math.cos(a) * off, Math.sin(a) * off);
      }

      if (this.muzzleFlashTimersMs[i] > 0) {
        this.muzzleFlashTimersMs[i] = Math.max(0, this.muzzleFlashTimersMs[i] - deltaMs);
        const progress = this.muzzleFlashTimersMs[i] / this.cfg.muzzleFlashDurationMs;
        this.muzzleFlashGraphics[i].setAlpha(progress);
      }
    }

    // 2. Animated reactor core glow (turns red-pulsing at critical health).
    const corePulse = 0.72 + 0.28 * Math.sin(this.effectAnimTimeSec * 4.5);
    const isCritical = healthRatio < 0.25 && healthRatio > 0;
    const coreColor = isCritical ? 0xef4444 : 0x38bdf8;
    const coreInner = isCritical ? 0xfecaca : 0xe0f2fe;

    this.coreGlowGraphics.clear();
    this.coreGlowGraphics.fillStyle(coreColor, 0.28 * corePulse);
    this.coreGlowGraphics.fillCircle(0, 0, this.cfg.innerHubRadius - 2);
    this.coreGlowGraphics.fillStyle(coreColor, 0.85);
    this.coreGlowGraphics.fillCircle(0, 0, 7);
    this.coreGlowGraphics.fillStyle(coreInner, 1);
    this.coreGlowGraphics.fillCircle(-1.2, -1.2, 3.2);

    // 3. Dynamic health damage visuals (updated live on damage AND repair!).
    this.damageScratchesGraphics.setAlpha(healthRatio < 0.75 ? 1 : 0);
    this.damageHeavyGraphics.setAlpha(healthRatio < 0.5 ? 1 : 0);

    if (!this.isDestroyed && effects && healthRatio < 0.75) {
      this.damageSmokeTimerMs -= deltaMs;
      if (this.damageSmokeTimerMs <= 0) {
        if (healthRatio < 0.25) {
          effects.emitTurretDamage(this.fixedX, this.fixedY, true);
          this.damageSmokeTimerMs = 260;
        } else if (healthRatio < 0.5) {
          effects.emitTurretDamage(this.fixedX, this.fixedY, false);
          this.damageSmokeTimerMs = 520;
        } else {
          effects.emitTurretDamage(this.fixedX, this.fixedY, true);
          this.damageSmokeTimerMs = 1100;
        }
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

    this.renderStatusOverlays(statusEffects, powerUps, isCritical);
  }

  renderStatusOverlays(statusEffects, powerUps, isCritical) {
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

    // Critical HP warning strobe rim
    if (isCritical) {
      g.lineStyle(2.5, 0xef4444, 0.35 + pulse * 0.55);
      g.strokeCircle(this.fixedX, this.fixedY, bodyRadius + 9);
    }

    // Power-up overlays
    if (powerUps) {
      if (powerUps.isRapidFireActive()) {
        g.lineStyle(3, 0xf97316, 0.45 + pulse * 0.35);
        g.strokeCircle(this.fixedX, this.fixedY, bodyRadius + 6);
      }

      if (powerUps.isTripleShotActive()) {
        g.lineStyle(2.2, 0xc084fc, 0.65 + pulse * 0.25);
        for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
          if (statusEffects && statusEffects.isBarrelBlocked(i)) continue;
          const worldAngle = baseAngleRad + this.barrelOffsetsRad[i];
          const muzzlePos = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength);
          g.strokeCircle(muzzlePos.x, muzzlePos.y, 9.5);
        }
      }

      if (this.healPulseTimerMs > 0) {
        const t = 1 - this.healPulseTimerMs / 480;
        const r = bodyRadius + 8 + t * 56;
        g.lineStyle(4, 0x22c55e, (1 - t) * 0.9);
        g.strokeCircle(this.fixedX, this.fixedY, r);
        g.fillStyle(0x22c55e, (1 - t) * 0.16);
        g.fillCircle(this.fixedX, this.fixedY, r);
      }

      if (powerUps.isShieldActive()) {
        const impactBoost = this.shieldImpactTimerMs > 0 ? this.shieldImpactTimerMs / 180 : 0;
        const sR = this.shieldRadius + impactBoost * 4;
        g.fillStyle(0x22d3ee, 0.08 + impactBoost * 0.18);
        g.fillCircle(this.fixedX, this.fixedY, sR);
        g.lineStyle(
          3 + impactBoost * 2,
          impactBoost > 0.2 ? 0xe0f2fe : 0x22d3ee,
          0.76 + pulse * 0.16
        );
        g.strokeCircle(this.fixedX, this.fixedY, sR);

        const arcSpin = this.effectAnimTimeSec * 1.4;
        g.lineStyle(2.2, 0xa5f3fc, 0.78);
        for (let i = 0; i < 3; i += 1) {
          const a0 = arcSpin + (i * Math.PI * 2) / 3;
          g.beginPath();
          g.arc(this.fixedX, this.fixedY, sR + 5, a0, a0 + 0.75);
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

    // Per-barrel blocked warning light, red cross, & upright countdown badge
    for (let i = 0; i < this.barrelOffsetsRad.length; i += 1) {
      const remainingMs = statusEffects.getBarrelRemainingMs(i);
      const txt = this.barrelCountdownTexts[i];

      if (remainingMs > 0) {
        const worldAngle = baseAngleRad + this.barrelOffsetsRad[i];
        const muzzlePos = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength - 2);
        const labelPos = projectPoint(this.fixedX, this.fixedY, worldAngle, barrelLength + 24);

        g.fillStyle(colors.blockedGlow, 0.28 + pulse * 0.22);
        g.fillCircle(muzzlePos.x, muzzlePos.y, 13.5);

        g.lineStyle(3, colors.blockedCross, 0.96);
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

    // Rotation-disabled electric blue lock ring
    if (statusEffects.isRotationDisabled()) {
      const ringRadius = bodyRadius + 16;
      g.lineStyle(3, colors.rotationLock, 0.55 + pulse * 0.35);
      g.strokeCircle(this.fixedX, this.fixedY, ringRadius);

      const rotSpin = this.effectAnimTimeSec * 0.9;
      g.lineStyle(2.5, 0xe0f2fe, 0.92);
      for (let i = 0; i < 4; i += 1) {
        const startA = rotSpin + (i * Math.PI) / 2;
        g.beginPath();
        g.arc(this.fixedX, this.fixedY, ringRadius + 4, startA, startA + 0.55);
        g.strokePath();
      }
    }

    // Bullet-disruption purple wavy distortion aura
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
   * Triggers muzzle flashes AND subtle visual barrel recoil ONLY for fired barrels.
   * @param {number[]} [barrelIndices]
   */
  triggerMuzzleFlash(barrelIndices) {
    const indices = barrelIndices ?? [0, 1, 2, 3];
    for (let i = 0; i < indices.length; i += 1) {
      const idx = indices[i];
      if (this.muzzleFlashGraphics[idx]) {
        this.muzzleFlashTimersMs[idx] = this.cfg.muzzleFlashDurationMs;
        this.muzzleFlashGraphics[idx].setAlpha(1);
        this.barrelRecoilOffsets[idx] = this.visCfg.recoilDistancePx;
        const a = this.barrelOffsetsRad[idx];
        this.barrelContainers[idx].setPosition(
          -Math.cos(a) * this.visCfg.recoilDistancePx,
          -Math.sin(a) * this.visCfg.recoilDistancePx
        );
      }
    }
  }

  triggerDamageFlash() {
    this.damageFlashTimerMs = this.cfg.damageFlashDurationMs;
    this.damageFlashGraphics.setAlpha(0.75);
  }

  triggerHealPulse() {
    this.healPulseTimerMs = 480;
  }

  triggerShieldImpact() {
    this.shieldImpactTimerMs = 180;
  }

  getShieldRadius() {
    return this.shieldRadius;
  }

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

  isCollidingBody(x, y, bombRadius) {
    const dist = Math.hypot(x - this.fixedX, y - this.fixedY);
    return dist <= this.cfg.bodyRadius + bombRadius;
  }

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

  reset() {
    this.angleDeg = this.cfg.initialAngleDeg;
    this.isDestroyed = false;
    this.container.setVisible(true);
    this.damageFlashTimerMs = 0;
    this.shieldImpactTimerMs = 0;
    this.healPulseTimerMs = 0;
    this.damageSmokeTimerMs = 0;
    this.damageFlashGraphics.setAlpha(0);
    this.damageScratchesGraphics.setAlpha(0);
    this.damageHeavyGraphics.setAlpha(0);
    this.muzzleFlashTimersMs.fill(0);
    this.barrelRecoilOffsets.fill(0);
    for (let i = 0; i < this.muzzleFlashGraphics.length; i += 1) {
      this.muzzleFlashGraphics[i].setAlpha(0);
      this.barrelContainers[i].setPosition(0, 0);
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
