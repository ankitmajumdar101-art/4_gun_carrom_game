import { GAME_CONFIG } from '../config/gameConfig.js';

const ROTATION_KEYS = new Set([
  'ArrowRight',
  'ArrowLeft',
  'ArrowUp',
  'ArrowDown',
]);

/**
 * Manages keyboard, mouse wheel, and mouse button inputs for the turret.
 * Ensures clean listener teardown, prevents browser scrolling/context menus
 * while interacting with the game, enforces single-volley press handling,
 * and discards (never queues) rotation input while rotation is disabled.
 */
export class InputSystem {
  /**
   * @param {Phaser.Scene} scene
   * @param {{
   *   onFireRequested?: () => void,
   *   isRotationDisabled?: () => boolean,
   *   isInputEnabled?: () => boolean,
   * }} callbacks
   */
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.canvas = scene.game.canvas;
    this.onFireRequested = callbacks.onFireRequested ?? (() => {});
    this.isRotationDisabled = callbacks.isRotationDisabled ?? (() => false);
    this.isInputEnabled = callbacks.isInputEnabled ?? (() => true);
    this.shouldIgnorePointerDown = callbacks.shouldIgnorePointerDown ?? (() => false);
    this.getTouchRotationDir = callbacks.getTouchRotationDir ?? (() => 0);

    this.cfg = GAME_CONFIG.turret;
    this.heldKeys = new Set();
    this.pendingWheelDeg = 0;
    this.isDestroyed = false;

    // Bind handlers once so removeEventListener cleanly detaches the exact refs.
    this.handleKeyDown = this.onKeyDown.bind(this);
    this.handleKeyUp = this.onKeyUp.bind(this);
    this.handleWheel = this.onWheel.bind(this);
    this.handleMouseDown = this.onMouseDown.bind(this);
    this.handleContextMenu = this.onContextMenu.bind(this);
    this.handleWindowBlur = this.onWindowBlur.bind(this);

    this.attachListeners();
  }

  attachListeners() {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);

    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  /**
   * @param {KeyboardEvent} event
   */
  onKeyDown(event) {
    if (ROTATION_KEYS.has(event.code)) {
      event.preventDefault();
      this.heldKeys.add(event.code);
      return;
    }

    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      event.preventDefault();
      if (!event.repeat && this.isInputEnabled()) {
        this.onFireRequested();
      }
    }
  }

  /**
   * @param {KeyboardEvent} event
   */
  onKeyUp(event) {
    if (ROTATION_KEYS.has(event.code)) {
      this.heldKeys.delete(event.code);
    }
  }

  /**
   * @param {WheelEvent} event
   */
  onWheel(event) {
    event.preventDefault();
    if (!this.isInputEnabled() || this.isRotationDisabled()) {
      this.pendingWheelDeg = 0;
      return;
    }

    if (event.deltaY === 0) {
      return;
    }

    const direction = event.deltaY < 0 ? 1 : -1;
    this.pendingWheelDeg += direction * this.cfg.mouseWheelRotationStepDeg;
  }

  /**
   * Converts a browser mouse event to logical 1280x720 canvas coordinates.
   * @param {MouseEvent} event
   * @returns {{ x: number, y: number }}
   */
  clientToGameCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? GAME_CONFIG.width / rect.width : 1;
    const scaleY = rect.height > 0 ? GAME_CONFIG.height / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  /**
   * Handles left or right mouse button click to trigger a single firing volley.
   * Ignores clicks landing on interactive HUD buttons (e.g. Mute/Unmute).
   * @param {MouseEvent} event
   */
  onMouseDown(event) {
    if (event.button === 0 || event.button === 2) {
      const coords = this.clientToGameCoords(event);
      if (this.shouldIgnorePointerDown(coords.x, coords.y, event)) {
        event.preventDefault();
        return;
      }

      event.preventDefault();
      if (this.isInputEnabled()) {
        this.onFireRequested();
      }
    }
  }

  /**
   * Suppresses the browser's default right-click context menu over the canvas.
   * @param {MouseEvent} event
   */
  onContextMenu(event) {
    event.preventDefault();
  }

  /**
   * Clears held keys and queued wheel rotation on blur to avoid stuck inputs.
   */
  onWindowBlur() {
    this.heldKeys.clear();
    this.pendingWheelDeg = 0;
  }

  /**
   * Clears held keys and queued wheel rotation (used on blur / orientation change).
   */
  clearHeldInputs() {
    this.heldKeys.clear();
    this.pendingWheelDeg = 0;
  }

  /**
   * Resets transient wheel input buffers (e.g. on restart).
   */
  reset() {
    this.pendingWheelDeg = 0;
  }

  /**
   * Computes turret rotation delta (degrees) combining keyboard, touch buttons,
   * and smoothed mouse wheel increments.
   * Strictly returns 0 and discards queued wheel inputs while disabled or Game Over.
   * @param {number} deltaSec Frame delta time in seconds.
   * @returns {number}
   */
  consumeRotationDeltaDeg(deltaSec) {
    if (!this.isInputEnabled() || this.isRotationDisabled()) {
      this.pendingWheelDeg = 0;
      return 0;
    }

    let keyDir = 0;
    if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('ArrowUp')) {
      keyDir += 1;
    }
    if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('ArrowDown')) {
      keyDir -= 1;
    }

    const touchDir = this.getTouchRotationDir();
    const combinedDir = Math.max(-1, Math.min(1, keyDir + touchDir));
    const keyboardDelta = combinedDir * this.cfg.keyboardRotationSpeedDegPerSec * deltaSec;

    let wheelDelta = 0;
    if (Math.abs(this.pendingWheelDeg) > 0.001) {
      const blend = 1 - Math.exp(-this.cfg.wheelSmoothingRate * deltaSec);
      wheelDelta = this.pendingWheelDeg * blend;
      this.pendingWheelDeg -= wheelDelta;
      if (Math.abs(this.pendingWheelDeg) <= 0.01) {
        wheelDelta += this.pendingWheelDeg;
        this.pendingWheelDeg = 0;
      }
    }

    return keyboardDelta + wheelDelta;
  }

  destroy() {
    if (this.isDestroyed) {
      return;
    }
    this.isDestroyed = true;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);

    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);

    this.heldKeys.clear();
    this.pendingWheelDeg = 0;
  }
}
