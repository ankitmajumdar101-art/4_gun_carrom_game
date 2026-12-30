import {
  POWER_UP_SPAWN_CONFIG,
  POWER_UP_TYPES,
  POWER_UP_TYPES_BY_ID,
  pickWeightedPowerUpType,
} from '../config/PowerUpConfig.js';
import { PowerUpAircraft } from '../entities/PowerUpAircraft.js';
import { ensurePowerUpAircraftTextures } from '../utils/AircraftArtwork.js';
import {
  isPointInsideBounds,
  isPointOutsideMargin,
  randomInt,
  randomRange,
} from '../utils/MathUtils.js';

/**
 * Independent spawner for the six rare RGB power-up aircraft.
 * - First eligible spawn at 15s, then randomly every 15–25s.
 * - Max 1 simultaneous power-up aircraft.
 * - Never counts against normal enemy aircraft limits or difficulty progression.
 * - Procedurally generates 6 unique silhouettes + white RGB outline glow layers once.
 */
export class PowerUpSpawner {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} viewportBounds
   */
  constructor(scene, viewportBounds) {
    this.scene = scene;
    this.viewportBounds = viewportBounds;
    this.cfg = POWER_UP_SPAWN_CONFIG;

    this.isSpawningEnabled = true;
    this.nextSpawnCountdownMs = this.cfg.firstEligibleSpawnMs;

    this.createAllTextures();

    const defaultTexture = POWER_UP_TYPES[0].textureKey;
    this.group = scene.physics.add.group({
      classType: PowerUpAircraft,
      maxSize: this.cfg.poolSize,
      runChildUpdate: false,
    });

    for (let i = 0; i < this.cfg.poolSize; i += 1) {
      const aircraft = new PowerUpAircraft(scene, -300, -300, defaultTexture);
      this.group.add(aircraft, true);
      aircraft.deactivate();
    }
  }

  /**
   * Helper that builds both the dark-metallic futuristic body texture and
   * a matching slightly expanded white glow outline texture (for smooth HSV RGB tinting).
   */
  buildAircraftTexturePair(typeCfg, w, h, drawSilhouette) {
    const cx = w / 2;
    const cy = h / 2;

    if (!this.scene.textures.exists(typeCfg.textureKey)) {
      const g = this.scene.make.graphics({ x: 0, y: 0, add: false });
      drawSilhouette(g, cx, cy, {
        bodyFill: 0x111827,
        panelFill: 0x1f2937,
        edgeColor: 0xe2e8f0,
        glowColor: typeCfg.symbolColorHex,
        glowInner: typeCfg.glowHex,
        isOutline: false,
      });
      g.generateTexture(typeCfg.textureKey, w, h);
      g.destroy();
    }

    if (!this.scene.textures.exists(typeCfg.outlineTextureKey)) {
      const og = this.scene.make.graphics({ x: 0, y: 0, add: false });
      drawSilhouette(og, cx, cy, {
        bodyFill: 0xffffff,
        panelFill: 0xffffff,
        edgeColor: 0xffffff,
        glowColor: 0xffffff,
        glowInner: 0xffffff,
        isOutline: true,
      });
      og.generateTexture(typeCfg.outlineTextureKey, w, h);
      og.destroy();
    }
  }

  createAllTextures() {
    ensurePowerUpAircraftTextures(this.scene);
  }

  pickPathType() {
    const roll = Math.random();
    if (roll < 0.35) return 'straight';
    if (roll < 0.7) return 'diagonal';
    return 'curved';
  }

  createFlightPlan(typeConfig, pathType) {
    const { width, height } = this.viewportBounds;
    const m = this.cfg.spawnMargin;

    let spawnX = 0;
    let spawnY = 0;
    let targetX = 0;
    let targetY = 0;

    if (pathType === 'diagonal') {
      const fromCorner = randomInt(0, 3);
      if (fromCorner === 0) {
        spawnX = -m;
        spawnY = randomRange(100, height * 0.38);
        targetX = width - 80;
        targetY = randomRange(height * 0.55, height - 100);
      } else if (fromCorner === 1) {
        spawnX = width + m;
        spawnY = randomRange(100, height * 0.38);
        targetX = 80;
        targetY = randomRange(height * 0.55, height - 100);
      } else if (fromCorner === 2) {
        spawnX = width + m;
        spawnY = randomRange(height * 0.62, height - 100);
        targetX = 80;
        targetY = randomRange(100, height * 0.45);
      } else {
        spawnX = -m;
        spawnY = randomRange(height * 0.62, height - 100);
        targetX = width - 80;
        targetY = randomRange(100, height * 0.45);
      }
    } else {
      const edge = randomInt(0, 3);
      if (edge === 0) {
        spawnX = randomRange(220, width - 220);
        spawnY = -m;
        targetX = randomRange(220, width - 220);
        targetY = height - 80;
      } else if (edge === 1) {
        spawnX = width + m;
        spawnY = randomRange(140, height - 140);
        targetX = 120;
        targetY = randomRange(140, height - 140);
      } else if (edge === 2) {
        spawnX = randomRange(220, width - 220);
        spawnY = height + m;
        targetX = randomRange(220, width - 220);
        targetY = 80;
      } else {
        spawnX = -m;
        spawnY = randomRange(140, height - 140);
        targetX = width - 120;
        targetY = randomRange(140, height - 140);
      }
    }

    const dx = targetX - spawnX;
    const dy = targetY - spawnY;
    const length = Math.hypot(dx, dy) || 1;
    const speed = randomRange(this.cfg.minSpeed, this.cfg.maxSpeed);

    return {
      typeConfig,
      x: spawnX,
      y: spawnY,
      dirX: dx / length,
      dirY: dy / length,
      speed,
      pathType,
      curveAmplitude: pathType === 'curved' ? randomRange(32, 68) : 0,
      curveFrequency: pathType === 'curved' ? randomRange(0.45, 0.8) : 0,
      curvePhase: pathType === 'curved' ? randomRange(0, Math.PI * 2) : 0,
    };
  }

  /**
   * Spawns a power-up aircraft (optionally forcing a specific ID for tests).
   * @param {string} [forcedId]
   */
  spawnAircraft(forcedId) {
    if (!this.isSpawningEnabled || this.getActiveCount() >= this.cfg.maxActive) {
      return null;
    }

    const typeConfig =
      (forcedId && POWER_UP_TYPES_BY_ID[forcedId]) || pickWeightedPowerUpType();
    const plan = this.createFlightPlan(typeConfig, this.pickPathType());
    const aircraft = this.group.get(plan.x, plan.y, typeConfig.textureKey);
    if (aircraft) {
      aircraft.spawn(plan);
      return aircraft;
    }
    return null;
  }

  scheduleNextSpawn() {
    this.nextSpawnCountdownMs = randomRange(
      this.cfg.minSpawnIntervalMs,
      this.cfg.maxSpawnIntervalMs
    );
  }

  update(deltaMs, turretPos, restrictedRadius = 180, effects = null) {
    const deltaSec = deltaMs / 1000;

    if (this.isSpawningEnabled) {
      this.nextSpawnCountdownMs -= deltaMs;
      if (this.nextSpawnCountdownMs <= 0) {
        if (this.getActiveCount() < this.cfg.maxActive) {
          this.spawnAircraft();
          this.scheduleNextSpawn();
        } else {
          // Retry briefly once the active power-up leaves or is destroyed.
          this.nextSpawnCountdownMs = 1500;
        }
      }
    }

    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const aircraft = children[i];
      if (!aircraft.active) {
        continue;
      }

      aircraft.updateFlight(deltaSec, deltaMs, turretPos, restrictedRadius, effects);

      if (
        !aircraft.hasEnteredViewport &&
        isPointInsideBounds(aircraft.x, aircraft.y, this.viewportBounds)
      ) {
        aircraft.hasEnteredViewport = true;
      }

      const beyondCleanup = isPointOutsideMargin(
        aircraft.x,
        aircraft.y,
        this.viewportBounds,
        this.cfg.cleanupMargin
      );
      if (beyondCleanup && (aircraft.hasEnteredViewport || aircraft.elapsedSec > 30)) {
        aircraft.deactivate();
      }
    }
  }

  updateBounds(viewportBounds) {
    this.viewportBounds = viewportBounds;
  }

  setSpawningEnabled(enabled) {
    this.isSpawningEnabled = enabled;
  }

  clearAll() {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const aircraft = children[i];
      if (aircraft.active || aircraft.visible) {
        aircraft.deactivate();
      }
    }
    this.nextSpawnCountdownMs = this.cfg.firstEligibleSpawnMs;
  }

  getGroup() {
    return this.group;
  }

  getActiveCount() {
    return this.group.countActive(true);
  }

  destroy() {
    this.group.clear(true, true);
  }
}
