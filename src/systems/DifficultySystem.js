import { DIFFICULTY_STAGES, getStageForTimeSec } from '../config/DifficultyConfig.js';
import { pickWeightedEnemyType } from '../config/EnemyTypeConfig.js';

/**
 * Tracks active survival time (MM:SS) and automatically advances
 * progressive difficulty stages without pausing gameplay or resetting player state.
 */
export class DifficultySystem {
  /**
   * @param {(newStage: (typeof DIFFICULTY_STAGES)[number], prevStage: (typeof DIFFICULTY_STAGES)[number]) => void} [onStageChange]
   */
  constructor(onStageChange = () => {}) {
    this.onStageChange = onStageChange;
    this.elapsedMs = 0;
    this.currentStage = DIFFICULTY_STAGES[0];
    this.highestStage = DIFFICULTY_STAGES[0];
    this.pendingPriorityTypeId = null;
    this.lastFormattedSecond = -1;
  }

  /**
   * Advances active survival time and checks for automatic stage transitions.
   * Should not be called while the game is in Game Over state.
   * @param {number} deltaMs
   * @returns {{ stageChanged: boolean, timeChanged: boolean }}
   */
  update(deltaMs) {
    this.elapsedMs += deltaMs;

    const wholeSec = Math.floor(this.elapsedMs / 1000);
    const timeChanged = wholeSec !== this.lastFormattedSecond;
    if (timeChanged) {
      this.lastFormattedSecond = wholeSec;
    }

    const targetStage = getStageForTimeSec(this.elapsedMs / 1000);
    let stageChanged = false;
    if (targetStage.stage > this.currentStage.stage) {
      const prevStage = this.currentStage;
      this.currentStage = targetStage;
      if (targetStage.stage > this.highestStage.stage) {
        this.highestStage = targetStage;
      }
      if (targetStage.priorityNewType) {
        this.pendingPriorityTypeId = targetStage.priorityNewType;
      }
      stageChanged = true;
      this.onStageChange(targetStage, prevStage);
    }

    return { stageChanged, timeChanged };
  }

  /**
   * Selects the next enemy aircraft configuration for the current stage.
   * When a new stage begins, prioritizes introducing its newly unlocked aircraft
   * in the next available spawn slot without exceeding active aircraft caps.
   */
  pickNextEnemyType() {
    if (this.pendingPriorityTypeId) {
      const typeId = this.pendingPriorityTypeId;
      this.pendingPriorityTypeId = null;
      return { forcedTypeId: typeId, stageWeights: this.currentStage.spawnWeights };
    }

    const picked = pickWeightedEnemyType(this.currentStage.spawnWeights);
    return { forcedTypeId: picked.id, stageWeights: this.currentStage.spawnWeights };
  }

  /**
   * @returns {(typeof DIFFICULTY_STAGES)[number]}
   */
  getCurrentStage() {
    return this.currentStage;
  }

  /**
   * @returns {(typeof DIFFICULTY_STAGES)[number]}
   */
  getHighestStage() {
    return this.highestStage;
  }

  /**
   * @returns {number} Elapsed survival time in milliseconds.
   */
  getElapsedMs() {
    return this.elapsedMs;
  }

  /**
   * Formats elapsed active gameplay time as MM:SS.
   * @returns {string}
   */
  getFormattedTime() {
    const totalSeconds = Math.max(0, Math.floor(this.elapsedMs / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  /**
   * Resets survival timer and difficulty back to Stage 1 — Easy.
   */
  reset() {
    this.elapsedMs = 0;
    this.currentStage = DIFFICULTY_STAGES[0];
    this.highestStage = DIFFICULTY_STAGES[0];
    this.pendingPriorityTypeId = null;
    this.lastFormattedSecond = -1;
  }
}
