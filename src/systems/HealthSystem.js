/**
 * Manages player health within [0, maxHealth] without automatic regeneration.
 * Only destructive (HEALTH_DAMAGE) bombs reduce health in Phase 2.
 */
export class HealthSystem {
  /**
   * @param {number} maxHealth
   * @param {(health: number, maxHealth: number, delta: number) => void} [onChange]
   */
  constructor(maxHealth = 100, onChange = () => {}) {
    this.maxHealth = maxHealth;
    this.currentHealth = maxHealth;
    this.onChange = onChange;
  }

  /**
   * Applies positive damage and clamps remaining health to [0, maxHealth].
   * Returns the actual HP removed.
   * @param {number} amount
   * @returns {number}
   */
  applyDamage(amount) {
    if (amount <= 0 || this.currentHealth <= 0) {
      return 0;
    }

    const previous = this.currentHealth;
    this.currentHealth = Math.max(0, Math.min(this.maxHealth, this.currentHealth - amount));
    const applied = previous - this.currentHealth;

    if (applied > 0) {
      this.onChange(this.currentHealth, this.maxHealth, -applied);
    }

    return applied;
  }

  /**
   * Restores health up to maxHealth. Never revives a dead player.
   * Returns the actual HP restored.
   * @param {number} amount
   * @returns {number}
   */
  heal(amount) {
    if (amount <= 0 || this.currentHealth <= 0 || this.currentHealth >= this.maxHealth) {
      return 0;
    }

    const previous = this.currentHealth;
    this.currentHealth = Math.min(this.maxHealth, this.currentHealth + amount);
    const restored = this.currentHealth - previous;

    if (restored > 0) {
      this.onChange(this.currentHealth, this.maxHealth, restored);
    }

    return restored;
  }

  /**
   * Restores health to full maximum (used on game restart).
   */
  reset() {
    this.currentHealth = this.maxHealth;
    this.onChange(this.currentHealth, this.maxHealth, this.maxHealth);
  }

  /**
   * @returns {number}
   */
  getHealth() {
    return this.currentHealth;
  }

  /**
   * @returns {number}
   */
  getMaxHealth() {
    return this.maxHealth;
  }

  /**
   * @returns {number} Normalized health in [0, 1].
   */
  getRatio() {
    return this.maxHealth > 0 ? this.currentHealth / this.maxHealth : 0;
  }

  /**
   * @returns {boolean}
   */
  isDead() {
    return this.currentHealth <= 0;
  }
}
