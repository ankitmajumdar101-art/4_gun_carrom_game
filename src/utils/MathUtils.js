/**
 * Shared math and geometry helpers for the rotational shooter.
 */

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

/**
 * Converts degrees to radians.
 * @param {number} degrees
 * @returns {number}
 */
export function degToRad(degrees) {
  return degrees * DEG_TO_RAD;
}

/**
 * Converts radians to degrees.
 * @param {number} radians
 * @returns {number}
 */
export function radToDeg(radians) {
  return radians * RAD_TO_DEG;
}

/**
 * Generates a floating-point number between min (inclusive) and max (exclusive).
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Generates an integer between min (inclusive) and max (inclusive).
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Returns true if the point (x, y) lies strictly inside or on the boundary rectangle.
 * @param {number} x
 * @param {number} y
 * @param {{ x: number, y: number, width: number, height: number }} bounds
 * @param {number} [inset=0] Optional inset inside the boundary rectangle.
 * @returns {boolean}
 */
export function isPointInsideBounds(x, y, bounds, inset = 0) {
  const minX = bounds.x + inset;
  const maxX = bounds.x + bounds.width - inset;
  const minY = bounds.y + inset;
  const maxY = bounds.y + bounds.height - inset;
  return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

/**
 * Returns true if the point (x, y) is outside an extended rectangular area.
 * @param {number} x
 * @param {number} y
 * @param {{ x: number, y: number, width: number, height: number }} bounds
 * @param {number} margin Extra distance outside the bounds before returning true.
 * @returns {boolean}
 */
export function isPointOutsideMargin(x, y, bounds, margin) {
  return (
    x < bounds.x - margin ||
    x > bounds.x + bounds.width + margin ||
    y < bounds.y - margin ||
    y > bounds.y + bounds.height + margin
  );
}

/**
 * Computes a world-space point projected outward from an origin along an angle.
 * Uses Phaser's coordinate convention (0 rad = +X right, +angle = clockwise).
 * @param {number} originX
 * @param {number} originY
 * @param {number} angleRad
 * @param {number} distance
 * @returns {{ x: number, y: number }}
 */
export function projectPoint(originX, originY, angleRad, distance) {
  return {
    x: originX + Math.cos(angleRad) * distance,
    y: originY + Math.sin(angleRad) * distance,
  };
}

/**
 * Computes shortest Euclidean distance from point (px, py) to line segment AB.
 * Used for exact rotated barrel collision detection without extra physics bodies.
 * @param {number} px
 * @param {number} py
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @returns {number}
 */
export function distancePointToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }

  let t = ((px - ax) * abx + (py - ay) * aby) / abLenSq;
  t = Math.max(0, Math.min(1, t));
  const closestX = ax + abx * t;
  const closestY = ay + aby * t;
  return Math.hypot(px - closestX, py - closestY);
}
