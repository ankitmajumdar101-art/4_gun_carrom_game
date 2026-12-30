/**
 * Data-driven configuration for Phase 4 special RGB power-up aircraft and powers.
 * All spawning rules, durations, and gameplay modifiers are centralized here.
 */

export const POWER_UP_IDS = Object.freeze({
  REPAIR: 'repair',
  SHIELD: 'shield',
  RAPID_FIRE: 'rapid_fire',
  MULTI_SHOT: 'multi_shot',
  FREEZE: 'freeze',
  BONUS: 'bonus',
});

export const POWER_UP_SPAWN_CONFIG = Object.freeze({
  minSpeed: 40, // px/s (slower than normal enemy aircraft)
  maxSpeed: 60, // px/s
  firstEligibleSpawnMs: 15000, // 15s after gameplay starts
  minSpawnIntervalMs: 15000, // 15s minimum between subsequent spawns
  maxSpawnIntervalMs: 25000, // 25s maximum between subsequent spawns
  maxActive: 1, // Maximum simultaneous power-up aircraft
  spawnMargin: 56,
  cleanupMargin: 150,
  rgbCycleSpeed: 0.45, // Smooth rainbow cycles per second
  notificationDurationMs: 2200,
  notificationFadeMs: 280,
  poolSize: 6,
});

export const POWER_UP_TYPES = Object.freeze([
  {
    id: POWER_UP_IDS.REPAIR,
    aircraftName: 'Repair Aircraft',
    powerName: 'HEALTH RESTORED',
    shortLabel: 'REPAIR',
    textureKey: 'powerup_repair',
    outlineTextureKey: 'powerup_outline_repair',
    spawnWeight: 1,
    hitboxRadius: 20,
    isInstant: true,
    durationMs: 0,
    healAmount: 25,
    symbolColor: '#22c55e',
    symbolColorHex: 0x22c55e,
    glowHex: 0x4ade80,
    iconText: '+',
  },
  {
    id: POWER_UP_IDS.SHIELD,
    aircraftName: 'Shield Aircraft',
    powerName: 'SHIELD',
    shortLabel: 'SHIELD',
    textureKey: 'powerup_shield',
    outlineTextureKey: 'powerup_outline_shield',
    spawnWeight: 1,
    hitboxRadius: 22,
    isInstant: false,
    durationMs: 10000,
    symbolColor: '#22d3ee',
    symbolColorHex: 0x22d3ee,
    glowHex: 0x67e8f9,
    iconText: '◈',
  },
  {
    id: POWER_UP_IDS.RAPID_FIRE,
    aircraftName: 'Rapid Fire Aircraft',
    powerName: 'RAPID FIRE',
    shortLabel: 'RAPID FIRE',
    textureKey: 'powerup_rapid_fire',
    outlineTextureKey: 'powerup_outline_rapid_fire',
    spawnWeight: 1,
    hitboxRadius: 20,
    isInstant: false,
    durationMs: 10000,
    cooldownMultiplier: 0.4, // 200ms -> 80ms
    symbolColor: '#f97316',
    symbolColorHex: 0xf97316,
    glowHex: 0xfb923c,
    iconText: '⚡',
  },
  {
    id: POWER_UP_IDS.MULTI_SHOT,
    aircraftName: 'Multi-Shot Aircraft',
    powerName: 'TRIPLE SHOT',
    shortLabel: 'TRIPLE SHOT',
    textureKey: 'powerup_multi_shot',
    outlineTextureKey: 'powerup_outline_multi_shot',
    spawnWeight: 1,
    hitboxRadius: 22,
    isInstant: false,
    durationMs: 8000,
    bulletsPerMouth: 3,
    spreadAngleDeg: 12, // -12°, 0°, +12°
    symbolColor: '#a855f7',
    symbolColorHex: 0xa855f7,
    glowHex: 0xc084fc,
    iconText: '⫶',
  },
  {
    id: POWER_UP_IDS.FREEZE,
    aircraftName: 'Freeze Aircraft',
    powerName: 'TIME SLOW',
    shortLabel: 'TIME SLOW',
    textureKey: 'powerup_freeze',
    outlineTextureKey: 'powerup_outline_freeze',
    spawnWeight: 1,
    hitboxRadius: 21,
    isInstant: false,
    durationMs: 8000,
    enemySpeedMultiplier: 0.5, // 50% speed for normal enemies & enemy bombs
    symbolColor: '#38bdf8',
    symbolColorHex: 0x38bdf8,
    glowHex: 0xbae6fd,
    iconText: '❄',
  },
  {
    id: POWER_UP_IDS.BONUS,
    aircraftName: 'Bonus Aircraft',
    powerName: 'DOUBLE SCORE',
    shortLabel: 'DOUBLE SCORE',
    textureKey: 'powerup_bonus',
    outlineTextureKey: 'powerup_outline_bonus',
    spawnWeight: 1,
    hitboxRadius: 21,
    isInstant: false,
    durationMs: 15000,
    scoreMultiplier: 2,
    symbolColor: '#facc15',
    symbolColorHex: 0xfacc15,
    glowHex: 0xfef08a,
    iconText: '×2',
  },
]);

export const POWER_UP_TYPES_BY_ID = Object.freeze(
  Object.fromEntries(POWER_UP_TYPES.map((type) => [type.id, type]))
);

/**
 * Selects a power-up aircraft type using weighted random sampling.
 * @returns {(typeof POWER_UP_TYPES)[number]}
 */
export function pickWeightedPowerUpType() {
  let totalWeight = 0;
  for (let i = 0; i < POWER_UP_TYPES.length; i += 1) {
    totalWeight += POWER_UP_TYPES[i].spawnWeight;
  }

  let roll = Math.random() * totalWeight;
  for (let i = 0; i < POWER_UP_TYPES.length; i += 1) {
    roll -= POWER_UP_TYPES[i].spawnWeight;
    if (roll <= 0) {
      return POWER_UP_TYPES[i];
    }
  }

  return POWER_UP_TYPES[0];
}
