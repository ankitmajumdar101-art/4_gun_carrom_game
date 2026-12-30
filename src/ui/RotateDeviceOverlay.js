const ICON_ROTATE_PHONE = `
<svg class="rotate-phone-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="20" y="8" width="24" height="48" rx="4" ry="4" fill="rgba(14,165,233,0.12)" stroke="#38bdf8"/>
  <line x1="28" y1="49" x2="36" y2="49" stroke="#7dd3fc"/>
  <line x1="29" y1="14" x2="35" y2="14" stroke="#7dd3fc"/>
  <path class="rotate-arrow" d="M12 24 A20 20 0 0 1 24 10" stroke="#fbbf24" stroke-width="2.4"/>
  <polyline points="19 8 24 10 21 15" stroke="#fbbf24" stroke-width="2.4"/>
</svg>`;

/**
 * Full-viewport overlay displayed ONLY on smartphones and tablets rotated
 * horizontally. Safely pauses active gameplay without losing progress until
 * the player returns the device to portrait (vertical) orientation.
 */
export class RotateDeviceOverlay {
  /**
   * @param {HTMLElement} overlayRoot
   */
  constructor(overlayRoot) {
    this.overlayRoot = overlayRoot;
    this.visible = false;

    this.root = document.createElement('div');
    this.root.className = 'rotate-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Rotate your device to portrait orientation');

    const card = document.createElement('div');
    card.className = 'rotate-card';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'rotate-icon-wrap';
    iconWrap.innerHTML = ICON_ROTATE_PHONE;

    const title = document.createElement('h2');
    title.className = 'rotate-title';
    title.textContent = 'ROTATE YOUR DEVICE';

    const message = document.createElement('p');
    message.className = 'rotate-message';
    message.textContent = 'Please hold your device vertically to continue playing.';

    const hint = document.createElement('div');
    hint.className = 'rotate-paused-badge';
    hint.textContent = 'GAME PAUSED';

    card.append(iconWrap, title, message, hint);
    this.root.appendChild(card);

    // Swallow all touch/pointer events behind the overlay while visible.
    const blockEvent = (e) => {
      if (this.visible) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    this.root.addEventListener('pointerdown', blockEvent);
    this.root.addEventListener('touchstart', blockEvent, { passive: false });

    this.overlayRoot.appendChild(this.root);
  }

  setVisible(visible) {
    const next = Boolean(visible);
    if (next === this.visible) {
      return;
    }
    this.visible = next;
    this.root.classList.toggle('visible', this.visible);
  }

  isVisible() {
    return this.visible;
  }

  destroy() {
    this.root.remove();
  }
}
