/**
 * Data-driven configuration for the four specialized enemy bomb categories.
 */

export const BOMB_TYPES = Object.freeze({
  BARREL_JAM: 'BARREL_JAM',
  ROTATION_DISABLE: 'ROTATION_DISABLE',
  BULLET_DISRUPTION: 'BULLET_DISRUPTION',
  HEALTH_DAMAGE: 'HEALTH_DAMAGE',
});

export const BOMB_CONFIGS = Object.freeze({
  [BOMB_TYPES.BARREL_JAM]: {
    type: BOMB_TYPES.BARREL_JAM,
    name: 'Barrel Jam Bomb',
    textureKey: 'bomb_barrel_jam',
    speed: 170, // px/s
    radius: 9,
    targetMode: 'barrel', // Targets one of the 4 firing mouths at release time.
    effectDurationMs: 2000, // Blocks the hit firing mouth for 2 seconds.
    damageMin: 0,
    damageMax: 0,
    maxLifetimeMs: 8000,
    colors: {
      outer: 0xf59e0b,
      body: 0xfacc15,
      accent: 0x78350f,
      core: 0xfef9c3,
      explosion: [0xfef08a, 0xfacc15, 0xf59e0b],
    },
  },

  [BOMB_TYPES.ROTATION_DISABLE]: {
    type: BOMB_TYPES.ROTATION_DISABLE,
    name: 'Rotation Disable Bomb',
    textureKey: 'bomb_rotation_disable',
    speed: 150, // px/s
    radius: 10,
    targetMode: 'turret',
    effectDurationMs: 2000, // Disables all rotation for 2 seconds.
    damageMin: 0,
    damageMax: 0,
    maxLifetimeMs: 9000,
    colors: {
      outer: 0x0284c7,
      body: 0x38bdf8,
      accent: 0x0c4a6e,
      core: 0xe0f2fe,
      explosion: [0xe0f2fe, 0x38bdf8, 0x0284c7],
    },
  },

  [BOMB_TYPES.BULLET_DISRUPTION]: {
    type: BOMB_TYPES.BULLET_DISRUPTION,
    name: 'Bullet Disruption Bomb',
    textureKey: 'bomb_bullet_disruption',
    speed: 150, // px/s
    radius: 10,
    targetMode: 'turret',
    effectDurationMs: 3000, // Causes zigzag bullet trajectories for 3 seconds.
    damageMin: 0,
    damageMax: 0,
    maxLifetimeMs: 9000,
    colors: {
      outer: 0x7c3aed,
      body: 0xc084fc,
      accent: 0x3b0764,
      core: 0xf3e8ff,
      explosion: [0xf3e8ff, 0xc084fc, 0x7c3aed],
    },
  },

  [BOMB_TYPES.HEALTH_DAMAGE]: {
    type: BOMB_TYPES.HEALTH_DAMAGE,
    name: 'Heavy Destructive Bomb',
    textureKey: 'bomb_health_damage',
    speed: 120, // px/s
    radius: 13,
    targetMode: 'turret',
    effectDurationMs: 0,
    damageMin: 15, // Randomized inclusive HP damage range (4-7 hits to destroy).
    damageMax: 25,
    maxLifetimeMs: 11000,
    colors: {
      outer: 0x991b1b,
      body: 0xef4444,
      accent: 0x450a0a,
      core: 0xfde047,
      explosion: [0xfef08a, 0xf97316, 0xef4444, 0x991b1b],
    },
  },
});

export const BOMB_POOL_CONFIG = Object.freeze({
  initialSize: 20,
  maxSize: 60,
  cleanupMargin: 80,
});
