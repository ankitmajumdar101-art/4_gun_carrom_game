import { GAME_CONFIG } from '../config/gameConfig.js';
import { EnemyAircraft } from '../entities/EnemyAircraft.js';
import {
  isPointInsideBounds,
  isPointOutsideMargin,
  randomInt,
  randomRange,
} from '../utils/MathUtils.js';

const ENEMY_TEXTURE_KEY = 'enemy_aircraft';

/**
 * Spawns, updates, pools, and recycles enemy fighter aircraft.
 * Aircraft enter from outside the viewport, travel across varied straight,
 * diagonal, and curved flight paths unrestricted by the bullet boundary,
 * and are recycled beyond the extended off-screen cleanup margin.
 */
export class EnemySpawner {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} viewportBounds
   */
  constructor(scene, viewportBounds) {
    this.scene = scene;
    this.viewportBounds = viewportBounds;
    this.cfg = GAME_CONFIG.enemies;

    // Trigger the first enemy promptly so gameplay starts lively, then follow spawnIntervalMs.
    this.spawnTimerMs = this.cfg.spawnIntervalMs - 250;

    this.createEnemyTexture();

    this.group = scene.physics.add.group({
      classType: EnemyAircraft,
      maxSize: this.cfg.maxPoolSize,
      runChildUpdate: false,
    });

    // Pre-allocate aircraft pool to avoid allocations during gameplay.
    for (let i = 0; i < this.cfg.poolSize; i += 1) {
      const enemy = new EnemyAircraft(scene, -200, -200, ENEMY_TEXTURE_KEY);
      this.group.add(enemy, true);
      enemy.deactivate();
    }
  }

  /**
   * Generates a contrasting red top-down fighter jet texture facing +X (right).
   */
  createEnemyTexture() {
    if (this.scene.textures.exists(ENEMY_TEXTURE_KEY)) {
      return;
    }

    const { colors } = this.cfg;
    const width = 56;
    const height = 48;
    const cx = width / 2;
    const cy = height / 2;

    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Engine exhaust glow behind tail
    g.fillStyle(colors.thrusterOuter, 0.7);
    g.fillEllipse(cx - 21, cy, 12, 8);
    g.fillStyle(colors.thrusterInner, 0.95);
    g.fillEllipse(cx - 19, cy, 7, 4);

    // Swept main wings
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    g.moveTo(cx + 6, cy);
    g.lineTo(cx - 9, cy - 20);
    g.lineTo(cx - 15, cy - 18);
    g.lineTo(cx - 11, cy - 4);
    g.lineTo(cx - 11, cy + 4);
    g.lineTo(cx - 15, cy + 18);
    g.lineTo(cx - 9, cy + 20);
    g.closePath();
    g.fillPath();

    // Bright red upper wing edge highlights
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 5, cy - 2);
    g.lineTo(cx - 8, cy - 19);
    g.lineTo(cx - 12, cy - 17);
    g.lineTo(cx - 6, cy - 3);
    g.closePath();
    g.fillPath();

    g.beginPath();
    g.moveTo(cx + 5, cy + 2);
    g.lineTo(cx - 8, cy + 19);
    g.lineTo(cx - 12, cy + 17);
    g.lineTo(cx - 6, cy + 3);
    g.closePath();
    g.fillPath();

    // Wing identification stripes
    g.fillStyle(colors.wingStripe, 0.85);
    g.fillRect(cx - 9, cy - 15, 3, 6);
    g.fillRect(cx - 9, cy + 9, 3, 6);

    // Rear tail stabilizers
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    g.moveTo(cx - 11, cy);
    g.lineTo(cx - 21, cy - 10);
    g.lineTo(cx - 22, cy - 6);
    g.lineTo(cx - 17, cy);
    g.lineTo(cx - 22, cy + 6);
    g.lineTo(cx - 21, cy + 10);
    g.closePath();
    g.fillPath();

    // Central fuselage
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 22, cy);
    g.lineTo(cx + 10, cy - 6);
    g.lineTo(cx - 15, cy - 5);
    g.lineTo(cx - 19, cy - 3);
    g.lineTo(cx - 19, cy + 3);
    g.lineTo(cx - 15, cy + 5);
    g.lineTo(cx + 10, cy + 6);
    g.closePath();
    g.fillPath();

    // Fuselage specular ridge
    g.lineStyle(1.5, colors.hullHighlight, 0.75);
    g.beginPath();
    g.moveTo(cx + 20, cy);
    g.lineTo(cx - 16, cy);
    g.strokePath();

    // Cockpit canopy
    g.fillStyle(colors.cockpit, 1);
    g.fillEllipse(cx + 6, cy, 13, 6);
    g.fillStyle(colors.cockpitGloss, 0.7);
    g.fillEllipse(cx + 8, cy - 1, 5, 2);

    // Crisp outline around nose for high contrast on dark grid
    g.lineStyle(1, colors.hullHighlight, 0.65);
    g.beginPath();
    g.moveTo(cx + 22, cy);
    g.lineTo(cx + 10, cy - 6);
    g.moveTo(cx + 22, cy);
    g.lineTo(cx + 10, cy + 6);
    g.strokePath();

    g.generateTexture(ENEMY_TEXTURE_KEY, width, height);
    g.destroy();
  }

  /**
   * Selects a flight path type based on configured weights.
   * @returns {'straight' | 'diagonal' | 'curved'}
   */
  pickPathType() {
    const { straight, diagonal } = this.cfg.pathWeights;
    const roll = Math.random();
    if (roll < straight) {
      return 'straight';
    }
    if (roll < straight + diagonal) {
      return 'diagonal';
    }
    return 'curved';
  }

  /**
   * Builds randomized off-screen spawn point and flight vector crossing varied regions
   * of the battlefield without always aiming toward the central turret.
   * @param {'straight' | 'diagonal' | 'curved'} pathType
   */
  createFlightPlan(pathType) {
    const { width, height } = this.viewportBounds;
    const m = this.cfg.spawnMargin;

    let spawnX = 0;
    let spawnY = 0;
    let targetX = 0;
    let targetY = 0;

    if (pathType === 'diagonal') {
      // Spawn near one side of an edge and fly toward the opposite side/quadrant.
      const fromCorner = randomInt(0, 3);
      if (fromCorner === 0) {
        // Top-left -> bottom-right band
        spawnX = Math.random() < 0.5 ? -m : randomRange(40, width * 0.35);
        spawnY = spawnX < 0 ? randomRange(40, height * 0.35) : -m;
        targetX = randomRange(width * 0.62, width - 40);
        targetY = randomRange(height * 0.58, height - 40);
      } else if (fromCorner === 1) {
        // Top-right -> bottom-left band
        spawnX = Math.random() < 0.5 ? width + m : randomRange(width * 0.65, width - 40);
        spawnY = spawnX > width ? randomRange(40, height * 0.35) : -m;
        targetX = randomRange(40, width * 0.38);
        targetY = randomRange(height * 0.58, height - 40);
      } else if (fromCorner === 2) {
        // Bottom-right -> top-left band
        spawnX = Math.random() < 0.5 ? width + m : randomRange(width * 0.65, width - 40);
        spawnY = spawnX > width ? randomRange(height * 0.65, height - 40) : height + m;
        targetX = randomRange(40, width * 0.38);
        targetY = randomRange(40, height * 0.42);
      } else {
        // Bottom-left -> top-right band
        spawnX = Math.random() < 0.5 ? -m : randomRange(40, width * 0.35);
        spawnY = spawnX < 0 ? randomRange(height * 0.65, height - 40) : height + m;
        targetX = randomRange(width * 0.62, width - 40);
        targetY = randomRange(40, height * 0.42);
      }
    } else {
      // Straight or gently curved paths entering from any edge and crossing varied lanes.
      const edge = randomInt(0, 3);
      const horizontalBias = randomRange(0.15, 0.85);
      const verticalBias = randomRange(0.15, 0.85);

      if (edge === 0) {
        // From Top
        spawnX = width * horizontalBias;
        spawnY = -m;
        targetX = width * randomRange(0.12, 0.88);
        targetY = height * randomRange(0.55, 0.9);
      } else if (edge === 1) {
        // From Right
        spawnX = width + m;
        spawnY = height * verticalBias;
        targetX = width * randomRange(0.1, 0.45);
        targetY = height * randomRange(0.12, 0.88);
      } else if (edge === 2) {
        // From Bottom
        spawnX = width * horizontalBias;
        spawnY = height + m;
        targetX = width * randomRange(0.12, 0.88);
        targetY = height * randomRange(0.1, 0.45);
      } else {
        // From Left
        spawnX = -m;
        spawnY = height * verticalBias;
        targetX = width * randomRange(0.55, 0.9);
        targetY = height * randomRange(0.12, 0.88);
      }
    }

    const dx = targetX - spawnX;
    const dy = targetY - spawnY;
    const length = Math.hypot(dx, dy) || 1;
    const dirX = dx / length;
    const dirY = dy / length;
    const speed = randomRange(this.cfg.minSpeed, this.cfg.maxSpeed);

    const plan = {
      x: spawnX,
      y: spawnY,
      dirX,
      dirY,
      speed,
      pathType,
      curveAmplitude: 0,
      curveFrequency: 0,
      curvePhase: 0,
    };

    if (pathType === 'curved') {
      plan.curveAmplitude = randomRange(
        this.cfg.curveAmplitudeMin,
        this.cfg.curveAmplitudeMax
      );
      plan.curveFrequency = randomRange(
        this.cfg.curveFrequencyMin,
        this.cfg.curveFrequencyMax
      );
      plan.curvePhase = randomRange(0, Math.PI * 2);
    }

    return plan;
  }

  /**
   * Attempts to spawn a single aircraft if active count is below maxActive.
   */
  spawnAircraft() {
    if (this.getActiveCount() >= this.cfg.maxActive) {
      return;
    }

    const pathType = this.pickPathType();
    const plan = this.createFlightPlan(pathType);
    const enemy = this.group.get(plan.x, plan.y, ENEMY_TEXTURE_KEY);
    if (enemy) {
      enemy.spawn(plan);
    }
  }

  /**
   * Advances spawn timer, updates all active aircraft paths, and cleans up off-screen ones.
   * @param {number} deltaMs Frame delta time in milliseconds.
   */
  update(deltaMs) {
    const deltaSec = deltaMs / 1000;

    this.spawnTimerMs += deltaMs;
    if (this.spawnTimerMs >= this.cfg.spawnIntervalMs) {
      this.spawnTimerMs -= this.cfg.spawnIntervalMs;
      this.spawnAircraft();
    }

    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const enemy = children[i];
      if (!enemy.active) {
        continue;
      }

      enemy.updateFlight(deltaSec);

      if (!enemy.hasEnteredViewport && isPointInsideBounds(enemy.x, enemy.y, this.viewportBounds)) {
        enemy.hasEnteredViewport = true;
      }

      const beyondCleanupArea = isPointOutsideMargin(
        enemy.x,
        enemy.y,
        this.viewportBounds,
        this.cfg.cleanupMargin
      );

      if (beyondCleanupArea && (enemy.hasEnteredViewport || enemy.elapsedSec > 18)) {
        enemy.deactivate();
      }
    }
  }

  /**
   * Returns the Phaser physics group for collision/overlap registration.
   * @returns {Phaser.Physics.Arcade.Group}
   */
  getGroup() {
    return this.group;
  }

  /**
   * Returns the number of currently active enemy aircraft.
   * @returns {number}
   */
  getActiveCount() {
    return this.group.countActive(true);
  }

  /**
   * Destroys the enemy pool cleanly.
   */
  destroy() {
    this.group.clear(true, true);
  }
}
