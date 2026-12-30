/**
 * Centralized responsive viewport, uniform world-scale, touch control sizing,
 * and adaptive graphics quality configuration for Phase 6.
 */

export const RESPONSIVE_CONFIG = Object.freeze({
  /**
   * Reference shortest logical span used to compute uniform camera zoom.
   * Ensures the 180 px restricted zone always leaves flight space on both sides
   * while keeping aircraft and turret crisp and recognizable across devices.
   */
  referenceMinSpan: 640,
  minWorldScale: 0.44, // Supports down to ~280px narrow screens without clipping the restricted zone.
  maxWorldScale: 1.15, // Keeps desktop/ultrawide crisp without oversized objects.

  /**
   * Thin holographic border inset (in logical world pixels) inside the viewport.
   */
  boundaryInsetDesktop: 14,
  boundaryInsetMobile: 10,

  /**
   * Breakpoints (in CSS pixels) matching standard device classes.
   */
  breakpoints: Object.freeze({
    compactMobileMaxWidth: 520,
    tabletMinWidth: 700,
    tabletMaxWidth: 1180,
    landscapeShortMaxHeight: 480,
  }),

  /**
   * Touch control sizes (CSS px) respecting 48x48 minimum touch target.
   */
  touchControls: Object.freeze({
    rotateSizePhone: 60,
    rotateSizeTablet: 74,
    fireSizePhone: 82,
    fireSizeTablet: 98,
    spacingPx: 14,
    storageKeyVisible: 'four_gun_carrom_shooter_touch_visible_v1',
  }),

  /**
   * Cap effective rendering DPR to balance sharpness and GPU memory on mobile/4K.
   */
  maxDevicePixelRatio: 2,

  /**
   * Debounce delay (ms) for rapid browser window drag-resize events.
   */
  resizeDebounceMs: 60,
});

/**
 * Computes responsive logical world dimensions, uniform zoom scale, center pivot,
 * and dynamic holographic bullet-damage boundary for any CSS viewport size.
 *
 * @param {number} cssWidth
 * @param {number} cssHeight
 */
export function computeResponsiveLayout(cssWidth, cssHeight) {
  const safeW = Math.max(280, Math.floor(cssWidth || window.innerWidth || 1280));
  const safeH = Math.max(280, Math.floor(cssHeight || window.innerHeight || 720));

  const isPortrait = safeH > safeW;
  const minDim = Math.min(safeW, safeH);

  // Use exact 1.0 zoom around standard 720p-1080p desktops so existing visuals look razor sharp.
  let rawScale;
  if (minDim >= 680 && minDim <= 1080) {
    rawScale = 1.0;
  } else {
    rawScale = minDim / RESPONSIVE_CONFIG.referenceMinSpan;
  }

  const worldScale = Math.max(
    RESPONSIVE_CONFIG.minWorldScale,
    Math.min(RESPONSIVE_CONFIG.maxWorldScale, rawScale)
  );

  const worldWidth = safeW / worldScale;
  const worldHeight = safeH / worldScale;

  const isMobile =
    minDim < 600 || safeW <= RESPONSIVE_CONFIG.breakpoints.compactMobileMaxWidth;
  const isCompactLandscape =
    !isPortrait && safeH <= RESPONSIVE_CONFIG.breakpoints.landscapeShortMaxHeight;

  const inset = isMobile || isCompactLandscape
    ? RESPONSIVE_CONFIG.boundaryInsetMobile
    : RESPONSIVE_CONFIG.boundaryInsetDesktop;

  // Keep a small extra top inset so HUD stays tidy without wasting screen area.
  const topHudClearance = isMobile && isPortrait ? 12 : inset;

  const damageBounds = {
    x: inset,
    y: topHudClearance,
    width: Math.max(200, worldWidth - inset * 2),
    height: Math.max(200, worldHeight - topHudClearance - inset),
  };

  const viewportBounds = {
    x: 0,
    y: 0,
    width: worldWidth,
    height: worldHeight,
  };

  const centerPos = {
    x: worldWidth / 2,
    y: worldHeight / 2,
  };

  return {
    cssWidth: safeW,
    cssHeight: safeH,
    worldWidth,
    worldHeight,
    worldScale,
    isPortrait,
    isMobile,
    isCompactLandscape,
    damageBounds,
    viewportBounds,
    centerPos,
  };
}
