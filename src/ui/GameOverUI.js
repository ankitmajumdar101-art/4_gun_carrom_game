import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Tactical Game Over overlay displaying final gameplay statistics:
 * - Final Score & High Score
 * - NEW HIGH SCORE badge when beaten during the run
 * - Total Survival Time (MM:SS)
 * - Highest Difficulty Stage reached
 * - Restart Game button (uses pointerup so clicking never leaks a shot)
 */
export class GameOverUI {
  /**
   * @param {Phaser.Scene} scene
   * @param {() => void} onRestart
   */
  constructor(scene, onRestart) {
    this.scene = scene;
    this.onRestart = onRestart;

    const cx = GAME_CONFIG.width / 2;
    const cy = GAME_CONFIG.height / 2;

    this.container = scene.add.container(0, 0);
    this.container.setDepth(100);
    this.container.setVisible(false);

    const backdrop = scene.add.rectangle(
      cx,
      cy,
      GAME_CONFIG.width,
      GAME_CONFIG.height,
      0x030712,
      0.76
    );
    backdrop.setInteractive();
    this.container.add(backdrop);

    const cardW = 440;
    const cardH = 326;
    const card = scene.add.graphics();
    card.fillStyle(0x050b18, 0.94);
    card.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14);
    card.lineStyle(2.5, 0x38bdf8, 0.35);
    card.strokeRoundedRect(cx - cardW / 2 - 4, cy - cardH / 2 - 4, cardW + 8, cardH + 8, 16);
    card.lineStyle(2, 0xef4444, 0.92);
    card.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14);
    this.container.add(card);

    const heading = scene.add.text(cx, cy - 118, 'GAME OVER', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#f87171',
      letterSpacing: 3,
    });
    heading.setOrigin(0.5);
    this.container.add(heading);

    this.newHighScoreBadge = scene.add.text(cx, cy - 80, '★ NEW HIGH SCORE ★', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#fef08a',
      backgroundColor: '#854d0e',
      padding: { x: 10, y: 3 },
    });
    this.newHighScoreBadge.setOrigin(0.5);
    this.newHighScoreBadge.setVisible(false);
    this.container.add(this.newHighScoreBadge);

    // Compact 2x2 stat rows box
    const statsBoxW = 368;
    const statsBoxH = 122;
    const statsBoxY = cy - 52;
    const statsBg = scene.add.graphics();
    statsBg.fillStyle(0x070c14, 0.85);
    statsBg.fillRoundedRect(cx - statsBoxW / 2, statsBoxY, statsBoxW, statsBoxH, 8);
    statsBg.lineStyle(1, 0x334155, 0.8);
    statsBg.strokeRoundedRect(cx - statsBoxW / 2, statsBoxY, statsBoxW, statsBoxH, 8);
    this.container.add(statsBg);

    const labelStyle = {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#94a3b8',
    };
    const valueStyle = {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f8fafc',
    };

    const rowXLeft = cx - statsBoxW / 2 + 20;
    const rowXRight = cx + statsBoxW / 2 - 20;

    const addStatRow = (y, label, initialVal, color) => {
      const l = scene.add.text(rowXLeft, y, label, labelStyle);
      l.setOrigin(0, 0.5);
      const v = scene.add.text(rowXRight, y, initialVal, { ...valueStyle, color });
      v.setOrigin(1, 0.5);
      this.container.add([l, v]);
      return v;
    };

    this.finalScoreText = addStatRow(statsBoxY + 20, 'FINAL SCORE', '0', '#fbbf24');
    this.highScoreText = addStatRow(statsBoxY + 47, 'HIGH SCORE', '0', '#e2e8f0');
    this.survivalTimeText = addStatRow(statsBoxY + 74, 'SURVIVAL TIME', '00:00', '#38bdf8');
    this.highestStageText = addStatRow(statsBoxY + 101, 'HIGHEST STAGE', 'STAGE 1 · EASY', '#94a3b8');

    // Restart button
    const btnW = 196;
    const btnH = 46;
    const btnY = cy + 114;

    this.btnBg = scene.add.graphics();
    this.drawButton(cx, btnY, btnW, btnH, 0x0284c7, 0x38bdf8);
    this.container.add(this.btnBg);

    const btnHitZone = scene.add.zone(cx, btnY, btnW, btnH);
    btnHitZone.setInteractive({ useHandCursor: true });

    btnHitZone.on('pointerover', () => {
      this.drawButton(cx, btnY, btnW, btnH, 0x0369a1, 0x7dd3fc);
    });
    btnHitZone.on('pointerout', () => {
      this.drawButton(cx, btnY, btnW, btnH, 0x0284c7, 0x38bdf8);
    });
    btnHitZone.on('pointerup', (pointer, _localX, _localY, event) => {
      if (event && typeof event.stopPropagation === 'function') {
        event.stopPropagation();
      }
      if (pointer && pointer.button === 0) {
        this.onRestart();
      }
    });

    this.container.add(btnHitZone);

    const btnLabel = scene.add.text(cx, btnY, 'Restart Game', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#f8fafc',
    });
    btnLabel.setOrigin(0.5);
    this.container.add(btnLabel);
  }

  drawButton(cx, cy, w, h, fill, stroke) {
    this.btnBg.clear();
    this.btnBg.fillStyle(fill, 1);
    this.btnBg.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 8);
    this.btnBg.lineStyle(2, stroke, 0.95);
    this.btnBg.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 8);
  }

  /**
   * Populates final session statistics and displays the overlay.
   * @param {{
   *   score: number,
   *   highScore: number,
   *   isNewHighScore: boolean,
   *   survivalTime: string,
   *   highestStage: { stage: number, name: string, accentColor: string },
   * }} stats
   */
  show(stats) {
    if (stats) {
      this.finalScoreText.setText(String(stats.score));
      this.highScoreText.setText(String(stats.highScore));
      this.survivalTimeText.setText(stats.survivalTime);
      this.highestStageText.setText(`STAGE ${stats.highestStage.stage} · ${stats.highestStage.name}`);
      this.highestStageText.setColor(stats.highestStage.accentColor);
      this.newHighScoreBadge.setVisible(Boolean(stats.isNewHighScore));
    }
    this.container.setVisible(true);
    this.container.setAlpha(0);
    this.scene.tweens.killTweensOf(this.container);
    this.scene.tweens.add({
      targets: this.container,
      alpha: 1,
      duration: 280,
      ease: 'Cubic.easeOut',
    });
  }

  hide() {
    this.scene.tweens.killTweensOf(this.container);
    this.container.setAlpha(1);
    this.container.setVisible(false);
  }

  isVisible() {
    return this.container.visible;
  }

  destroy() {
    this.container.destroy(true);
  }
}
