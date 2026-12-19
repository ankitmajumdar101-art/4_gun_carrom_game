import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Clean tactical Game Over overlay inside the scaled 1280x720 canvas.
 * Contains heading, destruction message, and a single Restart Game button.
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

    // Full-screen semi-transparent backdrop blocking clicks behind the overlay.
    const backdrop = scene.add.rectangle(
      cx,
      cy,
      GAME_CONFIG.width,
      GAME_CONFIG.height,
      0x030712,
      0.72
    );
    backdrop.setInteractive();
    this.container.add(backdrop);

    // Center card
    const cardW = 420;
    const cardH = 220;
    const card = scene.add.graphics();
    card.fillStyle(0x0f172a, 0.96);
    card.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 12);
    card.lineStyle(2, 0xef4444, 0.9);
    card.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 12);
    this.container.add(card);

    const heading = scene.add.text(cx, cy - 58, 'GAME OVER', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#f87171',
      letterSpacing: 3,
    });
    heading.setOrigin(0.5);
    this.container.add(heading);

    const message = scene.add.text(cx, cy - 10, 'The firing machine has been destroyed.', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      color: '#cbd5e1',
    });
    message.setOrigin(0.5);
    this.container.add(message);

    // Restart button
    const btnW = 190;
    const btnH = 46;
    const btnY = cy + 52;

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

  show() {
    this.container.setVisible(true);
  }

  hide() {
    this.container.setVisible(false);
  }

  isVisible() {
    return this.container.visible;
  }

  destroy() {
    this.container.destroy(true);
  }
}
