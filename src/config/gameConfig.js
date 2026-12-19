/**
 * Centralized Phase 1 gameplay and visual configuration.
 * Modify these values to tune battlefield layout, turret handling,
 * bullets, enemy spawning, and visual styling without touching game logic.
 */

export const GAME_CONFIG = {
  width: 1280,
  height: 720,
  backgroundColor: '#0b1118',

  battlefield: {
    /**
     * Inset from the full 1280x720 viewport defining the rectangular
     * bullet damage boundary. Enemies may freely cross this boundary;
     * bullets are strictly confined inside it.
     */
    boundaryMargin: {
      top: 56,
      right: 56,
      bottom: 56,
      left: 56,
    },
    gridMinorSize: 32,
    gridMajorSize: 128,
    colors: {
      outerZone: 0x060a10,
      innerZone: 0x0f1822,
      outerGrid: 0x111b27,
      minorGrid: 0x162433,
      majorGrid: 0x20354a,
      boundaryGlow: 0x38bdf8,
      boundaryStroke: 0x7dd3fc,
      cornerBracket: 0xfbbf24,
      centerReticle: 0x2c4b66,
    },
  },

  turret: {
    initialAngleDeg: 45, // Diagonal initial orientation matching Phase 1 spec.
    barrelCount: 4,
    barrelSpacingDeg: 90,
    keyboardRotationSpeedDegPerSec: 150,
    mouseWheelRotationStepDeg: 8,
    wheelSmoothingRate: 24, // Higher = snappier interpolation for wheel increments.
    bodyRadius: 34,
    innerHubRadius: 15,
    barrelLength: 68, // Distance from center pivot to barrel muzzle tip.
    barrelWidth: 14,
    muzzleTipOffset: 2, // Extra offset past drawn muzzle edge for bullet spawn.
    muzzleFlashDurationMs: 75,
    colors: {
      baseShadow: 0x05080c,
      outerRing: 0x475569,
      outerRingHighlight: 0x94a3b8,
      bodyFill: 0x334155,
      innerHub: 0x1e293b,
      coreAccent: 0x38bdf8,
      barrelMain: 0x64748b,
      barrelDark: 0x334155,
      barrelTip: 0x1e293b,
      barrelRing: 0xf59e0b,
      rivet: 0xcbd5e1,
      muzzleFlashOuter: 0xf97316,
      muzzleFlashInner: 0xfef08a,
    },
  },

  firing: {
    cooldownMs: 200, // Minimum delay between individual firing volleys.
  },

  bullets: {
    speed: 600, // Pixels per second.
    radius: 5, // Collision radius in pixels.
    length: 16, // Visual capsule length in pixels.
    damage: 1, // Reserved for future multi-hit enemies.
    poolSize: 64,
    maxPoolSize: 160,
    colors: {
      core: 0xfef9c3,
      mid: 0xfbbf24,
      glow: 0xf97316,
    },
  },

  enemies: {
    spawnIntervalMs: 1500, // 1.5 seconds between spawn attempts.
    maxActive: 6,
    minSpeed: 80, // Pixels per second.
    maxSpeed: 150, // Pixels per second.
    spawnMargin: 48, // Distance outside the 1280x720 canvas edge where planes spawn.
    cleanupMargin: 150, // Extended off-screen margin where planes are recycled.
    hitboxRadius: 18,
    poolSize: 12,
    maxPoolSize: 24,
    pathWeights: {
      straight: 0.35,
      diagonal: 0.35,
      curved: 0.3,
    },
    curveAmplitudeMin: 35,
    curveAmplitudeMax: 85,
    curveFrequencyMin: 0.5,
    curveFrequencyMax: 1.05,
    colors: {
      hull: 0xdc2626,
      hullDark: 0x991b1b,
      hullHighlight: 0xf87171,
      wingStripe: 0xfca5a5,
      cockpit: 0x0f172a,
      cockpitGloss: 0x38bdf8,
      thrusterOuter: 0xf97316,
      thrusterInner: 0xfef08a,
    },
  },

  explosions: {
    particleCount: 14,
    shockwaveDurationMs: 260,
    shockwaveStartRadius: 6,
    shockwaveEndRadius: 42,
    particleMinSpeed: 55,
    particleMaxSpeed: 175,
    particleLifespanMs: 360,
    colors: [0xfef08a, 0xfbbf24, 0xf97316, 0xef4444],
  },
};

/**
 * Returns the rectangular bullet damage boundary inside the logical canvas.
 */
export function getDamageBoundary() {
  const { width, height, battlefield } = GAME_CONFIG;
  const { top, right, bottom, left } = battlefield.boundaryMargin;
  return {
    x: left,
    y: top,
    width: width - left - right,
    height: height - top - bottom,
  };
}

/**
 * Returns the full logical viewport rectangle.
 */
export function getViewportBounds() {
  return {
    x: 0,
    y: 0,
    width: GAME_CONFIG.width,
    height: GAME_CONFIG.height,
  };
}

/**
 * Returns the exact fixed center point of the battlefield.
 */
export function getCenterPosition() {
  return {
    x: GAME_CONFIG.width / 2,
    y: GAME_CONFIG.height / 2,
  };
}
