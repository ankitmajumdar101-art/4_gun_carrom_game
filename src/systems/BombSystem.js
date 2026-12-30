import { BOMB_CONFIGS, BOMB_POOL_CONFIG, BOMB_TYPES } from '../config/BombConfig.js';
import { EnemyBomb } from '../entities/EnemyBomb.js';
import { isPointOutsideMargin } from '../utils/MathUtils.js';

/**
 * Generates distinct procedural textures for all four specialized bomb types,
 * pools EnemyBomb objects, handles straight-line spawning, and recycles expired bombs.
 */
export class BombSystem {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} viewportBounds
   */
  constructor(scene, viewportBounds) {
    this.scene = scene;
    this.viewportBounds = viewportBounds;
    this.isEnabled = true;

    this.createBombTextures();

    const defaultTexture = BOMB_CONFIGS[BOMB_TYPES.BARREL_JAM].textureKey;
    this.group = scene.physics.add.group({
      classType: EnemyBomb,
      maxSize: BOMB_POOL_CONFIG.maxSize,
      runChildUpdate: false,
    });

    for (let i = 0; i < BOMB_POOL_CONFIG.initialSize; i += 1) {
      const bomb = new EnemyBomb(scene, -200, -200, defaultTexture);
      this.group.add(bomb, true);
      bomb.deactivate();
    }
  }

  /**
   * Creates four visually distinct bomb shapes/symbols so players can identify
   * each bomb category at a glance without relying solely on color.
   */
  createBombTextures() {
    this.createBarrelJamTexture(BOMB_CONFIGS[BOMB_TYPES.BARREL_JAM]);
    this.createRotationDisableTexture(BOMB_CONFIGS[BOMB_TYPES.ROTATION_DISABLE]);
    this.createBulletDisruptionTexture(BOMB_CONFIGS[BOMB_TYPES.BULLET_DISRUPTION]);
    this.createHealthDamageTexture(BOMB_CONFIGS[BOMB_TYPES.HEALTH_DAMAGE]);
  }

  /**
   * Yellow hexagonal clamp/hazard bomb with bold dark X mark.
   */
  createBarrelJamTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) {
      return;
    }

    const size = 28;
    const cx = size / 2;
    const cy = size / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    g.fillStyle(cfg.colors.outer, 0.3);
    g.fillCircle(cx, cy, 13);

    // Hexagonal industrial casing
    g.fillStyle(cfg.colors.body, 1);
    g.lineStyle(2, cfg.colors.accent, 1);
    g.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i;
      const px = cx + Math.cos(a) * 9.5;
      const py = cy + Math.sin(a) * 9.5;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Bold 'X' jam symbol
    g.lineStyle(2.5, cfg.colors.accent, 1);
    g.beginPath();
    g.moveTo(cx - 4, cy - 4);
    g.lineTo(cx + 4, cy + 4);
    g.moveTo(cx + 4, cy - 4);
    g.lineTo(cx - 4, cy + 4);
    g.strokePath();

    g.generateTexture(cfg.textureKey, size, size);
    g.destroy();
  }

  /**
   * Electric blue circular EMP / lock orb with cross-ring notch icon.
   */
  createRotationDisableTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) {
      return;
    }

    const size = 30;
    const cx = size / 2;
    const cy = size / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    g.fillStyle(cfg.colors.outer, 0.32);
    g.fillCircle(cx, cy, 14);

    // Outer energy ring
    g.fillStyle(cfg.colors.accent, 1);
    g.fillCircle(cx, cy, 10);
    g.lineStyle(2.2, cfg.colors.body, 1);
    g.strokeCircle(cx, cy, 10);

    // Four lock prongs
    g.fillStyle(cfg.colors.core, 1);
    g.fillRect(cx - 1.5, cy - 12, 3, 4);
    g.fillRect(cx - 1.5, cy + 8, 3, 4);
    g.fillRect(cx - 12, cy - 1.5, 4, 3);
    g.fillRect(cx + 8, cy - 1.5, 4, 3);

    // Bright core ring
    g.lineStyle(2, cfg.colors.core, 0.95);
    g.strokeCircle(cx, cy, 4.5);

    g.generateTexture(cfg.textureKey, size, size);
    g.destroy();
  }

  /**
   * Purple diamond-shaped plasma disruption mine with inner zigzag wave symbol.
   */
  createBulletDisruptionTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) {
      return;
    }

    const size = 30;
    const cx = size / 2;
    const cy = size / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    g.fillStyle(cfg.colors.outer, 0.35);
    g.fillCircle(cx, cy, 14);

    // Diamond crystal hull
    g.fillStyle(cfg.colors.body, 1);
    g.lineStyle(2, cfg.colors.accent, 1);
    g.beginPath();
    g.moveTo(cx, cy - 11);
    g.lineTo(cx + 11, cy);
    g.lineTo(cx, cy + 11);
    g.lineTo(cx - 11, cy);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Zigzag icon
    g.lineStyle(2, cfg.colors.core, 1);
    g.beginPath();
    g.moveTo(cx - 6, cy + 1);
    g.lineTo(cx - 2.5, cy - 3.5);
    g.lineTo(cx + 2, cy + 3.5);
    g.lineTo(cx + 6, cy - 1);
    g.strokePath();

    g.generateTexture(cfg.textureKey, size, size);
    g.destroy();
  }

  /**
   * Heavy crimson torpedo/warhead bomb with dark armor fins and glowing core.
   */
  createHealthDamageTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) {
      return;
    }

    const size = 38;
    const cx = size / 2;
    const cy = size / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Strong outer red danger halo
    g.fillStyle(cfg.colors.body, 0.28);
    g.fillCircle(cx, cy, 17);

    // Rear fins
    g.fillStyle(cfg.colors.accent, 1);
    g.beginPath();
    g.moveTo(cx - 8, cy);
    g.lineTo(cx - 16, cy - 9);
    g.lineTo(cx - 12, cy - 9);
    g.lineTo(cx - 4, cy);
    g.lineTo(cx - 12, cy + 9);
    g.lineTo(cx - 16, cy + 9);
    g.closePath();
    g.fillPath();

    // Thick armored warhead body (pointing +X)
    g.fillStyle(cfg.colors.outer, 1);
    g.fillEllipse(cx, cy, 24, 18);
    g.lineStyle(2, cfg.colors.body, 1);
    g.strokeEllipse(cx, cy, 24, 18);

    // Hazard stripe band
    g.fillStyle(cfg.colors.accent, 0.9);
    g.fillRect(cx - 5, cy - 8, 5, 16);

    // Hot yellow nose warning dot
    g.fillStyle(cfg.colors.core, 1);
    g.fillCircle(cx + 6, cy, 3.8);

    g.generateTexture(cfg.textureKey, size, size);
    g.destroy();
  }

  /**
   * Launches a specialized bomb from (x, y) toward (targetX, targetY).
   * @param {string} bombType
   * @param {number} x
   * @param {number} y
   * @param {number} targetX
   * @param {number} targetY
   * @param {number} [speedMultiplier=1]
   * @returns {EnemyBomb | null}
   */
  spawnBomb(bombType, x, y, targetX, targetY, speedMultiplier = 1) {
    if (!this.isEnabled) {
      return null;
    }

    const cfg = BOMB_CONFIGS[bombType];
    if (!cfg) {
      return null;
    }

    const bomb = this.group.get(x, y, cfg.textureKey);
    if (!bomb) {
      return null;
    }

    bomb.launch(x, y, targetX, targetY, cfg);
    if (speedMultiplier !== 1) {
      bomb.applySpeedMultiplier(speedMultiplier);
    }
    return bomb;
  }

  /**
   * Updates active bomb lifetimes, animations, and off-screen cleanup.
   * @param {number} deltaMs
   * @param {number} [speedMultiplier=1]
   */
  update(deltaMs, speedMultiplier = 1) {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const bomb = children[i];
      if (!bomb.active) {
        continue;
      }

      const expired = bomb.updateBomb(deltaMs, speedMultiplier);
      if (
        expired ||
        isPointOutsideMargin(bomb.x, bomb.y, this.viewportBounds, BOMB_POOL_CONFIG.cleanupMargin)
      ) {
        bomb.consume();
      }
    }
  }

  /**
   * Enables or disables launching new bombs (used for Game Over).
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
  }

  /**
   * Immediately deactivates all active bombs (used on Game Over / Restart).
   */
  clearAll() {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const bomb = children[i];
      if (bomb.active || bomb.visible) {
        bomb.deactivate();
      }
    }
  }

  /**
   * @returns {Phaser.Physics.Arcade.Group}
   */
  getGroup() {
    return this.group;
  }

  /**
   * @returns {number}
   */
  getActiveCount() {
    return this.group.countActive(true);
  }

  destroy() {
    this.group.clear(true, true);
  }
}
