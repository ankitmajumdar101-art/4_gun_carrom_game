import { POWER_UP_SPAWN_CONFIG } from '../config/PowerUpConfig.js';

/**
 * Responsive DOM-based ACTIVE POWER-UPS HUD section + acquisition banner.
 * Automatically repositions above mobile touch controls via CSS when touch is enabled.
 */
export class PowerUpHUD {
  /**
   * @param {HTMLElement} overlayRoot
   */
  constructor(overlayRoot) {
    this.overlayRoot = overlayRoot;
    this.bannerTimer = null;

    this.panel = document.createElement('div');
    this.panel.className = 'powerup-panel';
    this.panel.style.display = 'none';

    this.title = document.createElement('div');
    this.title.className = 'powerup-title';
    this.title.textContent = 'ACTIVE POWER-UPS';
    this.panel.appendChild(this.title);

    // Pre-allocate 5 reusable power-up card elements (no per-frame DOM churn).
    this.cards = [];
    for (let i = 0; i < 5; i += 1) {
      const card = document.createElement('div');
      card.className = 'powerup-card';
      card.style.display = 'none';

      const icon = document.createElement('span');
      icon.className = 'powerup-icon';

      const body = document.createElement('div');
      body.className = 'powerup-body';

      const head = document.createElement('div');
      head.className = 'powerup-head';
      const label = document.createElement('span');
      const time = document.createElement('span');
      time.className = 'powerup-time';
      head.append(label, time);

      const track = document.createElement('div');
      track.className = 'powerup-track';
      const fill = document.createElement('div');
      fill.className = 'powerup-fill';
      track.appendChild(fill);

      body.append(head, track);
      card.append(icon, body);
      this.panel.appendChild(card);

      this.cards.push({ card, icon, label, time, fill });
    }

    this.banner = document.createElement('div');
    this.banner.className = 'banner-slot power-banner';

    this.overlayRoot.append(this.panel, this.banner);
  }

  /**
   * @param {import('../systems/PowerUpSystem.js').PowerUpSystem} powerUpSystem
   */
  update(powerUpSystem) {
    const active = powerUpSystem ? powerUpSystem.getActiveTimedPowers() : [];
    this.panel.style.display = active.length > 0 ? 'flex' : 'none';

    for (let i = 0; i < this.cards.length; i += 1) {
      const slot = this.cards[i];
      if (i >= active.length) {
        slot.card.style.display = 'none';
        continue;
      }

      const item = active[i];
      slot.card.style.display = 'flex';
      slot.card.style.setProperty('--accent', item.color);
      slot.icon.textContent = item.iconText;
      slot.label.textContent = item.label;
      slot.time.textContent = `${Math.ceil(item.remainingMs / 1000)}s`;
      slot.fill.style.width = `${Math.max(2, Math.round(item.ratio * 100))}%`;
    }
  }

  showNotification(message, accentColor) {
    if (this.bannerTimer) {
      window.clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    this.banner.textContent = message;
    this.banner.style.setProperty('--accent', accentColor);
    this.banner.classList.add('visible');

    this.bannerTimer = window.setTimeout(() => {
      this.banner.classList.remove('visible');
      this.bannerTimer = null;
    }, POWER_UP_SPAWN_CONFIG.notificationDurationMs);
  }

  hideNotification() {
    if (this.bannerTimer) {
      window.clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    this.banner.classList.remove('visible');
  }

  destroy() {
    this.hideNotification();
    this.panel.remove();
    this.banner.remove();
  }
}
