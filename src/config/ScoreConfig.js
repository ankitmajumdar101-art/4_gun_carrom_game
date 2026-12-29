import { ENEMY_TYPE_IDS } from './EnemyTypeConfig.js';

/**
 * Centralized scoring values, floating points animation timing,
 * and local high-score persistence key.
 */

export const SCORE_CONFIG = Object.freeze({
  enemyPoints: Object.freeze({
    [ENEMY_TYPE_IDS.SCOUT]: 10,
    [ENEMY_TYPE_IDS.BARREL_JAMMER]: 20,
    [ENEMY_TYPE_IDS.ROTATION_DISABLER]: 30,
    [ENEMY_TYPE_IDS.BULLET_DISRUPTOR]: 40,
    [ENEMY_TYPE_IDS.HEAVY_DESTROYER]: 60,
  }),
  bombNeutralizePoints: 5,
  highScoreStorageKey: 'four_gun_carrom_shooter_high_score_v1',
  floatingTextDurationMs: 800,
  floatingTextRisePx: 34,
});
