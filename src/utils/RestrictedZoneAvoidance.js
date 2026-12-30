import { VISUAL_CONFIG } from '../config/VisualConfig.js';

/**
 * Pure predictive steering & hard non-penetration avoidance helper ensuring
 * neither normal enemy aircraft nor RGB power-up aircraft can ever enter the
 * central restricted zone with any part of their collision shape.
 *
 * Uses a persistent per-aircraft tangent sign so aircraft curve smoothly
 * around the zone without oscillating, bouncing, teleporting, or getting stuck.
 */

/**
 * Updates an aircraft's direction vector smoothly to avoid the restricted circle,
 * preserving its exact base movement speed.
 *
 * @param {{
 *   x: number,
 *   y: number,
 *   dirX: number,
 *   dirY: number,
 *   baseDirX: number,
 *   baseDirY: number,
 *   desiredDirX: number,
 *   desiredDirY: number,
 *   avoidSide: number,
 *   hitboxRadius: number,
 *   speed: number,
 *   deltaSec: number,
 *   centerX: number,
 *   centerY: number,
 *   restrictedRadius: number,
 * }} state
 * @returns {{ dirX: number, dirY: number, avoidSide: number, isAvoiding: boolean, bankAmount: number }}
 */
export function computeAvoidanceSteering(state) {
  const cfg = VISUAL_CONFIG.restrictedZone;
  const minSafeDist = state.restrictedRadius + state.hitboxRadius + cfg.safetyMarginPx;
  const steerStartDist = minSafeDist + cfg.avoidanceBufferPx;

  const toCenterX = state.centerX - state.x;
  const toCenterY = state.centerY - state.y;
  const distToCenter = Math.hypot(toCenterX, toCenterY) || 1;

  // Radial unit vector pointing FROM center TO aircraft.
  const radX = -toCenterX / distToCenter;
  const radY = -toCenterY / distToCenter;

  // Desired direction magnitude safeguard.
  const dLen = Math.hypot(state.desiredDirX, state.desiredDirY) || 1;
  const desX = state.desiredDirX / dLen;
  const desY = state.desiredDirY / dLen;

  // Current direction unit vector.
  const cLen = Math.hypot(state.dirX, state.dirY) || 1;
  const curX = state.dirX / cLen;
  const curY = state.dirY / cLen;

  // Check if moving along desired path would intersect or graze minSafeDist.
  const desiredDotToCenter = desX * toCenterX + desY * toCenterY;
  const closestApproachSq =
    desiredDotToCenter > 0
      ? distToCenter * distToCenter - desiredDotToCenter * desiredDotToCenter
      : distToCenter * distToCenter;
  const closestApproach = Math.sqrt(Math.max(0, closestApproachSq));

  const movingTowardZone = desiredDotToCenter > 0 && closestApproach < minSafeDist + 16;
  const tooCloseNow = distToCenter < steerStartDist && (curX * toCenterX + curY * toCenterY) > -minSafeDist * 0.2;

  let avoidSide = state.avoidSide || 0;
  let targetX = desX;
  let targetY = desY;
  let isAvoiding = false;
  let turnRate = cfg.resumeTurnRateRadPerSec;

  if (distToCenter < minSafeDist + 8 || movingTowardZone || tooCloseNow) {
    isAvoiding = true;
    turnRate = cfg.avoidanceTurnRateRadPerSec;

    // Pick a consistent tangent direction ONCE so aircraft never flip-flop.
    if (avoidSide === 0) {
      const cross = toCenterX * desY - toCenterY * desX;
      avoidSide = cross >= 0 ? 1 : -1;
    }

    // Tangent perpendicular to radial outward vector.
    const tanX = -radY * avoidSide;
    const tanY = radX * avoidSide;

    // Blend outward radial push proportionally when close to minSafeDist.
    const proximity = Math.max(
      0,
      Math.min(1, (steerStartDist - distToCenter) / Math.max(1, steerStartDist - minSafeDist))
    );
    const outwardWeight = 0.22 + proximity * 0.9;
    const blendedX = tanX + radX * outwardWeight;
    const blendedY = tanY + radY * outwardWeight;
    const bLen = Math.hypot(blendedX, blendedY) || 1;
    targetX = blendedX / bLen;
    targetY = blendedY / bLen;
  } else if (distToCenter > steerStartDist + 24 && desiredDotToCenter <= 0) {
    // Clearly past the zone and heading away; release lock and resume path.
    avoidSide = 0;
  }

  // Smoothly slerp/turn angle toward target direction.
  const currentAngle = Math.atan2(curY, curX);
  const targetAngle = Math.atan2(targetY, targetX);
  let angleDiff = targetAngle - currentAngle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  const maxStep = turnRate * state.deltaSec;
  const appliedStep = Math.max(-maxStep, Math.min(maxStep, angleDiff));
  const nextAngle = currentAngle + appliedStep;

  // Banking value in [-1, 1] for subtle visual wing tilt during curves.
  const bankAmount = Math.max(-1, Math.min(1, angleDiff * 1.4));

  return {
    dirX: Math.cos(nextAngle),
    dirY: Math.sin(nextAngle),
    avoidSide,
    isAvoiding,
    bankAmount,
  };
}

/**
 * Hard non-penetration positional guard guaranteeing no aircraft collision shape
 * crosses inside the restricted circle even during large frame deltas or lag spikes.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} hitboxRadius
 * @param {number} centerX
 * @param {number} centerY
 * @param {number} restrictedRadius
 * @returns {{ x: number, y: number, clamped: boolean, normalX: number, normalY: number }}
 */
export function enforceRestrictedZoneBoundary(
  x,
  y,
  hitboxRadius,
  centerX,
  centerY,
  restrictedRadius
) {
  const minSafeDist = restrictedRadius + hitboxRadius + VISUAL_CONFIG.restrictedZone.safetyMarginPx;
  const dx = x - centerX;
  const dy = y - centerY;
  const dist = Math.hypot(dx, dy);

  if (dist >= minSafeDist) {
    return { x, y, clamped: false, normalX: 0, normalY: 0 };
  }

  const normalX = dist > 0.0001 ? dx / dist : 1;
  const normalY = dist > 0.0001 ? dy / dist : 0;

  return {
    x: centerX + normalX * minSafeDist,
    y: centerY + normalY * minSafeDist,
    clamped: true,
    normalX,
    normalY,
  };
}
