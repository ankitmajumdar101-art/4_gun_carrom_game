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
 * while interacting with the game, and enforces single-volley press handling.
 */
export class InputSystem {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ onFireRequested: () => void }} callbacks
   */
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.canvas = scene.game.canvas;
    this.onFireRequested = callbacks.onFireRequested ?? (() => {});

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

  /**
   * Registers all DOM listeners safely without duplicates.
   */
  attachListeners() {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);

    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  /**
   * Handles keyboard keydown events.
   * - Arrow keys rotate continuously while held.
   * - Enter triggers a single volley per press (ignores auto-repeat while held).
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
      if (!event.repeat) {
        this.onFireRequested();
      }
    }
  }

  /**
   * Handles keyboard keyup events.
   * @param {KeyboardEvent} event
   */
  onKeyUp(event) {
    if (ROTATION_KEYS.has(event.code)) {
      this.heldKeys.delete(event.code);
    }
  }

  /**
   * Handles mouse wheel rotation increments.
   * Scroll up (deltaY < 0) rotates clockwise; scroll down (deltaY > 0) rotates anticlockwise.
   * @param {WheelEvent} event
   */
  onWheel(event) {
    event.preventDefault();
    if (event.deltaY === 0) {
      return;
    }

    const direction = event.deltaY < 0 ? 1 : -1;
    this.pendingWheelDeg += direction * this.cfg.mouseWheelRotationStepDeg;
  }

  /**
   * Handles left or right mouse button click to trigger a single firing volley.
   * @param {MouseEvent} event
   */
  onMouseDown(event) {
    if (event.button === 0 || event.button === 2) {
      event.preventDefault();
      this.onFireRequested();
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
   * Clears held keys when browser focus is lost to avoid stuck rotation.
   */
  onWindowBlur() {
    this.heldKeys.clear();
  }

  /**
   * Computes total turret rotation delta (in degrees) for the current frame.
   * Combines continuous keyboard rotation and smoothed mouse wheel increments.
   * @param {number} deltaSec Frame delta time in seconds.
   * @returns {number} Degrees to rotate (positive = clockwise).
   */
  consumeRotationDeltaDeg(deltaSec) {
    // Keyboard directional input (clamped to [-1, 1] so simultaneous Right+Up keeps configured speed).
    let keyDir = 0;
    if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('ArrowUp')) {
      keyDir += 1;
    }
    if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('ArrowDown')) {
      keyDir -= 1;
    }

    const keyboardDelta = keyDir * this.cfg.keyboardRotationSpeedDegPerSec * deltaSec;

    // Smoothly apply queued wheel increments while preserving exact total step angles.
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

  /**
   * Detaches all DOM event listeners cleanly.
   */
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
