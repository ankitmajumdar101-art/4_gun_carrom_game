import { DIFFICULTY_UI_CONFIG } from '../config/DifficultyConfig.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

const ICON_SFX_ON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const ICON_SFX_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const ICON_FULLSCREEN_ENTER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;
const ICON_FULLSCREEN_EXIT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>`;
const ICON_TOUCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="3"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="16" cy="11" r="1" fill="currentColor"/><circle cx="18" cy="13" r="1" fill="currentColor"/></svg>`;

/**
 * Fully responsive DOM-based sci-fi HUD mounted inside #ui-overlay.
 * Adapts cleanly across desktop, tablet, mobile portrait, and mobile landscape
 * using CSS breakpoints and safe-area insets while keeping text crisp at native DPR.
 */
export class HUD {
  /**
   * @param {HTMLElement} overlayRoot
   * @param {{
   *   initialMuted?: boolean,
   *   initialTouchVisible?: boolean,
   *   showTouchToggle?: boolean,
   *   showFullscreenButton?: boolean,
   *   onToggleMute?: () => void,
   *   onToggleTouch?: () => void,
   *   onToggleFullscreen?: () => void,
   * }} [options]
   */
  constructor(overlayRoot, options = {}) {
    this.overlayRoot = overlayRoot;
    this.healthCfg = GAME_CONFIG.health;
    this.onToggleMute = options.onToggleMute ?? (() => {});
    this.onToggleTouch = options.onToggleTouch ?? (() => {});
    this.onToggleFullscreen = options.onToggleFullscreen ?? (() => {});

    this.lastScore = -1;
    this.lastHighScore = -1;
    this.lastTimeText = '';
    this.lastStageNumber = -1;
    this.lastHealth = -1;
    this.lastMaxHealth = -1;
    this.lastDoubleScore = false;
    this.lastMuted = Boolean(options.initialMuted);
    this.lastFullscreen = false;
    this.lastTouchVisible = Boolean(options.initialTouchVisible);
    this.stageHideTimer = null;

    this.root = document.createElement('div');
    this.root.className = 'hud-root';

    // --- Left: HP panel + Barrel Jam status chips ---
    const left = document.createElement('div');
    left.className = 'hud-left';

    const hpPanel = document.createElement('div');
    hpPanel.className = 'hud-panel hp-panel';
    const hpLabel = document.createElement('span');
    hpLabel.className = 'hp-label';
    hpLabel.textContent = 'HP';
    const hpTrack = document.createElement('div');
    hpTrack.className = 'hp-track';
    this.hpFill = document.createElement('div');
    this.hpFill.className = 'hp-fill';
    hpTrack.appendChild(this.hpFill);
    this.hpValueEl = document.createElement('span');
    this.hpValueEl.className = 'hp-value';
    this.hpValueEl.textContent = '100/100';
    hpPanel.append(hpLabel, hpTrack, this.hpValueEl);

    this.barrelStatusRow = document.createElement('div');
    this.barrelStatusRow.className = 'status-row';
    this.barrelChipEls = [];
    for (let i = 0; i < GAME_CONFIG.turret.barrelCount; i += 1) {
      const chip = document.createElement('span');
      chip.className = 'status-chip jam';
      chip.style.display = 'none';
      this.barrelStatusRow.appendChild(chip);
      this.barrelChipEls.push(chip);
    }
    left.append(hpPanel, this.barrelStatusRow);

    // --- Center: Score | Best | Timer | Stage ---
    const center = document.createElement('div');
    center.className = 'hud-center';

    const statsBar = document.createElement('div');
    statsBar.className = 'hud-panel stats-bar';

    this.multBadge = document.createElement('span');
    this.multBadge.className = 'multiplier-badge';
    this.multBadge.textContent = '×2';

    const scoreItem = document.createElement('span');
    scoreItem.className = 'stat-item';
    scoreItem.innerHTML = '<span class="stat-label">SCORE</span>';
    this.scoreEl = document.createElement('span');
    this.scoreEl.className = 'stat-value score-val';
    this.scoreEl.textContent = '0';
    scoreItem.appendChild(this.scoreEl);

    const div1 = document.createElement('span');
    div1.className = 'stat-divider';

    const bestItem = document.createElement('span');
    bestItem.className = 'stat-item';
    bestItem.innerHTML = '<span class="stat-label">BEST</span>';
    this.bestEl = document.createElement('span');
    this.bestEl.className = 'stat-value';
    this.bestEl.textContent = '0';
    bestItem.appendChild(this.bestEl);

    const div2 = document.createElement('span');
    div2.className = 'stat-divider';

    this.timeEl = document.createElement('span');
    this.timeEl.className = 'stat-value';
    this.timeEl.textContent = '00:00';

    const div3 = document.createElement('span');
    div3.className = 'stat-divider';

    this.stageEl = document.createElement('span');
    this.stageEl.className = 'stage-pill';
    this.stageEl.textContent = 'STAGE 1 · EASY';

    statsBar.append(this.multBadge, scoreItem, div1, bestItem, div2, this.timeEl, div3, this.stageEl);
    center.appendChild(statsBar);

    // --- Right: Action buttons + ROT LOCK / DISRUPT chips ---
    const right = document.createElement('div');
    right.className = 'hud-right';

    const actions = document.createElement('div');
    actions.className = 'hud-actions';

    // Touch controls toggle (shown for hybrid / touch-capable users)
    this.touchBtn = document.createElement('button');
    this.touchBtn.type = 'button';
    this.touchBtn.className = 'hud-btn';
    this.touchBtn.setAttribute('aria-label', 'Toggle touch controls');
    this.touchBtn.innerHTML = `${ICON_TOUCH}<span class="btn-text">PAD</span>`;
    this.touchBtn.style.display = options.showTouchToggle ? 'inline-flex' : 'none';
    this.touchBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onToggleTouch();
    });

    // Audio mute/unmute button
    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'hud-btn';
    this.audioBtn.setAttribute('aria-label', 'Toggle sound effects');
    this.audioBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onToggleMute();
    });

    // Fullscreen toggle button (hidden if unsupported)
    this.fullscreenBtn = document.createElement('button');
    this.fullscreenBtn.type = 'button';
    this.fullscreenBtn.className = 'hud-btn';
    this.fullscreenBtn.setAttribute('aria-label', 'Toggle fullscreen');
    this.fullscreenBtn.style.display = options.showFullscreenButton ? 'inline-flex' : 'none';
    this.fullscreenBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onToggleFullscreen();
    });

    actions.append(this.touchBtn, this.audioBtn, this.fullscreenBtn);

    this.debuffRightRow = document.createElement('div');
    this.debuffRightRow.className = 'status-row';
    this.debuffRightRow.style.justifyContent = 'flex-end';

    this.rotChipEl = document.createElement('span');
    this.rotChipEl.className = 'status-chip rot';
    this.rotChipEl.style.display = 'none';

    this.disruptChipEl = document.createElement('span');
    this.disruptChipEl.className = 'status-chip disrupt';
    this.disruptChipEl.style.display = 'none';

    this.debuffRightRow.append(this.rotChipEl, this.disruptChipEl);
    right.append(actions, this.debuffRightRow);

    this.root.append(left, center, right);

    // Stage transition notification banner
    this.stageBanner = document.createElement('div');
    this.stageBanner.className = 'banner-slot stage-banner';

    this.overlayRoot.append(this.root, this.stageBanner);

    this.setMutedState(this.lastMuted);
    this.setTouchToggleState(this.lastTouchVisible);
    this.setFullscreenState(false);
    this.updateHealth(this.healthCfg.maxHealth, this.healthCfg.maxHealth);
  }

  setMutedState(muted) {
    this.lastMuted = Boolean(muted);
    this.audioBtn.classList.toggle('muted', this.lastMuted);
    this.audioBtn.innerHTML = `${this.lastMuted ? ICON_SFX_OFF : ICON_SFX_ON}<span class="btn-text">${this.lastMuted ? 'MUTE' : 'SFX'}</span>`;
  }

  setTouchToggleState(visible) {
    this.lastTouchVisible = Boolean(visible);
    this.touchBtn.classList.toggle('active', this.lastTouchVisible);
  }

  setFullscreenState(isFullscreen) {
    this.lastFullscreen = Boolean(isFullscreen);
    this.fullscreenBtn.innerHTML = this.lastFullscreen
      ? ICON_FULLSCREEN_EXIT
      : ICON_FULLSCREEN_ENTER;
    this.fullscreenBtn.title = this.lastFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen';
  }

  updateHealth(current, max) {
    const safeCurrent = Math.max(0, Math.round(current));
    const safeMax = Math.max(1, Math.round(max));
    if (safeCurrent === this.lastHealth && safeMax === this.lastMaxHealth) {
      return;
    }
    this.lastHealth = safeCurrent;
    this.lastMaxHealth = safeMax;

    const ratio = Math.max(0, Math.min(1, safeCurrent / safeMax));
    let color = '#22c55e';
    if (ratio <= this.healthCfg.mediumThresholdRatio) {
      color = '#ef4444';
    } else if (ratio <= this.healthCfg.highThresholdRatio) {
      color = '#f59e0b';
    }

    this.hpFill.style.width = `${ratio * 100}%`;
    this.hpFill.style.backgroundColor = color;
    this.hpValueEl.textContent = `${safeCurrent}/${safeMax}`;
  }

  updateScore(score, highScore) {
    if (score !== this.lastScore) {
      const increased = this.lastScore >= 0 && score > this.lastScore;
      this.lastScore = score;
      this.scoreEl.textContent = String(score);
      if (increased) {
        this.scoreEl.classList.remove('pop');
        // Force style reflow for crisp repeat bounce.
        void this.scoreEl.offsetWidth;
        this.scoreEl.classList.add('pop');
        window.setTimeout(() => this.scoreEl.classList.remove('pop'), 150);
      }
    }
    if (highScore !== this.lastHighScore) {
      this.lastHighScore = highScore;
      this.bestEl.textContent = String(highScore);
    }
  }

  setDoubleScoreActive(active) {
    const isActive = Boolean(active);
    if (isActive === this.lastDoubleScore) return;
    this.lastDoubleScore = isActive;
    this.multBadge.classList.toggle('visible', isActive);
    this.scoreEl.classList.toggle('double-active', isActive);
  }

  updateTime(formattedTime) {
    if (formattedTime !== this.lastTimeText) {
      this.lastTimeText = formattedTime;
      this.timeEl.textContent = formattedTime;
    }
  }

  updateStage(stageConfig) {
    if (!stageConfig || stageConfig.stage === this.lastStageNumber) return;
    this.lastStageNumber = stageConfig.stage;
    this.stageEl.textContent = `STAGE ${stageConfig.stage} · ${stageConfig.name}`;
    this.stageEl.style.color = stageConfig.accentColor;
  }

  showStageNotification(stageConfig) {
    if (!stageConfig) return;
    if (this.stageHideTimer) {
      window.clearTimeout(this.stageHideTimer);
      this.stageHideTimer = null;
    }
    this.stageBanner.textContent = stageConfig.notification;
    this.stageBanner.style.setProperty('--accent', stageConfig.accentColor);
    this.stageBanner.classList.add('visible');

    this.stageHideTimer = window.setTimeout(() => {
      this.stageBanner.classList.remove('visible');
      this.stageHideTimer = null;
    }, DIFFICULTY_UI_CONFIG.notificationDurationMs);
  }

  hideStageNotification() {
    if (this.stageHideTimer) {
      window.clearTimeout(this.stageHideTimer);
      this.stageHideTimer = null;
    }
    this.stageBanner.classList.remove('visible');
  }

  updateStatusEffects(statusEffects) {
    if (!statusEffects) return;

    for (let i = 0; i < this.barrelChipEls.length; i += 1) {
      const chip = this.barrelChipEls[i];
      const remMs = statusEffects.getBarrelRemainingMs(i);
      if (remMs > 0) {
        chip.textContent = `B${i + 1} JAM ${(remMs / 1000).toFixed(1)}s`;
        chip.style.display = 'inline-block';
      } else {
        chip.style.display = 'none';
      }
    }

    const rotRemMs = statusEffects.getRotationRemainingMs();
    if (rotRemMs > 0) {
      this.rotChipEl.textContent = `ROT LOCK ${(rotRemMs / 1000).toFixed(1)}s`;
      this.rotChipEl.style.display = 'inline-block';
    } else {
      this.rotChipEl.style.display = 'none';
    }

    const disRemMs = statusEffects.getBulletDisruptionRemainingMs();
    if (disRemMs > 0) {
      this.disruptChipEl.textContent = `DISRUPT ${(disRemMs / 1000).toFixed(1)}s`;
      this.disruptChipEl.style.display = 'inline-block';
    } else {
      this.disruptChipEl.style.display = 'none';
    }
  }

  /**
   * Checks whether a pointer click landed on an interactive HUD button.
   * (Handled natively by stopPropagation too, kept as an extra safeguard.)
   */
  isEventFromHudControl(event) {
    if (!event || !event.target) return false;
    return Boolean(event.target.closest && event.target.closest('.hud-btn, .touch-btn, .gameover-overlay'));
  }

  destroy() {
    this.hideStageNotification();
    this.root.remove();
    this.stageBanner.remove();
  }
}
