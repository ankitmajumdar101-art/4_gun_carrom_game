import Phaser from 'phaser';
import { POWER_UP_SPAWN_CONFIG } from '../config/PowerUpConfig.js';

/**
 * Compact ACTIVE POWER-UPS HUD section stacked cleanly in the bottom-left
 * corner of the battlefield, plus a brief bottom-center acquisition banner.
 * Only renders currently active timed powers and auto-hides expired ones.
 */
export class PowerUpHUD {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} damageBounds
   */
  constructor(scene, damageBounds) {
    this.scene = scene;
    this.damageBounds = damageBounds;

    this.container = scene.add.container(0, 0);
    this.container.setDepth(52);

    this.sectionTitle = scene.add.text(
      damageBounds.x + 14,
      damageBounds.y + damageBounds.height - 20,
      'ACTIVE POWER-UPS',
      {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#64748b',
        letterSpacing: 1,
      }
    );
    this.sectionTitle.setOrigin(0, 1);
    this.sectionTitle.setVisible(false);
    this.container.add(this.sectionTitle);

    this.barsGraphics = scene.add.graphics();
    this.container.add(this.barsGraphics);

    // Pre-allocate up to 5 reusable row slots (one per timed power).
    this.rows = [];
    for (let i = 0; i < 5; i += 1) {
      const iconText = scene.add.text(0, 0, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      });
      iconText.setOrigin(0.5, 0.5);
      iconText.setVisible(false);

      const labelText = scene.add.text(0, 0, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      });
      labelText.setOrigin(0, 0.5);
      labelText.setVisible(false);

      const timeText = scene.add.text(0, 0, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f8fafc',
      });
      timeText.setOrigin(1, 0.5);
      timeText.setVisible(false);

      this.container.add([iconText, labelText, timeText]);
      this.rows.push({ iconText, labelText, timeText });
    }

    // Bottom-center power acquisition / health restored banner.
    const cx = damageBounds.x + damageBounds.width / 2;
    const by = damageBounds.y + damageBounds.height - 34;

    this.bannerContainer = scene.add.container(cx, by);
    this.bannerContainer.setDepth(61);
    this.bannerContainer.setVisible(false);
    this.bannerContainer.setAlpha(0);

    this.bannerBg = scene.add.graphics();
    this.bannerText = scene.add.text(0, 0, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f8fafc',
      letterSpacing: 1.2,
    });
    this.bannerText.setOrigin(0.5, 0.5);

    this.bannerContainer.add([this.bannerBg, this.bannerText]);
    this.bannerTween = null;
  }

  /**
   * Renders active timed power-up bars cleanly stacked bottom-to-top.
   * @param {import('../systems/PowerUpSystem.js').PowerUpSystem} powerUpSystem
   */
  update(powerUpSystem) {
    this.barsGraphics.clear();

    const active = powerUpSystem ? powerUpSystem.getActiveTimedPowers() : [];
    const baseX = this.damageBounds.x + 12;
    const baseBottomY = this.damageBounds.y + this.damageBounds.height - 14;
    const cardW = 190;
    const cardH = 30;
    const gap = 6;

    this.sectionTitle.setVisible(active.length > 0);
    if (active.length > 0) {
      this.sectionTitle.setY(baseBottomY - active.length * (cardH + gap) + 2);
    }

    for (let i = 0; i < this.rows.length; i += 1) {
      const row = this.rows[i];
      if (i >= active.length) {
        row.iconText.setVisible(false);
        row.labelText.setVisible(false);
        row.timeText.setVisible(false);
        continue;
      }

      const item = active[i];
      const y = baseBottomY - (i + 1) * cardH - i * gap;

      // Backdrop card
      this.barsGraphics.fillStyle(0x070c14, 0.85);
      this.barsGraphics.fillRoundedRect(baseX, y, cardW, cardH, 6);
      this.barsGraphics.lineStyle(1.2, item.colorHex, 0.85);
      this.barsGraphics.strokeRoundedRect(baseX, y, cardW, cardH, 6);

      // Progress bar track
      const trackX = baseX + 26;
      const trackY = y + cardH - 8;
      const trackW = cardW - 34;
      const trackH = 4;
      this.barsGraphics.fillStyle(0x1e293b, 1);
      this.barsGraphics.fillRoundedRect(trackX, trackY, trackW, trackH, 2);

      // Progress fill
      const fillW = Math.max(2, Math.round(trackW * item.ratio));
      this.barsGraphics.fillStyle(item.colorHex, 1);
      this.barsGraphics.fillRoundedRect(trackX, trackY, fillW, trackH, 2);

      row.iconText.setText(item.iconText);
      row.iconText.setColor(item.color);
      row.iconText.setPosition(baseX + 13, y + cardH / 2 - 1);
      row.iconText.setVisible(true);

      row.labelText.setText(item.label);
      row.labelText.setColor(item.color);
      row.labelText.setPosition(trackX, y + 11);
      row.labelText.setVisible(true);

      row.timeText.setText(`${Math.ceil(item.remainingMs / 1000)}s`);
      row.timeText.setPosition(baseX + cardW - 8, y + 11);
      row.timeText.setVisible(true);
    }
  }

  /**
   * Displays a non-blocking power acquisition notification banner.
   * @param {string} message
   * @param {string} accentColor Hex color string (e.g. '#22d3ee')
   */
  showNotification(message, accentColor) {
    if (this.bannerTween) {
      this.bannerTween.stop();
      this.bannerTween = null;
    }

    this.bannerText.setText(message);
    this.bannerText.setColor(accentColor);

    const padX = 20;
    const bannerW = Math.max(230, this.bannerText.width + padX * 2);
    const bannerH = 30;
    const accentInt = Phaser.Display.Color.HexStringToColor(accentColor).color;

    this.bannerBg.clear();
    this.bannerBg.fillStyle(0x070c14, 0.9);
    this.bannerBg.fillRoundedRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH, 8);
    this.bannerBg.lineStyle(1.6, accentInt, 0.95);
    this.bannerBg.strokeRoundedRect(-bannerW / 2, -bannerH / 2, bannerW, bannerH, 8);

    this.bannerContainer.setVisible(true);
    this.bannerContainer.setAlpha(0);

    const fadeMs = POWER_UP_SPAWN_CONFIG.notificationFadeMs;
    const holdMs = Math.max(350, POWER_UP_SPAWN_CONFIG.notificationDurationMs - fadeMs * 2);

    this.bannerTween = this.scene.tweens.chain({
      targets: this.bannerContainer,
      tweens: [
        { alpha: 1, duration: fadeMs, ease: 'Cubic.easeOut' },
        { alpha: 1, duration: holdMs },
        { alpha: 0, duration: fadeMs, ease: 'Cubic.easeIn' },
      ],
      onComplete: () => {
        this.bannerContainer.setVisible(false);
        this.bannerTween = null;
      },
    });
  }

  hideNotification() {
    if (this.bannerTween) {
      this.bannerTween.stop();
      this.bannerTween = null;
    }
    this.bannerContainer.setVisible(false);
    this.bannerContainer.setAlpha(0);
  }

  destroy() {
    this.hideNotification();
    this.bannerContainer.destroy(true);
    this.container.destroy(true);
  }
}
