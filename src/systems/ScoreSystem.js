import { SCORE_CONFIG } from '../config/ScoreConfig.js';

/**
 * Manages current session score and persistent local high score via localStorage.
 * Handles restricted/unavailable storage gracefully without throwing errors.
 */
export class ScoreSystem {
  /**
   * @param {(score: number, highScore: number, isNewHighScore: boolean) => void} [onChange]
   */
  constructor(onChange = () => {}) {
    this.onChange = onChange;
    this.currentScore = 0;
    this.highScore = this.loadHighScore();
    this.isNewHighScore = false;
  }

  /**
   * Safely reads the saved high score from browser localStorage.
   * @returns {number}
   */
  loadHighScore() {
    try {
      const raw = window.localStorage.getItem(SCORE_CONFIG.highScoreStorageKey);
      if (raw === null) {
        return 0;
      }
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Safely persists the high score to browser localStorage.
   * @param {number} value
   */
  saveHighScore(value) {
    try {
      window.localStorage.setItem(SCORE_CONFIG.highScoreStorageKey, String(value));
    } catch {
      // Ignore storage failures (e.g., private browsing or restricted contexts).
    }
  }

  /**
   * Adds positive points and updates/saves the high score immediately if beaten.
   * @param {number} points
   * @returns {number} The actual points added.
   */
  addPoints(points) {
    if (!Number.isFinite(points) || points <= 0) {
      return 0;
    }

    this.currentScore += points;

    if (this.currentScore > this.highScore) {
      this.highScore = this.currentScore;
      this.isNewHighScore = true;
      this.saveHighScore(this.highScore);
    }

    this.onChange(this.currentScore, this.highScore, this.isNewHighScore);
    return points;
  }

  /**
   * Awards points for destroying the specified enemy aircraft type.
   * @param {string} enemyTypeId
   * @param {number} [multiplier=1]
   * @returns {number}
   */
  awardEnemyDestroyed(enemyTypeId, multiplier = 1) {
    const basePoints = SCORE_CONFIG.enemyPoints[enemyTypeId] ?? 0;
    return this.addPoints(Math.round(basePoints * multiplier));
  }

  /**
   * Awards points for neutralizing an enemy bomb with a player bullet.
   * @param {number} [multiplier=1]
   * @returns {number}
   */
  awardBombNeutralized(multiplier = 1) {
    return this.addPoints(Math.round(SCORE_CONFIG.bombNeutralizePoints * multiplier));
  }

  getScore() {
    return this.currentScore;
  }

  getHighScore() {
    return this.highScore;
  }

  hasNewHighScore() {
    return this.isNewHighScore;
  }

  /**
   * Resets current score for a new session while preserving the saved high score.
   */
  reset() {
    this.currentScore = 0;
    this.isNewHighScore = false;
    this.onChange(this.currentScore, this.highScore, this.isNewHighScore);
  }
}
