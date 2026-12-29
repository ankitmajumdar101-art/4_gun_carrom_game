/**
 * Data-driven configuration for the four specialized enemy bomb categories.
 * Phase 3 reduced speeds give players clear reaction time to intercept bombs,
 * with lifetimes sized generously so slower bombs still reach their targets.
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
    speed: 90, // px/s (reduced from 170)
    radius: 9,
    targetMode: 'barrel', // Targets one of the 4 firing mouths at release time.
    effectDurationMs: 2000, // Blocks the hit firing mouth for 2 seconds.
    damageMin: 0,
    damageMax: 0,
    maxLifetimeMs: 14000,
    colors: {
      outer: 0xca8a04,
      body: 0xeab308,
      accent: 0x422006,
      core: 0xfef9c3,
      explosion: [0xfef08a, 0xeab308, 0xca8a04],
    },
  },

  [BOMB_TYPES.ROTATION_DISABLE]: {
    type: BOMB_TYPES.ROTATION_DISABLE,
    name: 'Rotation Disable Bomb',
    textureKey: 'bomb_rotation_disable',
    speed: 80, // px/s (reduced from 150)
    radius: 10,
    targetMode: 'turret',
    effectDurationMs: 2000, // Disables all rotation for 2 seconds.
    damageMin: 0,
    damageMax: 0,
    maxLifetimeMs: 16000,
    colors: {
      outer: 0x0284c7,
      body: 0x0ea5e9,
      accent: 0x082f49,
      core: 0xe0f2fe,
      explosion: [0xe0f2fe, 0x0ea5e9, 0x0284c7],
    },
  },

  [BOMB_TYPES.BULLET_DISRUPTION]: {
    type: BOMB_TYPES.BULLET_DISRUPTION,
    name: 'Bullet Disruption Bomb',
    textureKey: 'bomb_bullet_disruption',
    speed: 75, // px/s (reduced from 150)
    radius: 10,
    targetMode: 'turret',
    effectDurationMs: 3000, // Causes zigzag bullet trajectories for 3 seconds.
    damageMin: 0,
    damageMax: 0,
    maxLifetimeMs: 17000,
    colors: {
      outer: 0x7e22ce,
      body: 0xa855f7,
      accent: 0x3b0764,
      core: 0xf3e8ff,
      explosion: [0xf3e8ff, 0xa855f7, 0x7e22ce],
    },
  },

  [BOMB_TYPES.HEALTH_DAMAGE]: {
    type: BOMB_TYPES.HEALTH_DAMAGE,
    name: 'Heavy Destructive Bomb',
    textureKey: 'bomb_health_damage',
    speed: 60, // px/s (reduced from 120; slowest bomb)
    radius: 13,
    targetMode: 'turret',
    effectDurationMs: 0,
    damageMin: 15, // Randomized inclusive HP damage range (4-7 hits to destroy).
    damageMax: 25,
    maxLifetimeMs: 20000,
    colors: {
      outer: 0xb91c1c,
      body: 0xef4444,
      accent: 0x450a0a,
      core: 0xfde047,
      explosion: [0xfef08a, 0xf97316, 0xef4444, 0x991b1b],
    },
  },
});

export const BOMB_POOL_CONFIG = Object.freeze({
  initialSize: 24,
  maxSize: 64,
  cleanupMargin: 80,
});
