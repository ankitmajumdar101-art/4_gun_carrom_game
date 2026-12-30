import {
  POWER_UP_IDS,
  POWER_UP_TYPES,
  POWER_UP_TYPES_BY_ID,
} from '../config/PowerUpConfig.js';

const TIMED_POWER_IDS = [
  POWER_UP_IDS.SHIELD,
  POWER_UP_IDS.RAPID_FIRE,
  POWER_UP_IDS.MULTI_SHOT,
  POWER_UP_IDS.FREEZE,
  POWER_UP_IDS.BONUS,
];

/**
 * Centralized active-gameplay-time manager for all timed player powers.
 * Tracks independent expiration timestamps, refreshes duration on re-collection
 * without stacking power strength, and derives runtime gameplay modifiers cleanly.
 */
export class PowerUpSystem {
  constructor() {
    this.elapsedMs = 0;
    this.expiresAtMs = {
      [POWER_UP_IDS.SHIELD]: 0,
      [POWER_UP_IDS.RAPID_FIRE]: 0,
      [POWER_UP_IDS.MULTI_SHOT]: 0,
      [POWER_UP_IDS.FREEZE]: 0,
      [POWER_UP_IDS.BONUS]: 0,
    };

    // Cached active list descriptors to keep HUD updates lightweight.
    this.activeList = [];
  }

  /**
   * Advances active gameplay clock and reports any timed powers that expired this frame.
   * Should not be called while the game is in Game Over state.
   * @param {number} deltaMs
   * @returns {string[]} Expired power IDs.
   */
  update(deltaMs) {
    const prevElapsed = this.elapsedMs;
    this.elapsedMs += deltaMs;

    const expiredIds = [];
    for (let i = 0; i < TIMED_POWER_IDS.length; i += 1) {
      const id = TIMED_POWER_IDS[i];
      const expiry = this.expiresAtMs[id];
      if (expiry > prevElapsed && expiry <= this.elapsedMs) {
        this.expiresAtMs[id] = 0;
        expiredIds.push(id);
      }
    }

    return expiredIds;
  }

  /**
   * Activates or refreshes a timed power. Never stacks strength.
   * @param {string} powerId
   * @returns {boolean} True if activated/refreshed as a timed power.
   */
  activateTimedPower(powerId) {
    const cfg = POWER_UP_TYPES_BY_ID[powerId];
    if (!cfg || cfg.isInstant || !(powerId in this.expiresAtMs)) {
      return false;
    }

    this.expiresAtMs[powerId] = this.elapsedMs + cfg.durationMs;
    return true;
  }

  isActive(powerId) {
    return (this.expiresAtMs[powerId] ?? 0) > this.elapsedMs;
  }

  getRemainingMs(powerId) {
    const expiry = this.expiresAtMs[powerId] ?? 0;
    return Math.max(0, expiry - this.elapsedMs);
  }

  isShieldActive() {
    return this.isActive(POWER_UP_IDS.SHIELD);
  }

  isRapidFireActive() {
    return this.isActive(POWER_UP_IDS.RAPID_FIRE);
  }

  isTripleShotActive() {
    return this.isActive(POWER_UP_IDS.MULTI_SHOT);
  }

  isTimeSlowActive() {
    return this.isActive(POWER_UP_IDS.FREEZE);
  }

  isDoubleScoreActive() {
    return this.isActive(POWER_UP_IDS.BONUS);
  }

  // --- Derived gameplay modifiers (never mutate permanent base configs) ---

  getFiringCooldownMultiplier() {
    return this.isRapidFireActive()
      ? POWER_UP_TYPES_BY_ID[POWER_UP_IDS.RAPID_FIRE].cooldownMultiplier
      : 1;
  }

  getBulletsPerMouth() {
    return this.isTripleShotActive()
      ? POWER_UP_TYPES_BY_ID[POWER_UP_IDS.MULTI_SHOT].bulletsPerMouth
      : 1;
  }

  getSpreadAngleDeg() {
    return this.isTripleShotActive()
      ? POWER_UP_TYPES_BY_ID[POWER_UP_IDS.MULTI_SHOT].spreadAngleDeg
      : 0;
  }

  getEnemySpeedMultiplier() {
    return this.isTimeSlowActive()
      ? POWER_UP_TYPES_BY_ID[POWER_UP_IDS.FREEZE].enemySpeedMultiplier
      : 1;
  }

  getScoreMultiplier() {
    return this.isDoubleScoreActive()
      ? POWER_UP_TYPES_BY_ID[POWER_UP_IDS.BONUS].scoreMultiplier
      : 1;
  }

  /**
   * Returns currently active timed powers with countdown ratios for the HUD.
   */
  getActiveTimedPowers() {
    this.activeList.length = 0;
    for (let i = 0; i < POWER_UP_TYPES.length; i += 1) {
      const cfg = POWER_UP_TYPES[i];
      if (cfg.isInstant) continue;
      const remainingMs = this.getRemainingMs(cfg.id);
      if (remainingMs > 0) {
        this.activeList.push({
          id: cfg.id,
          label: cfg.shortLabel,
          color: cfg.symbolColor,
          colorHex: cfg.symbolColorHex,
          iconText: cfg.iconText,
          remainingMs,
          durationMs: cfg.durationMs,
          ratio: Math.min(1, remainingMs / cfg.durationMs),
        });
      }
    }
    return this.activeList;
  }

  /**
   * Clears all active powers and resets the internal clock.
   */
  reset() {
    this.elapsedMs = 0;
    for (let i = 0; i < TIMED_POWER_IDS.length; i += 1) {
      this.expiresAtMs[TIMED_POWER_IDS[i]] = 0;
    }
    this.activeList.length = 0;
  }
}
