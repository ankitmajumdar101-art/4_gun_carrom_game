import {
  ENEMY_TYPE_IDS,
  ENEMY_TYPES,
  ENEMY_TYPES_BY_ID,
  pickWeightedEnemyType,
} from '../config/EnemyTypeConfig.js';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { EnemyAircraft } from '../entities/EnemyAircraft.js';
import { ensureEnemyAircraftTextures } from '../utils/AircraftArtwork.js';
import {
  isPointInsideBounds,
  isPointOutsideMargin,
  randomInt,
  randomRange,
} from '../utils/MathUtils.js';

/**
 * Spawns, updates, pools, and recycles all five distinct enemy aircraft types
 * using weighted random sampling. Generates five distinct procedural aircraft
 * silhouettes once during initialization.
 */
export class EnemySpawner {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ x: number, y: number, width: number, height: number }} viewportBounds
   * @param {{ x: number, y: number, width: number, height: number }} damageBounds
   * @param {{ x: number, y: number }} turretPos
   * @param {(enemy: EnemyAircraft) => void} [onDropBomb]
   */
  constructor(scene, viewportBounds, damageBounds, turretPos, callbacks = {}) {
    this.scene = scene;
    this.viewportBounds = viewportBounds;
    this.damageBounds = damageBounds;
    this.turretPos = turretPos;
    this.onDropBomb = callbacks.onDropBomb ?? (() => {});
    this.pickEnemyTypeId = callbacks.pickEnemyTypeId ?? (() => pickWeightedEnemyType().id);

    this.cfg = GAME_CONFIG.enemies;
    this.isSpawningEnabled = true;
    this.isAttackEnabled = true;

    // Trigger first aircraft promptly, then follow spawnIntervalMs.
    this.spawnTimerMs = this.cfg.spawnIntervalMs - 250;

    this.createAllEnemyTextures();

    const defaultTexture = ENEMY_TYPES_BY_ID[ENEMY_TYPE_IDS.SCOUT].textureKey;
    this.group = scene.physics.add.group({
      classType: EnemyAircraft,
      maxSize: this.cfg.maxPoolSize,
      runChildUpdate: false,
    });

    for (let i = 0; i < this.cfg.poolSize; i += 1) {
      const enemy = new EnemyAircraft(scene, -250, -250, defaultTexture);
      this.group.add(enemy, true);
      enemy.deactivate();
    }
  }

  /**
   * Builds detailed realistic top-down fighter aircraft textures via AircraftArtwork.
   */
  createAllEnemyTextures() {
    ensureEnemyAircraftTextures(this.scene);
  }

  /**
   * 1. Scout Aircraft — Silver grey, slim dart fuselage, narrow swept wings.
   */
  createScoutTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) return;
    const { colors } = cfg;
    const w = 50;
    const h = 40;
    const cx = w / 2;
    const cy = h / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Slim single exhaust
    g.fillStyle(colors.thrusterOuter, 0.7);
    g.fillEllipse(cx - 19, cy, 9, 4);
    g.fillStyle(colors.thrusterInner, 0.95);
    g.fillEllipse(cx - 17, cy, 5, 2.5);

    // Narrow straight-swept recon wings
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    g.moveTo(cx + 3, cy);
    g.lineTo(cx - 6, cy - 16);
    g.lineTo(cx - 10, cy - 15);
    g.lineTo(cx - 5, cy);
    g.lineTo(cx - 10, cy + 15);
    g.lineTo(cx - 6, cy + 16);
    g.closePath();
    g.fillPath();

    // Small twin tail fins
    g.fillStyle(colors.accent, 1);
    g.beginPath();
    g.moveTo(cx - 12, cy);
    g.lineTo(cx - 19, cy - 7);
    g.lineTo(cx - 20, cy - 5);
    g.lineTo(cx - 15, cy);
    g.lineTo(cx - 20, cy + 5);
    g.lineTo(cx - 19, cy + 7);
    g.closePath();
    g.fillPath();

    // Needle fuselage
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 21, cy);
    g.lineTo(cx + 6, cy - 4);
    g.lineTo(cx - 17, cy - 3);
    g.lineTo(cx - 17, cy + 3);
    g.lineTo(cx + 6, cy + 4);
    g.closePath();
    g.fillPath();

    // Highlight ridge & canopy
    g.lineStyle(1.2, colors.hullHighlight, 0.9);
    g.beginPath();
    g.moveTo(cx + 20, cy);
    g.lineTo(cx - 15, cy);
    g.strokePath();

    g.fillStyle(colors.cockpit, 1);
    g.fillEllipse(cx + 5, cy, 10, 4);
    g.fillStyle(colors.cockpitGloss, 0.75);
    g.fillEllipse(cx + 7, cy - 0.8, 4, 1.5);

    g.generateTexture(cfg.textureKey, w, h);
    g.destroy();
  }

  /**
   * 2. Barrel Jammer — Yellow/amber, boxy mechanical stepped wings with jam pods.
   */
  createBarrelJammerTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) return;
    const { colors } = cfg;
    const w = 56;
    const h = 50;
    const cx = w / 2;
    const cy = h / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Exhaust glow
    g.fillStyle(colors.thrusterOuter, 0.75);
    g.fillEllipse(cx - 20, cy - 5, 9, 5);
    g.fillEllipse(cx - 20, cy + 5, 9, 5);

    // Stepped mechanical straight wings
    g.fillStyle(colors.hullDark, 1);
    g.fillRect(cx - 8, cy - 21, 14, 42);
    g.fillStyle(colors.hull, 1);
    g.fillRect(cx - 5, cy - 20, 9, 40);

    // Dark mechanical under-wing clamp pods
    g.fillStyle(colors.accent, 1);
    g.fillRoundedRect(cx - 3, cy - 18, 12, 6, 2);
    g.fillRoundedRect(cx - 3, cy + 12, 12, 6, 2);
    g.fillStyle(colors.hullHighlight, 1);
    g.fillRect(cx + 6, cy - 16.5, 4, 3);
    g.fillRect(cx + 6, cy + 13.5, 4, 3);

    // Rear horizontal stabilizer bar
    g.fillStyle(colors.hullDark, 1);
    g.fillRect(cx - 21, cy - 12, 6, 24);

    // Chunky armored fuselage
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 21, cy);
    g.lineTo(cx + 12, cy - 7);
    g.lineTo(cx - 17, cy - 7);
    g.lineTo(cx - 19, cy - 4);
    g.lineTo(cx - 19, cy + 4);
    g.lineTo(cx - 17, cy + 7);
    g.lineTo(cx + 12, cy + 7);
    g.closePath();
    g.fillPath();

    // Hazard stripe bands across nose & wings
    g.fillStyle(colors.accent, 0.9);
    g.fillRect(cx + 8, cy - 6, 3, 12);
    g.fillRect(cx - 11, cy - 15, 2.5, 6);
    g.fillRect(cx - 11, cy + 9, 2.5, 6);

    // Cockpit
    g.fillStyle(colors.cockpit, 1);
    g.fillRoundedRect(cx - 2, cy - 3.5, 9, 7, 2);
    g.fillStyle(colors.cockpitGloss, 0.8);
    g.fillRect(cx + 3, cy - 2, 3, 4);

    g.generateTexture(cfg.textureKey, w, h);
    g.destroy();
  }

  /**
   * 3. Rotation Disabler — Electric blue, wide triangular delta-wing interceptor.
   */
  createRotationDisablerTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) return;
    const { colors } = cfg;
    const w = 56;
    const h = 52;
    const cx = w / 2;
    const cy = h / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Energy thruster glow
    g.fillStyle(colors.thrusterOuter, 0.8);
    g.fillEllipse(cx - 17, cy, 13, 8);
    g.fillStyle(colors.thrusterInner, 1);
    g.fillEllipse(cx - 15, cy, 7, 4);

    // Crisp wide triangular delta wing
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    g.moveTo(cx + 22, cy);
    g.lineTo(cx - 15, cy - 22);
    g.lineTo(cx - 10, cy);
    g.lineTo(cx - 15, cy + 22);
    g.closePath();
    g.fillPath();

    // Inner bright electric-blue triangular shell
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 18, cy);
    g.lineTo(cx - 11, cy - 17);
    g.lineTo(cx - 7, cy);
    g.lineTo(cx - 11, cy + 17);
    g.closePath();
    g.fillPath();

    // Glowing leading-edge highlights
    g.lineStyle(1.8, colors.hullHighlight, 0.95);
    g.beginPath();
    g.moveTo(cx - 15, cy - 22);
    g.lineTo(cx + 22, cy);
    g.lineTo(cx - 15, cy + 22);
    g.strokePath();

    // Central EMP energy ring emblem
    g.fillStyle(colors.cockpit, 1);
    g.fillCircle(cx - 1, cy, 6.5);
    g.lineStyle(1.8, colors.accent, 0.95);
    g.strokeCircle(cx - 1, cy, 5);
    g.fillStyle(colors.cockpitGloss, 0.9);
    g.fillCircle(cx - 1, cy, 2.2);

    g.generateTexture(cfg.textureKey, w, h);
    g.destroy();
  }

  /**
   * 4. Bullet Disruptor — Purple, distinct angular asymmetric wings with coil nodes.
   */
  createBulletDisruptorTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) return;
    const { colors } = cfg;
    const w = 58;
    const h = 52;
    const cx = w / 2;
    const cy = h / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Violet thruster
    g.fillStyle(colors.thrusterOuter, 0.75);
    g.fillEllipse(cx - 20, cy - 1, 11, 7);
    g.fillStyle(colors.thrusterInner, 0.95);
    g.fillEllipse(cx - 18, cy - 1, 5, 3);

    // Deliberately asymmetric angular wings (top swept forward, bottom notched aft).
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    // Upper forward-swept blade wing
    g.moveTo(cx + 12, cy - 3);
    g.lineTo(cx + 6, cy - 22);
    g.lineTo(cx - 4, cy - 17);
    g.lineTo(cx - 12, cy - 4);
    // Tail & lower notched wing
    g.lineTo(cx - 20, cy - 6);
    g.lineTo(cx - 16, cy + 5);
    g.lineTo(cx - 19, cy + 20);
    g.lineTo(cx - 6, cy + 16);
    g.lineTo(cx + 2, cy + 21);
    g.lineTo(cx + 4, cy + 6);
    g.closePath();
    g.fillPath();

    // Inner bright angular fuselage
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 22, cy - 1);
    g.lineTo(cx + 7, cy - 7);
    g.lineTo(cx - 16, cy - 5);
    g.lineTo(cx - 15, cy + 5);
    g.lineTo(cx + 8, cy + 6);
    g.closePath();
    g.fillPath();

    // Bright edge outline for instant silhouette recognition
    g.lineStyle(1.5, colors.hullHighlight, 0.9);
    g.beginPath();
    g.moveTo(cx + 6, cy - 22);
    g.lineTo(cx + 12, cy - 3);
    g.lineTo(cx + 22, cy - 1);
    g.lineTo(cx + 4, cy + 6);
    g.lineTo(cx + 2, cy + 21);
    g.strokePath();

    // Glowing disruption coil nodes on both asymmetric wingtips
    g.fillStyle(colors.accent, 1);
    g.fillCircle(cx + 4, cy - 17, 3.2);
    g.fillCircle(cx - 12, cy + 15, 3.2);
    g.fillStyle(colors.hullHighlight, 1);
    g.fillCircle(cx + 4, cy - 17, 1.5);
    g.fillCircle(cx - 12, cy + 15, 1.5);

    // Cockpit
    g.fillStyle(colors.cockpit, 1);
    g.fillEllipse(cx + 5, cy - 0.5, 11, 5);
    g.fillStyle(colors.cockpitGloss, 0.85);
    g.fillEllipse(cx + 7, cy - 1.5, 4, 1.8);

    g.generateTexture(cfg.textureKey, w, h);
    g.destroy();
  }

  /**
   * 5. Heavy Destroyer — Crimson red, significantly larger twin/quad-engine heavy bomber.
   */
  createHeavyDestroyerTexture(cfg) {
    if (this.scene.textures.exists(cfg.textureKey)) return;
    const { colors } = cfg;
    const w = 80;
    const h = 76;
    const cx = w / 2;
    const cy = h / 2;
    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });

    // Four engine thruster flares
    const nacelleYs = [-21, -11, 11, 21];
    for (let i = 0; i < nacelleYs.length; i += 1) {
      const ny = cy + nacelleYs[i];
      g.fillStyle(colors.thrusterOuter, 0.78);
      g.fillEllipse(cx - 18, ny, 12, 6);
      g.fillStyle(colors.thrusterInner, 1);
      g.fillEllipse(cx - 16, ny, 6, 3);
    }

    // Broad armored bomber wings
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    g.moveTo(cx + 12, cy - 6);
    g.lineTo(cx + 2, cy - 34);
    g.lineTo(cx - 12, cy - 32);
    g.lineTo(cx - 14, cy + 32);
    g.lineTo(cx + 2, cy + 34);
    g.lineTo(cx + 12, cy + 6);
    g.closePath();
    g.fillPath();

    // Inner bright crimson armored wing plates
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 9, cy - 5);
    g.lineTo(cx, cy - 30);
    g.lineTo(cx - 9, cy - 28);
    g.lineTo(cx - 9, cy + 28);
    g.lineTo(cx, cy + 30);
    g.lineTo(cx + 9, cy + 5);
    g.closePath();
    g.fillPath();

    // Four heavy engine nacelles mounted along the wing
    g.fillStyle(colors.cockpit, 1);
    for (let i = 0; i < nacelleYs.length; i += 1) {
      const ny = cy + nacelleYs[i];
      g.fillRoundedRect(cx - 16, ny - 3.5, 21, 7, 2);
      g.fillStyle(colors.accent, 0.85);
      g.fillRect(cx + 1, ny - 2.5, 3, 5);
      g.fillStyle(colors.cockpit, 1);
    }

    // Broad rear tail stabilizer
    g.fillStyle(colors.hullDark, 1);
    g.beginPath();
    g.moveTo(cx - 16, cy);
    g.lineTo(cx - 28, cy - 17);
    g.lineTo(cx - 33, cy - 14);
    g.lineTo(cx - 28, cy);
    g.lineTo(cx - 33, cy + 14);
    g.lineTo(cx - 28, cy + 17);
    g.closePath();
    g.fillPath();

    // Massive reinforced fuselage hull
    g.fillStyle(colors.hull, 1);
    g.beginPath();
    g.moveTo(cx + 31, cy);
    g.lineTo(cx + 18, cy - 10);
    g.lineTo(cx - 24, cy - 9);
    g.lineTo(cx - 30, cy - 5);
    g.lineTo(cx - 30, cy + 5);
    g.lineTo(cx - 24, cy + 9);
    g.lineTo(cx + 18, cy + 10);
    g.closePath();
    g.fillPath();

    // Armored nose highlight & dorsal stripe
    g.lineStyle(2, colors.hullHighlight, 0.85);
    g.strokeRect(cx - 22, cy - 6, 36, 12);

    // Gold/amber command markings
    g.fillStyle(colors.accent, 0.9);
    g.fillRect(cx - 4, cy - 29, 3, 8);
    g.fillRect(cx - 4, cy + 21, 3, 8);

    // Heavy armored cockpit + dorsal bay hatch
    g.fillStyle(colors.cockpit, 1);
    g.fillRoundedRect(cx + 9, cy - 5.5, 13, 11, 3);
    g.fillStyle(colors.cockpitGloss, 0.7);
    g.fillRect(cx + 16, cy - 4, 4, 8);

    g.fillStyle(colors.hullDark, 1);
    g.fillCircle(cx - 8, cy, 5);
    g.lineStyle(1.5, colors.accent, 0.85);
    g.strokeCircle(cx - 8, cy, 5);

    g.generateTexture(cfg.textureKey, w, h);
    g.destroy();
  }

  pickPathType() {
    const { straight, diagonal } = this.cfg.pathWeights;
    const roll = Math.random();
    if (roll < straight) return 'straight';
    if (roll < straight + diagonal) return 'diagonal';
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
        spawnX = Math.random() < 0.5 ? -m : randomRange(40, width * 0.35);
        spawnY = spawnX < 0 ? randomRange(40, height * 0.35) : -m;
        targetX = randomRange(width * 0.62, width - 40);
        targetY = randomRange(height * 0.58, height - 40);
      } else if (fromCorner === 1) {
        spawnX = Math.random() < 0.5 ? width + m : randomRange(width * 0.65, width - 40);
        spawnY = spawnX > width ? randomRange(40, height * 0.35) : -m;
        targetX = randomRange(40, width * 0.38);
        targetY = randomRange(height * 0.58, height - 40);
      } else if (fromCorner === 2) {
        spawnX = Math.random() < 0.5 ? width + m : randomRange(width * 0.65, width - 40);
        spawnY = spawnX > width ? randomRange(height * 0.65, height - 40) : height + m;
        targetX = randomRange(40, width * 0.38);
        targetY = randomRange(40, height * 0.42);
      } else {
        spawnX = Math.random() < 0.5 ? -m : randomRange(40, width * 0.35);
        spawnY = spawnX < 0 ? randomRange(height * 0.65, height - 40) : height + m;
        targetX = randomRange(width * 0.62, width - 40);
        targetY = randomRange(40, height * 0.42);
      }
    } else {
      const edge = randomInt(0, 3);
      const horizontalBias = randomRange(0.15, 0.85);
      const verticalBias = randomRange(0.15, 0.85);

      if (edge === 0) {
        spawnX = width * horizontalBias;
        spawnY = -m;
        targetX = width * randomRange(0.12, 0.88);
        targetY = height * randomRange(0.55, 0.9);
      } else if (edge === 1) {
        spawnX = width + m;
        spawnY = height * verticalBias;
        targetX = width * randomRange(0.1, 0.45);
        targetY = height * randomRange(0.12, 0.88);
      } else if (edge === 2) {
        spawnX = width * horizontalBias;
        spawnY = height + m;
        targetX = width * randomRange(0.12, 0.88);
        targetY = height * randomRange(0.1, 0.45);
      } else {
        spawnX = -m;
        spawnY = height * verticalBias;
        targetX = width * randomRange(0.55, 0.9);
        targetY = height * randomRange(0.12, 0.88);
      }
    }

    const dx = targetX - spawnX;
    const dy = targetY - spawnY;
    const length = Math.hypot(dx, dy) || 1;
    const speed = randomRange(typeConfig.minSpeed, typeConfig.maxSpeed);

    const plan = {
      typeConfig,
      x: spawnX,
      y: spawnY,
      dirX: dx / length,
      dirY: dy / length,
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
   * Spawns a weighted random aircraft if active count is below maxActive.
   * Accepts an optional forced type ID for deterministic verification.
   * @param {string} [forcedTypeId]
   * @returns {EnemyAircraft | null}
   */
  spawnAircraft(forcedTypeId) {
    if (!this.isSpawningEnabled || this.getActiveCount() >= this.cfg.maxActive) {
      return null;
    }

    const chosenTypeId = forcedTypeId ?? this.pickEnemyTypeId();
    const typeConfig = ENEMY_TYPES_BY_ID[chosenTypeId] ?? pickWeightedEnemyType();
    const pathType = this.pickPathType();
    const plan = this.createFlightPlan(typeConfig, pathType);
    const enemy = this.group.get(plan.x, plan.y, typeConfig.textureKey);
    if (enemy) {
      enemy.spawn(plan);
      return enemy;
    }

    return null;
  }

  /**
   * Advances spawn timer, updates all active aircraft paths (with restricted-zone
   * avoidance & exhaust trails), and recycles off-screen aircraft.
   * @param {number} deltaMs
   * @param {number} [speedMultiplier=1]
   * @param {number} [restrictedRadius=180]
   * @param {import('../utils/EffectsManager.js').EffectsManager} [effects=null]
   */
  update(deltaMs, speedMultiplier = 1, restrictedRadius = 180, effects = null) {
    const deltaSec = deltaMs / 1000;

    if (this.isSpawningEnabled) {
      this.spawnTimerMs += deltaMs;
      if (this.spawnTimerMs >= this.cfg.spawnIntervalMs) {
        this.spawnTimerMs -= this.cfg.spawnIntervalMs;
        this.spawnAircraft();
      }
    }

    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const enemy = children[i];
      if (!enemy.active) {
        continue;
      }

      const shouldDropBomb = enemy.updateFlight(
        deltaSec,
        deltaMs,
        this.damageBounds,
        this.turretPos,
        this.isAttackEnabled,
        speedMultiplier,
        restrictedRadius,
        effects
      );

      if (shouldDropBomb) {
        this.onDropBomb(enemy);
      }

      if (!enemy.hasEnteredViewport && isPointInsideBounds(enemy.x, enemy.y, this.viewportBounds)) {
        enemy.hasEnteredViewport = true;
      }

      const beyondCleanupArea = isPointOutsideMargin(
        enemy.x,
        enemy.y,
        this.viewportBounds,
        this.cfg.cleanupMargin
      );

      if (beyondCleanupArea && (enemy.hasEnteredViewport || enemy.elapsedSec > 22)) {
        enemy.deactivate();
      }
    }
  }

  updateBounds(viewportBounds, damageBounds, turretPos) {
    this.viewportBounds = viewportBounds;
    this.damageBounds = damageBounds;
    this.turretPos = turretPos;
  }

  setSpawningEnabled(enabled) {
    this.isSpawningEnabled = enabled;
  }

  setAttackEnabled(enabled) {
    this.isAttackEnabled = enabled;
  }

  /**
   * Clears all active aircraft and resets the spawn timer for a clean restart.
   */
  clearAll() {
    const children = this.group.getChildren();
    for (let i = 0; i < children.length; i += 1) {
      const enemy = children[i];
      if (enemy.active || enemy.visible) {
        enemy.deactivate();
      }
    }
    this.spawnTimerMs = this.cfg.spawnIntervalMs - 250;
  }

  getGroup() {
    return this.group;
  }

  getActiveCount() {
    return this.group.countActive(true);
  }

  getKnownTypes() {
    return ENEMY_TYPES;
  }

  destroy() {
    this.group.clear(true, true);
  }
}
