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
      top: 20,
      right: 96,
      bottom: 20,
      left: 96,
    },
    gridMinorSize: 32,
    gridMajorSize: 128,
    /**
     * Existing surrounding radar circle radii around the central turret.
     * The aircraft restricted zone is dynamically derived as:
     *   restrictedRadius = innerRadius + (outerRadius - innerRadius) * restrictedRatio
     */
    innerCircleRadius: 120,
    outerCircleRadius: 240,
    restrictedZoneRatio: 0.5, // First 50% of distance between inner & outer circle (= 180 px).
    colors: {
      outerZone: 0x03060c,
      innerZone: 0x060b14,
      outerGrid: 0x0f1f33,
      minorGrid: 0x102338,
      majorGrid: 0x1b3a58,
      boundaryGlow: 0x38bdf8,
      boundaryStroke: 0x7dd3fc,
      cornerBracket: 0xfbbf24,
      centerReticle: 0x38bdf8,
      restrictedStroke: 0x38bdf8,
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
    barrelHitboxPadding: 4, // Extra forgiveness radius around each rotating barrel segment.
    damageFlashDurationMs: 180,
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
      blockedCross: 0xef4444,
      blockedGlow: 0xf87171,
      rotationLock: 0x38bdf8,
      disruptionRing: 0xc084fc,
      damageFlash: 0xef4444,
    },
  },

  health: {
    maxHealth: 100,
    highThresholdRatio: 0.6, // >60% green
    mediumThresholdRatio: 0.3, // >30% yellow/orange, <=30% red
    colors: {
      high: 0x22c55e,
      medium: 0xf59e0b,
      critical: 0xef4444,
      background: 0x0f172a,
      border: 0x475569,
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
    poolSize: 120,
    maxPoolSize: 360,
    colors: {
      core: 0xfef9c3,
      mid: 0xfbbf24,
      glow: 0xf97316,
      disruptedCore: 0xf3e8ff,
      disruptedMid: 0xc084fc,
      disruptedGlow: 0x7c3aed,
    },
  },

  bulletDisruption: {
    /**
     * Controlled zigzag trajectory parameters applied only to bullets fired
     * while bullet disruption is active.
     */
    lateralSpeedPxPerSec: 230, // Sideways weave speed perpendicular to barrel direction.
    halfPeriodSec: 0.1, // Duration between left/right direction flips (full cycle = 0.2s).
    forwardSpeedMultiplier: 0.96, // Keeps forward speed brisk and readable.
  },

  enemies: {
    spawnIntervalMs: 1500, // 1.5 seconds between spawn attempts.
    maxActive: 6,
    minSpeed: 80, // Fallback speed bounds; per-type speeds live in EnemyTypeConfig.js.
    maxSpeed: 150,
    spawnMargin: 52, // Distance outside the 1280x720 canvas edge where planes spawn.
    cleanupMargin: 160, // Extended off-screen margin where planes are recycled.
    hitboxRadius: 18,
    minBombReleaseDistFromTurret: 115, // Prevents bombs spawning directly on the turret.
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

    bombNeutralize: {
      particleCount: 9,
      shockwaveDurationMs: 180,
      shockwaveStartRadius: 4,
      shockwaveEndRadius: 24,
      ringColor: 0x38bdf8,
    },

    heavyBombImpact: {
      particleCount: 24,
      shockwaveDurationMs: 360,
      shockwaveStartRadius: 10,
      shockwaveEndRadius: 74,
      ringColor: 0xef4444,
    },

    turretDestroyed: {
      particleCount: 42,
      shockwaveDurationMs: 650,
      shockwaveStartRadius: 14,
      shockwaveEndRadius: 145,
      ringColor: 0xf97316,
    },
  },

  audio: {
    defaultMasterVolume: 0.5, // 50% initial master volume.
    muteStorageKey: 'four_gun_carrom_shooter_audio_muted_v1',
    minRepeatGapMs: 55,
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

/**
 * Dynamically computes the aircraft restricted zone radius using the
 * existing inner and outer surrounding circles:
 *   restrictedRadius = innerRadius + (outerRadius - innerRadius) * 0.5
 */
export function getRestrictedZoneRadius() {
  const { innerCircleRadius, outerCircleRadius, restrictedZoneRatio } = GAME_CONFIG.battlefield;
  return innerCircleRadius + (outerCircleRadius - innerCircleRadius) * restrictedZoneRatio;
}
