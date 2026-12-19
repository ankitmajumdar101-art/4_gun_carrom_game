import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Compact, non-obstructing tactical HUD positioned cleanly inside the top corners
 * of the battlefield. Displays:
 * - Player health bar with dynamic color (green / yellow-orange / red) and HP text.
 * - Active-only indicators for blocked firing mouths (B1..B4), rotation lock,
 *   and bullet disruption with remaining durations.
 */
export class HUD {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} damageBounds
   */
  constructor(scene, damageBounds) {
    this.scene = scene;
    this.damageBounds = damageBounds;
    this.healthCfg = GAME_CONFIG.health;

    this.barWidth = 196;
    this.barHeight = 14;
    this.panelX = damageBounds.x + 14;
    this.panelY = damageBounds.y + 12;

    this.container = scene.add.container(0, 0);
    this.container.setDepth(50);

    // Health panel backdrop
    this.bgGraphics = scene.add.graphics();
    this.bgGraphics.fillStyle(0x070c14, 0.78);
    this.bgGraphics.fillRoundedRect(this.panelX - 8, this.panelY - 6, 304, 30, 6);
    this.bgGraphics.lineStyle(1, this.healthCfg.colors.border, 0.7);
    this.bgGraphics.strokeRoundedRect(this.panelX - 8, this.panelY - 6, 304, 30, 6);
    this.container.add(this.bgGraphics);

    this.hpLabel = scene.add.text(this.panelX, this.panelY + 2, 'HP', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#94a3b8',
    });
    this.container.add(this.hpLabel);

    this.barX = this.panelX + 24;
    this.barY = this.panelY + 2;
    this.barGraphics = scene.add.graphics();
    this.container.add(this.barGraphics);

    this.hpValueText = scene.add.text(this.barX + this.barWidth + 8, this.panelY + 1, '100/100', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#e2e8f0',
    });
    this.container.add(this.hpValueText);

    // Right-aligned dynamic status chips (shown ONLY when active).
    const rightAnchor = damageBounds.x + damageBounds.width - 14;
    const chipStyle = {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      padding: { x: 8, y: 4 },
    };

    this.rotationChip = scene.add.text(rightAnchor, this.panelY - 2, '', {
      ...chipStyle,
      color: '#e0f2fe',
      backgroundColor: '#0369a1',
    });
    this.rotationChip.setOrigin(1, 0);
    this.rotationChip.setVisible(false);
    this.container.add(this.rotationChip);

    this.disruptionChip = scene.add.text(rightAnchor, this.panelY + 26, '', {
      ...chipStyle,
      color: '#f3e8ff',
      backgroundColor: '#6b21a8',
    });
    this.disruptionChip.setOrigin(1, 0);
    this.disruptionChip.setVisible(false);
    this.container.add(this.disruptionChip);

    // Blocked barrel chips placed beneath the health bar only when blocked.
    this.barrelChips = [];
    for (let i = 0; i < GAME_CONFIG.turret.barrelCount; i += 1) {
      const chip = scene.add.text(this.panelX - 8 + i * 74, this.panelY + 30, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fef2f2',
        backgroundColor: '#991b1b',
        padding: { x: 6, y: 3 },
      });
      chip.setVisible(false);
      this.container.add(chip);
      this.barrelChips.push(chip);
    }

    this.updateHealth(this.healthCfg.maxHealth, this.healthCfg.maxHealth);
  }

  /**
   * Redraws the health bar and numeric HP text.
   * @param {number} current
   * @param {number} max
   */
  updateHealth(current, max) {
    const safeCurrent = Math.max(0, Math.round(current));
    const safeMax = Math.max(1, Math.round(max));
    const ratio = Math.max(0, Math.min(1, safeCurrent / safeMax));

    let fillColor = this.healthCfg.colors.high;
    if (ratio <= this.healthCfg.mediumThresholdRatio) {
      fillColor = this.healthCfg.colors.critical;
    } else if (ratio <= this.healthCfg.highThresholdRatio) {
      fillColor = this.healthCfg.colors.medium;
    }

    this.barGraphics.clear();
    this.barGraphics.fillStyle(this.healthCfg.colors.background, 1);
    this.barGraphics.fillRoundedRect(this.barX, this.barY, this.barWidth, this.barHeight, 4);

    if (ratio > 0) {
      const fillW = Math.max(4, Math.round(this.barWidth * ratio));
      this.barGraphics.fillStyle(fillColor, 1);
      this.barGraphics.fillRoundedRect(this.barX, this.barY, fillW, this.barHeight, 4);
    }

    this.barGraphics.lineStyle(1, this.healthCfg.colors.border, 0.85);
    this.barGraphics.strokeRoundedRect(this.barX, this.barY, this.barWidth, this.barHeight, 4);

    this.hpValueText.setText(`${safeCurrent}/${safeMax}`);
  }

  /**
   * Updates active-only status indicator chips every frame.
   * @param {import('../systems/StatusEffectSystem.js').StatusEffectSystem} statusEffects
   */
  updateStatusEffects(statusEffects) {
    if (!statusEffects) {
      return;
    }

    // Individual blocked firing-mouth chips packed left-to-right only while active.
    let activeBarrelSlot = 0;
    for (let i = 0; i < this.barrelChips.length; i += 1) {
      const chip = this.barrelChips[i];
      const remMs = statusEffects.getBarrelRemainingMs(i);
      if (remMs > 0) {
        chip.setText(`B${i + 1} JAM ${(remMs / 1000).toFixed(1)}s`);
        chip.setPosition(this.panelX - 8 + activeBarrelSlot * 84, this.panelY + 30);
        chip.setVisible(true);
        activeBarrelSlot += 1;
      } else {
        chip.setVisible(false);
      }
    }

    // Right-side status chips stack neatly only when active.
    let rightRowY = this.panelY - 2;
    const rotRemMs = statusEffects.getRotationRemainingMs();
    if (rotRemMs > 0) {
      this.rotationChip.setText(`ROT LOCK ${(rotRemMs / 1000).toFixed(1)}s`);
      this.rotationChip.setY(rightRowY);
      this.rotationChip.setVisible(true);
      rightRowY += 28;
    } else {
      this.rotationChip.setVisible(false);
    }

    const disRemMs = statusEffects.getBulletDisruptionRemainingMs();
    if (disRemMs > 0) {
      this.disruptionChip.setText(`DISRUPT ${(disRemMs / 1000).toFixed(1)}s`);
      this.disruptionChip.setY(rightRowY);
      this.disruptionChip.setVisible(true);
    } else {
      this.disruptionChip.setVisible(false);
    }
  }

  destroy() {
    this.container.destroy(true);
  }
}
