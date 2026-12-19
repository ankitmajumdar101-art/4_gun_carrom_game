/**
 * Centralized game-time-based status effect manager.
 * Tracks independent expiration timestamps for all four firing mouths,
 * rotation disable, and bullet disruption using active gameplay elapsed time
 * (no unmanaged browser setTimeout calls).
 *
 * Re-applying an active effect refreshes its duration rather than stacking.
 */
export class StatusEffectSystem {
  /**
   * @param {number} [barrelCount=4]
   */
  constructor(barrelCount = 4) {
    this.barrelCount = barrelCount;
    this.elapsedMs = 0;

    this.barrelBlockedUntilMs = new Array(barrelCount).fill(0);
    this.rotationDisabledUntilMs = 0;
    this.bulletDisruptionUntilMs = 0;
  }

  /**
   * Advances the internal active-gameplay clock.
   * Should not be called while the game is in Game Over state.
   * @param {number} deltaMs
   */
  update(deltaMs) {
    this.elapsedMs += deltaMs;
  }

  /**
   * Blocks the specified barrel index for durationMs, refreshing if already blocked.
   * @param {number} barrelIndex
   * @param {number} durationMs
   */
  blockBarrel(barrelIndex, durationMs) {
    if (barrelIndex < 0 || barrelIndex >= this.barrelCount) {
      return;
    }
    this.barrelBlockedUntilMs[barrelIndex] = this.elapsedMs + durationMs;
  }

  /**
   * @param {number} barrelIndex
   * @returns {boolean}
   */
  isBarrelBlocked(barrelIndex) {
    if (barrelIndex < 0 || barrelIndex >= this.barrelCount) {
      return false;
    }
    return this.barrelBlockedUntilMs[barrelIndex] > this.elapsedMs;
  }

  /**
   * @param {number} barrelIndex
   * @returns {number} Remaining blocked duration in milliseconds.
   */
  getBarrelRemainingMs(barrelIndex) {
    if (barrelIndex < 0 || barrelIndex >= this.barrelCount) {
      return 0;
    }
    return Math.max(0, this.barrelBlockedUntilMs[barrelIndex] - this.elapsedMs);
  }

  /**
   * Disables turret rotation for durationMs, refreshing if already active.
   * @param {number} durationMs
   */
  disableRotation(durationMs) {
    this.rotationDisabledUntilMs = this.elapsedMs + durationMs;
  }

  /**
   * @returns {boolean}
   */
  isRotationDisabled() {
    return this.rotationDisabledUntilMs > this.elapsedMs;
  }

  /**
   * @returns {number} Remaining rotation-disabled duration in milliseconds.
   */
  getRotationRemainingMs() {
    return Math.max(0, this.rotationDisabledUntilMs - this.elapsedMs);
  }

  /**
   * Activates bullet trajectory disruption for durationMs, refreshing if already active.
   * @param {number} durationMs
   */
  enableBulletDisruption(durationMs) {
    this.bulletDisruptionUntilMs = this.elapsedMs + durationMs;
  }

  /**
   * @returns {boolean}
   */
  isBulletDisruptionActive() {
    return this.bulletDisruptionUntilMs > this.elapsedMs;
  }

  /**
   * @returns {number} Remaining disruption duration in milliseconds.
   */
  getBulletDisruptionRemainingMs() {
    return Math.max(0, this.bulletDisruptionUntilMs - this.elapsedMs);
  }

  /**
   * Clears all status effects and resets the internal clock.
   */
  reset() {
    this.elapsedMs = 0;
    this.barrelBlockedUntilMs.fill(0);
    this.rotationDisabledUntilMs = 0;
    this.bulletDisruptionUntilMs = 0;
  }
}
