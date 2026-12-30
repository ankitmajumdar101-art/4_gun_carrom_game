/**
 * Internal visual quality and debug configuration for Phase 5.
 * Lower decorative densities here before ever compromising gameplay FPS.
 */

export const VISUAL_CONFIG = Object.freeze({
  quality: {
    particleDensity: 1.0, // Scales decorative debris, smoke, and spark counts.
    enableGlow: true,
    enableNebula: true,
    enablePlanets: true,
    enableAsteroids: true,
    enableShootingStars: true,
    enableExhaustTrails: true,
    enableDebris: true,
  },

  background: {
    distantStarCount: 150,
    nearStarCount: 65,
    dustCount: 45,
    asteroidCount: 7,
    shootingStarMinIntervalMs: 3200,
    shootingStarMaxIntervalMs: 7800,
  },

  restrictedZone: {
    /**
     * Extra clearance (px) beyond (restrictedRadius + aircraftHitboxRadius)
     * so visual wings and nose never clip into the restricted boundary.
     */
    safetyMarginPx: 14,
    /**
     * Distance outside the safe boundary where predictive steering begins.
     */
    avoidanceBufferPx: 68,
    /**
     * Max steering turn rate (rad/s) for smooth curved avoidance paths.
     */
    avoidanceTurnRateRadPerSec: 4.6,
    /**
     * Return-to-path turn rate once safely past the restricted zone.
     */
    resumeTurnRateRadPerSec: 2.2,
    /**
     * Development-only collision circle debug overlay (MUST stay false in production).
     */
    debugVisualization: false,
  },

  turret: {
    recoilDistancePx: 7.5,
    recoilRecoveryRate: 18,
  },
});
