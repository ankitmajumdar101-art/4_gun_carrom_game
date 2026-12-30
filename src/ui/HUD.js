import { DIFFICULTY_UI_CONFIG } from '../config/DifficultyConfig.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Compact, non-obstructing tactical HUD:
 * - Top-left: Player HP bar & numeric readout + active-only B1..B4 JAM chips.
 * - Top-center: Current Score, High Score, Survival Time (MM:SS), Difficulty Stage.
 * - Top-right: Mute/Unmute speaker button + active-only ROT LOCK / DISRUPT chips.
 * - Upper-center notification banner for stage transitions (auto-hides after ~2.2s).
 *
 * Texts are updated only when their displayed values actually change.
 */
export class HUD {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} damageBounds
   * @param {{ onToggleMute?: () => void, initialMuted?: boolean }} [options]
   */
  constructor(scene, damageBounds, options = {}) {
    this.scene = scene;
    this.damageBounds = damageBounds;
    this.healthCfg = GAME_CONFIG.health;
    this.onToggleMute = options.onToggleMute ?? (() => {});

    this.container = scene.add.container(0, 0);
    this.container.setDepth(50);

    // Cached values to avoid redundant redraws/setText calls each frame.
    this.lastHealth = -1;
    this.lastMaxHealth = -1;
    this.displayedHealth = this.healthCfg.maxHealth;
    this.targetHealth = this.healthCfg.maxHealth;
    this.lastScore = -1;
    this.lastHighScore = -1;
    this.lastTimeText = '';
    this.lastStageNumber = -1;
    this.lastMuted = Boolean(options.initialMuted);
    this.lastDoubleScoreActive = false;

    this.stageTween = null;

    this.buildHealthPanel();
    this.buildCenterStatsBar();
    this.buildAudioButton(this.lastMuted);
    this.buildStatusChips();
    this.buildStageBanner();

    this.updateHealth(this.healthCfg.maxHealth, this.healthCfg.maxHealth);
    this.updateScore(0, 0);
    this.updateTime('00:00');
  }

  buildHealthPanel() {
    this.barWidth = 148;
    this.barHeight = 13;
    this.panelX = this.damageBounds.x + 14;
    this.panelY = this.damageBounds.y + 12;

    const bg = this.scene.add.graphics();
    bg.fillStyle(0x050b18, 0.78);
    bg.fillRoundedRect(this.panelX - 8, this.panelY - 6, 250, 28, 6);
    bg.lineStyle(1.2, 0x38bdf8, 0.45);
    bg.strokeRoundedRect(this.panelX - 8, this.panelY - 6, 250, 28, 6);
    this.container.add(bg);

    const hpLabel = this.scene.add.text(this.panelX, this.panelY + 1, 'HP', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#94a3b8',
    });
    this.container.add(hpLabel);

    this.barX = this.panelX + 23;
    this.barY = this.panelY + 2;
    this.barGraphics = this.scene.add.graphics();
    this.container.add(this.barGraphics);

    this.hpValueText = this.scene.add.text(
      this.barX + this.barWidth + 8,
      this.panelY + 1,
      '100/100',
      {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      }
    );
    this.container.add(this.hpValueText);
  }

  buildCenterStatsBar() {
    const cx = this.damageBounds.x + this.damageBounds.width / 2;
    const y = this.panelY + 8;
    const barW = 472;
    const barH = 28;

    const bg = this.scene.add.graphics();
    bg.fillStyle(0x050b18, 0.78);
    bg.fillRoundedRect(cx - barW / 2, y - barH / 2, barW, barH, 6);
    bg.lineStyle(1.2, 0x38bdf8, 0.45);
    bg.strokeRoundedRect(cx - barW / 2, y - barH / 2, barW, barH, 6);

    // Subtle vertical dividers
    bg.lineStyle(1, 0x334155, 0.55);
    bg.beginPath();
    bg.moveTo(cx - 106, y - 8);
    bg.lineTo(cx - 106, y + 8);
    bg.moveTo(cx + 18, y - 8);
    bg.lineTo(cx + 18, y + 8);
    bg.moveTo(cx + 92, y - 8);
    bg.lineTo(cx + 92, y + 8);
    bg.strokePath();
    this.container.add(bg);

    const labelStyle = {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#64748b',
    };
    const valStyle = {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#f8fafc',
    };

    const scoreLbl = this.scene.add.text(cx - barW / 2 + 14, y, 'SCORE', labelStyle);
    scoreLbl.setOrigin(0, 0.5);
    this.scoreText = this.scene.add.text(cx - 116, y, '0', {
      ...valStyle,
      color: '#fbbf24',
      fontSize: '13px',
    });
    this.scoreText.setOrigin(1, 0.5);

    const bestLbl = this.scene.add.text(cx - 96, y, 'BEST', labelStyle);
    bestLbl.setOrigin(0, 0.5);
    this.highScoreText = this.scene.add.text(cx + 8, y, '0', {
      ...valStyle,
      color: '#cbd5e1',
    });
    this.highScoreText.setOrigin(1, 0.5);

    this.timeText = this.scene.add.text(cx + 55, y, '00:00', {
      ...valStyle,
      color: '#e2e8f0',
    });
    this.timeText.setOrigin(0.5, 0.5);

    this.stageText = this.scene.add.text(cx + 164, y, 'STAGE 1 · EASY', {
      ...valStyle,
      fontSize: '11px',
      color: '#94a3b8',
    });
    this.stageText.setOrigin(0.5, 0.5);

    this.scoreMultiplierBadge = this.scene.add.text(cx - barW / 2 - 10, y, '×2', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#0f172a',
      backgroundColor: '#facc15',
      padding: { x: 5, y: 2 },
    });
    this.scoreMultiplierBadge.setOrigin(1, 0.5);
    this.scoreMultiplierBadge.setVisible(false);

    this.container.add([
      scoreLbl,
      this.scoreText,
      bestLbl,
      this.highScoreText,
      this.timeText,
      this.stageText,
      this.scoreMultiplierBadge,
    ]);
  }

  buildAudioButton(initialMuted) {
    const btnW = 78;
    const btnH = 28;
    const btnX = this.damageBounds.x + this.damageBounds.width - 14 - btnW / 2;
    const btnY = this.panelY + 8;

    this.audioButtonBounds = {
      x: btnX - btnW / 2,
      y: btnY - btnH / 2,
      width: btnW,
      height: btnH,
    };

    this.audioBtnBg = this.scene.add.graphics();
    this.audioIcon = this.scene.add.graphics();
    this.audioLabel = this.scene.add.text(btnX + 12, btnY, initialMuted ? 'MUTE' : 'SFX', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: initialMuted ? '#fca5a5' : '#e2e8f0',
    });
    this.audioLabel.setOrigin(0.5, 0.5);

    this.drawAudioButton(initialMuted, false);

    this.audioHitZone = this.scene.add.zone(btnX, btnY, btnW, btnH);
    this.audioHitZone.setInteractive({ useHandCursor: true });

    this.audioHitZone.on('pointerover', () => {
      this.drawAudioButton(this.lastMuted, true);
    });
    this.audioHitZone.on('pointerout', () => {
      this.drawAudioButton(this.lastMuted, false);
    });
    this.audioHitZone.on('pointerdown', (pointer, _lx, _ly, event) => {
      if (event && typeof event.stopPropagation === 'function') {
        event.stopPropagation();
      }
      if (pointer && pointer.button === 0) {
        this.onToggleMute();
      }
    });

    this.container.add([this.audioBtnBg, this.audioIcon, this.audioLabel, this.audioHitZone]);
  }

  drawAudioButton(muted, hovered) {
    const { x, y, width, height } = this.audioButtonBounds;
    const cx = x + width / 2;
    const cy = y + height / 2;

    this.audioBtnBg.clear();
    this.audioBtnBg.fillStyle(hovered ? 0x1e293b : 0x070c14, 0.88);
    this.audioBtnBg.fillRoundedRect(x, y, width, height, 6);
    this.audioBtnBg.lineStyle(1, muted ? 0xef4444 : hovered ? 0x7dd3fc : 0x475569, 0.85);
    this.audioBtnBg.strokeRoundedRect(x, y, width, height, 6);

    // Crisp procedural speaker icon
    const ix = cx - 22;
    const iy = cy;
    const iconColor = muted ? 0xf87171 : 0x38bdf8;

    this.audioIcon.clear();
    this.audioIcon.fillStyle(iconColor, 1);
    this.audioIcon.beginPath();
    this.audioIcon.moveTo(ix - 6, iy - 3);
    this.audioIcon.lineTo(ix - 2, iy - 3);
    this.audioIcon.lineTo(ix + 3, iy - 7);
    this.audioIcon.lineTo(ix + 3, iy + 7);
    this.audioIcon.lineTo(ix - 2, iy + 3);
    this.audioIcon.lineTo(ix - 6, iy + 3);
    this.audioIcon.closePath();
    this.audioIcon.fillPath();

    if (muted) {
      this.audioIcon.lineStyle(2, 0xf87171, 1);
      this.audioIcon.beginPath();
      this.audioIcon.moveTo(ix + 6, iy - 4);
      this.audioIcon.lineTo(ix + 12, iy + 4);
      this.audioIcon.moveTo(ix + 12, iy - 4);
      this.audioIcon.lineTo(ix + 6, iy + 4);
      this.audioIcon.strokePath();
    } else {
      this.audioIcon.lineStyle(1.7, iconColor, 0.95);
      this.audioIcon.beginPath();
      this.audioIcon.arc(ix + 3, iy, 5, -0.7, 0.7);
      this.audioIcon.strokePath();
      this.audioIcon.beginPath();
      this.audioIcon.arc(ix + 3, iy, 8.5, -0.65, 0.65);
      this.audioIcon.strokePath();
    }

    this.audioLabel.setText(muted ? 'MUTE' : 'SFX');
    this.audioLabel.setColor(muted ? '#fca5a5' : '#e2e8f0');
  }

  buildStatusChips() {
    const rightAnchor = this.damageBounds.x + this.damageBounds.width - 14;
    const chipStyle = {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      padding: { x: 8, y: 4 },
    };

    this.rotationChip = this.scene.add.text(rightAnchor, this.panelY + 30, '', {
      ...chipStyle,
      color: '#e0f2fe',
      backgroundColor: '#0369a1',
    });
    this.rotationChip.setOrigin(1, 0);
    this.rotationChip.setVisible(false);
    this.container.add(this.rotationChip);

    this.disruptionChip = this.scene.add.text(rightAnchor, this.panelY + 58, '', {
      ...chipStyle,
      color: '#f3e8ff',
      backgroundColor: '#6b21a8',
    });
    this.disruptionChip.setOrigin(1, 0);
    this.disruptionChip.setVisible(false);
    this.container.add(this.disruptionChip);

    this.barrelChips = [];
    for (let i = 0; i < GAME_CONFIG.turret.barrelCount; i += 1) {
      const chip = this.scene.add.text(this.panelX - 8 + i * 84, this.panelY + 30, '', {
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
  }

  buildStageBanner() {
    const cx = this.damageBounds.x + this.damageBounds.width / 2;
    const by = this.damageBounds.y + 82;

    this.stageBannerContainer = this.scene.add.container(cx, by);
    this.stageBannerContainer.setDepth(60);
    this.stageBannerContainer.setAlpha(0);
    this.stageBannerContainer.setVisible(false);

    this.stageBannerBg = this.scene.add.graphics();
    this.stageBannerText = this.scene.add.text(0, 0, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#f8fafc',
      letterSpacing: 1.5,
    });
    this.stageBannerText.setOrigin(0.5, 0.5);

    this.stageBannerContainer.add([this.stageBannerBg, this.stageBannerText]);
  }

  /**
   * Returns true if logical canvas coordinates fall inside the mute/unmute button.
   * @param {number} gameX
   * @param {number} gameY
   * @returns {boolean}
   */
  isPointOverAudioButton(gameX, gameY) {
    const b = this.audioButtonBounds;
    return (
      gameX >= b.x - 2 &&
      gameX <= b.x + b.width + 2 &&
      gameY >= b.y - 2 &&
      gameY <= b.y + b.height + 2
    );
  }

  setMutedState(muted) {
    this.lastMuted = Boolean(muted);
    this.drawAudioButton(this.lastMuted, false);
  }

  updateHealth(current, max) {
    const safeCurrent = Math.max(0, Math.round(current));
    const safeMax = Math.max(1, Math.round(max));
    this.targetHealth = safeCurrent;
    if (safeCurrent === this.lastHealth && safeMax === this.lastMaxHealth) {
      return;
    }

    this.lastHealth = safeCurrent;
    this.lastMaxHealth = safeMax;
    this.displayedHealth = safeCurrent;
    this.renderHealthBar(safeCurrent, safeMax);
  }

  /**
   * Smoothly animates the visual HP fill bar toward targetHealth.
   * @param {number} deltaMs
   */
  animateHealth(deltaMs) {
    const diff = this.targetHealth - this.displayedHealth;
    if (Math.abs(diff) > 0.15) {
      this.displayedHealth += diff * Math.min(1, (deltaMs / 1000) * 10);
      this.renderHealthBar(this.displayedHealth, this.lastMaxHealth || this.healthCfg.maxHealth);
    }
  }

  renderHealthBar(displayVal, maxVal) {
    const safeMax = Math.max(1, Math.round(maxVal));
    const ratio = Math.max(0, Math.min(1, displayVal / safeMax));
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

    this.hpValueText.setText(`${Math.max(0, Math.round(this.targetHealth))}/${safeMax}`);
  }

  updateScore(score, highScore) {
    if (score !== this.lastScore) {
      const increased = this.lastScore >= 0 && score > this.lastScore;
      this.lastScore = score;
      this.scoreText.setText(String(score));
      if (increased) {
        this.scene.tweens.killTweensOf(this.scoreText);
        this.scoreText.setScale(1.22);
        this.scene.tweens.add({
          targets: this.scoreText,
          scale: 1,
          duration: 180,
          ease: 'Back.easeOut',
        });
      }
    }
    if (highScore !== this.lastHighScore) {
      this.lastHighScore = highScore;
      this.highScoreText.setText(String(highScore));
    }
  }

  setDoubleScoreActive(active) {
    const isActive = Boolean(active);
    if (isActive === this.lastDoubleScoreActive) {
      return;
    }
    this.lastDoubleScoreActive = isActive;
    this.scoreMultiplierBadge.setVisible(isActive);
    this.scoreText.setColor(isActive ? '#fde047' : '#fbbf24');
  }

  updateTime(formattedTime) {
    if (formattedTime !== this.lastTimeText) {
      this.lastTimeText = formattedTime;
      this.timeText.setText(formattedTime);
    }
  }

  updateStage(stageConfig) {
    if (!stageConfig || stageConfig.stage === this.lastStageNumber) {
      return;
    }
    this.lastStageNumber = stageConfig.stage;
    this.stageText.setText(`STAGE ${stageConfig.stage} · ${stageConfig.name}`);
    this.stageText.setColor(stageConfig.accentColor);
  }

  /**
   * Shows a brief non-blocking stage notification banner without pausing gameplay.
   * @param {{ notification: string, accentColor: string }} stageConfig
   */
  showStageNotification(stageConfig) {
    if (!stageConfig) return;

    if (this.stageTween) {
      this.stageTween.stop();
      this.stageTween = null;
    }

    this.stageBannerText.setText(stageConfig.notification);
    this.stageBannerText.setColor(stageConfig.accentColor);

    const padX = 24;
    const bannerW = Math.max(240, this.stageBannerText.width + padX * 2);
    const bannerH = 34;
    const accentInt = Phaser.Display.Color.HexStringToColor(stageConfig.accentColor).color;

    this.stageBannerBg.clear();
    this.stageBannerBg.fillStyle(0x070c14, 0.9);
    this.stageBannerBg.fillRoundedRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH, 8);
    this.stageBannerBg.lineStyle(1.8, accentInt, 0.95);
    this.stageBannerBg.strokeRoundedRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH, 8);

    this.stageBannerContainer.setVisible(true);
    this.stageBannerContainer.setAlpha(0);

    const fadeMs = DIFFICULTY_UI_CONFIG.notificationFadeMs;
    const holdMs = Math.max(400, DIFFICULTY_UI_CONFIG.notificationDurationMs - fadeMs * 2);

    this.stageTween = this.scene.tweens.chain({
      targets: this.stageBannerContainer,
      tweens: [
        { alpha: 1, duration: fadeMs, ease: 'Cubic.easeOut' },
        { alpha: 1, duration: holdMs },
        { alpha: 0, duration: fadeMs, ease: 'Cubic.easeIn' },
      ],
      onComplete: () => {
        this.stageBannerContainer.setVisible(false);
        this.stageTween = null;
      },
    });
  }

  hideStageNotification() {
    if (this.stageTween) {
      this.stageTween.stop();
      this.stageTween = null;
    }
    this.stageBannerContainer.setVisible(false);
    this.stageBannerContainer.setAlpha(0);
  }

  /**
   * Updates active-only status indicator chips.
   * @param {import('../systems/StatusEffectSystem.js').StatusEffectSystem} statusEffects
   */
  updateStatusEffects(statusEffects) {
    if (!statusEffects) {
      return;
    }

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

    let rightRowY = this.panelY + 30;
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
    this.hideStageNotification();
    this.stageBannerContainer.destroy(true);
    this.container.destroy(true);
  }
}
