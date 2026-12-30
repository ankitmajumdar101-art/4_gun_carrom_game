/**
 * Responsive sci-fi DOM Game Over overlay fitting portrait, landscape, tablet,
 * and desktop viewports cleanly with a large touch-friendly Restart button.
 */
export class GameOverUI {
  /**
   * @param {HTMLElement} overlayRoot
   * @param {() => void} onRestart
   */
  constructor(overlayRoot, onRestart) {
    this.overlayRoot = overlayRoot;
    this.onRestart = onRestart;
    this.visible = false;

    this.root = document.createElement('div');
    this.root.className = 'gameover-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Game Over');

    const card = document.createElement('div');
    card.className = 'gameover-card';

    const title = document.createElement('h2');
    title.className = 'gameover-title';
    title.textContent = 'GAME OVER';

    this.badge = document.createElement('div');
    this.badge.className = 'gameover-badge';
    this.badge.textContent = '★ NEW HIGH SCORE ★';

    const stats = document.createElement('div');
    stats.className = 'gameover-stats';

    const makeRow = (labelText, initialValue, color) => {
      const row = document.createElement('div');
      row.className = 'gameover-row';
      const lbl = document.createElement('span');
      lbl.className = 'label';
      lbl.textContent = labelText;
      const val = document.createElement('span');
      val.className = 'value';
      val.textContent = initialValue;
      val.style.color = color;
      row.append(lbl, val);
      stats.appendChild(row);
      return val;
    };

    this.finalScoreEl = makeRow('FINAL SCORE', '0', '#fbbf24');
    this.highScoreEl = makeRow('HIGH SCORE', '0', '#e2e8f0');
    this.survivalTimeEl = makeRow('SURVIVAL TIME', '00:00', '#38bdf8');
    this.highestStageEl = makeRow('HIGHEST STAGE', 'STAGE 1 · EASY', '#94a3b8');

    this.restartBtn = document.createElement('button');
    this.restartBtn.type = 'button';
    this.restartBtn.className = 'gameover-restart-btn';
    this.restartBtn.textContent = 'Restart Game';
    this.restartBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onRestart();
    });

    card.append(title, this.badge, stats, this.restartBtn);
    this.root.appendChild(card);
    this.overlayRoot.appendChild(this.root);
  }

  show(stats) {
    if (stats) {
      this.finalScoreEl.textContent = String(stats.score);
      this.highScoreEl.textContent = String(stats.highScore);
      this.survivalTimeEl.textContent = stats.survivalTime;
      this.highestStageEl.textContent = `STAGE ${stats.highestStage.stage} · ${stats.highestStage.name}`;
      this.highestStageEl.style.color = stats.highestStage.accentColor;
      this.badge.classList.toggle('visible', Boolean(stats.isNewHighScore));
    }
    this.visible = true;
    this.root.classList.add('visible');
  }

  hide() {
    this.visible = false;
    this.root.classList.remove('visible');
  }

  isVisible() {
    return this.visible;
  }

  destroy() {
    this.root.remove();
  }
}
