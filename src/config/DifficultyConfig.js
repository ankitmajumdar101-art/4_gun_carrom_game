import { ENEMY_TYPE_IDS } from './EnemyTypeConfig.js';

/**
 * Data-driven progressive difficulty configuration based on active survival time.
 * Previously unlocked aircraft remain available in all subsequent stages.
 */

export const DIFFICULTY_STAGES = Object.freeze([
  {
    stage: 1,
    name: 'EASY',
    startTimeSec: 0,
    notification: 'STAGE 1 — EASY',
    accentColor: '#94a3b8',
    priorityNewType: null,
    spawnWeights: Object.freeze({
      [ENEMY_TYPE_IDS.SCOUT]: 100,
      [ENEMY_TYPE_IDS.BARREL_JAMMER]: 0,
      [ENEMY_TYPE_IDS.ROTATION_DISABLER]: 0,
      [ENEMY_TYPE_IDS.BULLET_DISRUPTOR]: 0,
      [ENEMY_TYPE_IDS.HEAVY_DESTROYER]: 0,
    }),
  },
  {
    stage: 2,
    name: 'BEGINNER',
    startTimeSec: 20,
    notification: 'STAGE 2 — BARREL JAMMER INCOMING',
    accentColor: '#eab308',
    priorityNewType: ENEMY_TYPE_IDS.BARREL_JAMMER,
    spawnWeights: Object.freeze({
      [ENEMY_TYPE_IDS.SCOUT]: 75,
      [ENEMY_TYPE_IDS.BARREL_JAMMER]: 25,
      [ENEMY_TYPE_IDS.ROTATION_DISABLER]: 0,
      [ENEMY_TYPE_IDS.BULLET_DISRUPTOR]: 0,
      [ENEMY_TYPE_IDS.HEAVY_DESTROYER]: 0,
    }),
  },
  {
    stage: 3,
    name: 'MEDIUM',
    startTimeSec: 40,
    notification: 'STAGE 3 — ROTATION DISABLER INCOMING',
    accentColor: '#0ea5e9',
    priorityNewType: ENEMY_TYPE_IDS.ROTATION_DISABLER,
    spawnWeights: Object.freeze({
      [ENEMY_TYPE_IDS.SCOUT]: 60,
      [ENEMY_TYPE_IDS.BARREL_JAMMER]: 25,
      [ENEMY_TYPE_IDS.ROTATION_DISABLER]: 15,
      [ENEMY_TYPE_IDS.BULLET_DISRUPTOR]: 0,
      [ENEMY_TYPE_IDS.HEAVY_DESTROYER]: 0,
    }),
  },
  {
    stage: 4,
    name: 'HARD',
    startTimeSec: 60,
    notification: 'STAGE 4 — BULLET DISRUPTOR INCOMING',
    accentColor: '#a855f7',
    priorityNewType: ENEMY_TYPE_IDS.BULLET_DISRUPTOR,
    spawnWeights: Object.freeze({
      [ENEMY_TYPE_IDS.SCOUT]: 50,
      [ENEMY_TYPE_IDS.BARREL_JAMMER]: 25,
      [ENEMY_TYPE_IDS.ROTATION_DISABLER]: 15,
      [ENEMY_TYPE_IDS.BULLET_DISRUPTOR]: 10,
      [ENEMY_TYPE_IDS.HEAVY_DESTROYER]: 0,
    }),
  },
  {
    stage: 5,
    name: 'EXTREME',
    startTimeSec: 90,
    notification: 'STAGE 5 — HEAVY DESTROYER INCOMING',
    accentColor: '#ef4444',
    priorityNewType: ENEMY_TYPE_IDS.HEAVY_DESTROYER,
    spawnWeights: Object.freeze({
      [ENEMY_TYPE_IDS.SCOUT]: 45,
      [ENEMY_TYPE_IDS.BARREL_JAMMER]: 20,
      [ENEMY_TYPE_IDS.ROTATION_DISABLER]: 15,
      [ENEMY_TYPE_IDS.BULLET_DISRUPTOR]: 15,
      [ENEMY_TYPE_IDS.HEAVY_DESTROYER]: 5,
    }),
  },
]);

export const DIFFICULTY_UI_CONFIG = Object.freeze({
  notificationDurationMs: 2200,
  notificationFadeMs: 320,
});

/**
 * Returns the difficulty stage corresponding to the given active survival time in seconds.
 * @param {number} elapsedSec
 * @returns {(typeof DIFFICULTY_STAGES)[number]}
 */
export function getStageForTimeSec(elapsedSec) {
  let active = DIFFICULTY_STAGES[0];
  for (let i = 0; i < DIFFICULTY_STAGES.length; i += 1) {
    if (elapsedSec >= DIFFICULTY_STAGES[i].startTimeSec) {
      active = DIFFICULTY_STAGES[i];
    } else {
      break;
    }
  }
  return active;
}
