import { BOMB_TYPES } from './BombConfig.js';

/**
 * Data-driven configuration for all five enemy aircraft types.
 * Primary colours match Phase 3 identity specification:
 * - Scout Aircraft: #94A3B8
 * - Barrel Jammer Aircraft: #EAB308
 * - Rotation Disabler Aircraft: #0EA5E9
 * - Bullet Disruptor Aircraft: #A855F7
 * - Heavy Destroyer Aircraft: #EF4444
 */

export const ENEMY_TYPE_IDS = Object.freeze({
  SCOUT: 'scout',
  BARREL_JAMMER: 'barrel_jammer',
  ROTATION_DISABLER: 'rotation_disabler',
  BULLET_DISRUPTOR: 'bullet_disruptor',
  HEAVY_DESTROYER: 'heavy_destroyer',
});

export const ENEMY_TYPES = Object.freeze([
  {
    id: ENEMY_TYPE_IDS.SCOUT,
    name: 'Scout Aircraft',
    textureKey: 'enemy_scout',
    spawnWeight: 45, // Fallback Extreme weight; stage weights live in DifficultyConfig.js.
    minSpeed: 115,
    maxSpeed: 165,
    hitboxRadius: 15,
    canAttack: false,
    bombType: null,
    attackCooldownMs: 0,
    initialAttackDelayMinMs: 0,
    initialAttackDelayMaxMs: 0,
    colors: {
      hull: 0x94a3b8, // #94A3B8
      hullDark: 0x475569,
      hullHighlight: 0xe2e8f0,
      accent: 0xcbd5e1,
      cockpit: 0x0f172a,
      cockpitGloss: 0x38bdf8,
      thrusterOuter: 0x60a5fa,
      thrusterInner: 0xe0f2fe,
    },
  },
  {
    id: ENEMY_TYPE_IDS.BARREL_JAMMER,
    name: 'Barrel Jammer Aircraft',
    textureKey: 'enemy_barrel_jammer',
    spawnWeight: 20,
    minSpeed: 85,
    maxSpeed: 130,
    hitboxRadius: 18,
    canAttack: true,
    bombType: BOMB_TYPES.BARREL_JAM,
    attackCooldownMs: 3500,
    initialAttackDelayMinMs: 650,
    initialAttackDelayMaxMs: 1400,
    colors: {
      hull: 0xeab308, // #EAB308
      hullDark: 0xa16207,
      hullHighlight: 0xfef08a,
      accent: 0x1e293b,
      cockpit: 0x1f2937,
      cockpitGloss: 0xfde047,
      thrusterOuter: 0xf97316,
      thrusterInner: 0xfef9c3,
    },
  },
  {
    id: ENEMY_TYPE_IDS.ROTATION_DISABLER,
    name: 'Rotation Disabler Aircraft',
    textureKey: 'enemy_rotation_disabler',
    spawnWeight: 15,
    minSpeed: 90,
    maxSpeed: 140,
    hitboxRadius: 18,
    canAttack: true,
    bombType: BOMB_TYPES.ROTATION_DISABLE,
    attackCooldownMs: 4000,
    initialAttackDelayMinMs: 750,
    initialAttackDelayMaxMs: 1600,
    colors: {
      hull: 0x0ea5e9, // #0EA5E9
      hullDark: 0x0369a1,
      hullHighlight: 0x7dd3fc,
      accent: 0xe0f2fe,
      cockpit: 0x082f49,
      cockpitGloss: 0xbae6fd,
      thrusterOuter: 0x38bdf8,
      thrusterInner: 0xf0f9ff,
    },
  },
  {
    id: ENEMY_TYPE_IDS.BULLET_DISRUPTOR,
    name: 'Bullet Disruptor Aircraft',
    textureKey: 'enemy_bullet_disruptor',
    spawnWeight: 15,
    minSpeed: 85,
    maxSpeed: 135,
    hitboxRadius: 18,
    canAttack: true,
    bombType: BOMB_TYPES.BULLET_DISRUPTION,
    attackCooldownMs: 4500,
    initialAttackDelayMinMs: 800,
    initialAttackDelayMaxMs: 1700,
    colors: {
      hull: 0xa855f7, // #A855F7
      hullDark: 0x6b21a8,
      hullHighlight: 0xe9d5ff,
      accent: 0xd8b4fe,
      cockpit: 0x1e1b4b,
      cockpitGloss: 0xf0abfc,
      thrusterOuter: 0xc026d3,
      thrusterInner: 0xfae8ff,
    },
  },
  {
    id: ENEMY_TYPE_IDS.HEAVY_DESTROYER,
    name: 'Heavy Destroyer Aircraft',
    textureKey: 'enemy_heavy_destroyer',
    spawnWeight: 5,
    minSpeed: 65,
    maxSpeed: 100,
    hitboxRadius: 25,
    canAttack: true,
    bombType: BOMB_TYPES.HEALTH_DAMAGE,
    attackCooldownMs: 6000,
    initialAttackDelayMinMs: 1000,
    initialAttackDelayMaxMs: 2000,
    colors: {
      hull: 0xef4444, // #EF4444
      hullDark: 0x991b1b,
      hullHighlight: 0xfca5a5,
      accent: 0xfbbf24,
      cockpit: 0x0f172a,
      cockpitGloss: 0xfecaca,
      thrusterOuter: 0xf97316,
      thrusterInner: 0xfef08a,
    },
  },
]);

export const ENEMY_TYPES_BY_ID = Object.freeze(
  Object.fromEntries(ENEMY_TYPES.map((type) => [type.id, type]))
);

/**
 * Selects an enemy aircraft configuration using weighted random sampling.
 * When stageWeights is supplied, only types with weight > 0 can be selected.
 * @param {Record<string, number>} [stageWeights]
 * @returns {(typeof ENEMY_TYPES)[number]}
 */
export function pickWeightedEnemyType(stageWeights) {
  const candidates = [];
  let totalWeight = 0;

  for (let i = 0; i < ENEMY_TYPES.length; i += 1) {
    const type = ENEMY_TYPES[i];
    const weight = stageWeights ? stageWeights[type.id] ?? 0 : type.spawnWeight;
    if (weight > 0) {
      candidates.push({ type, weight });
      totalWeight += weight;
    }
  }

  if (candidates.length === 0 || totalWeight <= 0) {
    return ENEMY_TYPES[0];
  }

  let roll = Math.random() * totalWeight;
  for (let i = 0; i < candidates.length; i += 1) {
    roll -= candidates[i].weight;
    if (roll <= 0) {
      return candidates[i].type;
    }
  }

  return candidates[0].type;
}
