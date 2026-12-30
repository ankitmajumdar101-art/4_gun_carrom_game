import { RESPONSIVE_CONFIG } from '../config/ResponsiveConfig.js';
import { hasTouchCapability } from '../utils/DeviceDetector.js';

const ICON_ROTATE_CCW = `<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
const ICON_ROTATE_CW = `<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>`;
const ICON_FIRE = `<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>`;

/**
 * Multi-touch gameplay controls overlay (Anticlockwise, Clockwise, Fire).
 * Tracks pointerId sets independently so releasing one finger never interrupts
 * another active control, and cleans up safely on cancel/leave/blur/orientation change.
 */
export class TouchControls {
  /**
   * @param {HTMLElement} overlayRoot
   * @param {{
   *   onFireTap?: () => void,
   *   onInteraction?: () => void,
   * }} callbacks
   */
  constructor(overlayRoot, callbacks = {}) {
    this.overlayRoot = overlayRoot;
    this.onFireTap = callbacks.onFireTap ?? (() => {});
    this.onInteraction = callbacks.onInteraction ?? (() => {});

    this.leftPointers = new Set();
    this.rightPointers = new Set();
    this.firePointers = new Set();
    this.isRotationLocked = false;
    this.isDestroyed = false;

    this.visible = this.loadInitialVisibility();

    this.root = document.createElement('div');
    this.root.className = 'touch-controls';
    this.root.setAttribute('aria-label', 'Touchscreen controls');

    const leftCluster = document.createElement('div');
    leftCluster.className = 'touch-left-cluster';

    this.ccwBtn = document.createElement('button');
    this.ccwBtn.type = 'button';
    this.ccwBtn.className = 'touch-btn rotate';
    this.ccwBtn.setAttribute('aria-label', 'Rotate anticlockwise');
    this.ccwBtn.innerHTML = ICON_ROTATE_CCW;

    this.cwBtn = document.createElement('button');
    this.cwBtn.type = 'button';
    this.cwBtn.className = 'touch-btn rotate';
    this.cwBtn.setAttribute('aria-label', 'Rotate clockwise');
    this.cwBtn.innerHTML = ICON_ROTATE_CW;

    leftCluster.append(this.ccwBtn, this.cwBtn);

    const rightCluster = document.createElement('div');
    rightCluster.className = 'touch-right-cluster';

    this.fireBtn = document.createElement('button');
    this.fireBtn.type = 'button';
    this.fireBtn.className = 'touch-btn fire';
    this.fireBtn.setAttribute('aria-label', 'Fire weapon');
    this.fireBtn.innerHTML = `${ICON_FIRE}<span>FIRE</span>`;

    rightCluster.appendChild(this.fireBtn);
    this.root.append(leftCluster, rightCluster);
    this.overlayRoot.appendChild(this.root);

    this.bindButton(this.ccwBtn, this.leftPointers, 'rotate');
    this.bindButton(this.cwBtn, this.rightPointers, 'rotate');
    this.bindButton(this.fireBtn, this.firePointers, 'fire');

    this.handleClearAll = () => this.clearAllPointers();
    this.handleVisibility = () => {
      if (document.hidden) {
        this.clearAllPointers();
      }
    };
    window.addEventListener('blur', this.handleClearAll);
    window.addEventListener('orientationchange', this.handleClearAll);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.applyVisibility();
  }

  loadInitialVisibility() {
    const key = RESPONSIVE_CONFIG.touchControls.storageKeyVisible;
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // Ignore storage access errors.
    }
    return hasTouchCapability();
  }

  saveVisibility(visible) {
    try {
      window.localStorage.setItem(
        RESPONSIVE_CONFIG.touchControls.storageKeyVisible,
        String(Boolean(visible))
      );
    } catch {
      // Ignore storage access errors.
    }
  }

  isVisible() {
    return this.visible;
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.saveVisibility(this.visible);
    if (!this.visible) {
      this.clearAllPointers();
    }
    this.applyVisibility();
  }

  toggleVisibility() {
    this.setVisible(!this.visible);
    return this.visible;
  }

  applyVisibility() {
    this.root.classList.toggle('enabled', this.visible);
    this.overlayRoot.classList.toggle('touch-active', this.visible);
  }

  bindButton(btn, pointerSet, kind) {
    const onDown = (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.onInteraction();

      if (btn.setPointerCapture) {
        try {
          btn.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture failures on older browsers.
        }
      }

      const wasEmpty = pointerSet.size === 0;
      pointerSet.add(event.pointerId);
      btn.classList.add('pressed');

      if (kind === 'fire' && wasEmpty) {
        // Immediate volley on tap; hold repeat is driven in GameScene.update using effective cooldown.
        this.onFireTap();
      }
    };

    const onUp = (event) => {
      event.preventDefault();
      event.stopPropagation();
      pointerSet.delete(event.pointerId);
      if (pointerSet.size === 0) {
        btn.classList.remove('pressed');
      }
    };

    const onContext = (event) => {
      event.preventDefault();
    };

    btn.addEventListener('pointerdown', onDown);
    btn.addEventListener('pointerup', onUp);
    btn.addEventListener('pointercancel', onUp);
    btn.addEventListener('lostpointercapture', onUp);
    btn.addEventListener('pointerleave', (event) => {
      // Only release if pointer is not actively captured by this button.
      if (event.buttons === 0) {
        onUp(event);
      }
    });
    btn.addEventListener('contextmenu', onContext);
  }

  /**
   * Returns net touch rotation direction: -1 (CCW), 0 (idle/cancel), or +1 (CW).
   * Holding both buttons cancels cleanly to 0.
   * @returns {-1 | 0 | 1}
   */
  getRotationDirection() {
    if (!this.visible || this.isRotationLocked) {
      return 0;
    }
    const left = this.leftPointers.size > 0;
    const right = this.rightPointers.size > 0;
    if (left && right) {
      return 0;
    }
    if (right) return 1;
    if (left) return -1;
    return 0;
  }

  /**
   * Returns true while the Fire button is actively held down by any touch pointer.
   */
  isFireHeld() {
    return this.visible && this.firePointers.size > 0;
  }

  /**
   * Visually dims rotation buttons when the ROT LOCK debuff is active.
   * @param {boolean} locked
   */
  setRotationLocked(locked) {
    const isLocked = Boolean(locked);
    if (isLocked === this.isRotationLocked) {
      return;
    }
    this.isRotationLocked = isLocked;
    this.ccwBtn.classList.toggle('disabled', isLocked);
    this.cwBtn.classList.toggle('disabled', isLocked);
  }

  clearAllPointers() {
    this.leftPointers.clear();
    this.rightPointers.clear();
    this.firePointers.clear();
    this.ccwBtn.classList.remove('pressed');
    this.cwBtn.classList.remove('pressed');
    this.fireBtn.classList.remove('pressed');
  }

  destroy() {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.clearAllPointers();
    window.removeEventListener('blur', this.handleClearAll);
    window.removeEventListener('orientationchange', this.handleClearAll);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.root.remove();
  }
}
