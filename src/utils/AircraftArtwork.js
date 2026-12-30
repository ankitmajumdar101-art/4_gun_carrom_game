import { BOMB_CONFIGS, BOMB_TYPES } from '../config/BombConfig.js';
import { ENEMY_TYPE_IDS, ENEMY_TYPES_BY_ID } from '../config/EnemyTypeConfig.js';
import { POWER_UP_IDS, POWER_UP_TYPES_BY_ID } from '../config/PowerUpConfig.js';

/**
 * Procedural HTML5 Canvas 2D artwork generator producing detailed, realistic
 * top-down metallic fighter aircraft, futuristic RGB support spacecraft,
 * specialized science-fiction bombs, and glowing plasma ammunition.
 *
 * All textures are generated ONCE at startup with consistent top-left
 * directional lighting and reused throughout gameplay (zero per-frame generation).
 */

function makeCanvasTex(scene, key, w, h, drawFn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  drawFn(ctx, w, h);
  tex.refresh();
}

function drawMetallicPolygon(ctx, pts, topColor, midColor, botColor, edgeColor) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();

  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const grad = ctx.createLinearGradient(0, minY, 0, maxY);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, botColor);
  ctx.fillStyle = grad;
  ctx.fill();

  if (edgeColor) {
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

function drawCanopy(ctx, cx, cy, rx, ry, tintHex) {
  const g = ctx.createRadialGradient(cx + rx * 0.2, cy - ry * 0.35, 0.5, cx, cy, rx);
  g.addColorStop(0, '#e0f2fe');
  g.addColorStop(0.28, tintHex);
  g.addColorStop(0.75, '#0f172a');
  g.addColorStop(1, '#020617');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.48)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Glass reflection streak
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.16, cy - ry * 0.35, rx * 0.42, ry * 0.18, -0.1, 0, Math.PI);
  ctx.stroke();
}

function drawThrusterFlame(ctx, x, y, len, rad, outerRgba, innerRgba) {
  const g = ctx.createRadialGradient(x - len * 0.1, y, 0.5, x - len * 0.45, y, len);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.35, outerRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x - len * 0.4, y, len * 0.65, rad, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Generates realistic top-down textures for all 5 normal enemy aircraft.
 */
export function ensureEnemyAircraftTextures(scene) {
  // 1. SCOUT — Sleek silver-grey brushed titanium recon jet (#94A3B8)
  const scoutCfg = ENEMY_TYPES_BY_ID[ENEMY_TYPE_IDS.SCOUT];
  makeCanvasTex(scene, scoutCfg.textureKey, 64, 52, (ctx, w, h) => {
    const cx = w / 2 + 2;
    const cy = h / 2;

    drawThrusterFlame(ctx, cx - 20, cy, 14, 4.5, 'rgba(96, 165, 250, 0.85)', 'rgba(240, 249, 255, 1)');

    // Drop shadow offset
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy + 3, 21, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Swept slender recon wings
    drawMetallicPolygon(
      ctx,
      [
        [cx + 6, cy - 2],
        [cx - 8, cy - 21],
        [cx - 13, cy - 20],
        [cx - 6, cy - 3],
        [cx - 6, cy + 3],
        [cx - 13, cy + 20],
        [cx - 8, cy + 21],
        [cx + 6, cy + 2],
      ],
      '#cbd5e1',
      '#94a3b8',
      '#475569',
      'rgba(241, 245, 249, 0.55)'
    );

    // Twin sleek tail fins
    drawMetallicPolygon(
      ctx,
      [
        [cx - 12, cy - 2],
        [cx - 23, cy - 10],
        [cx - 25, cy - 8],
        [cx - 18, cy - 1],
        [cx - 18, cy + 1],
        [cx - 25, cy + 8],
        [cx - 23, cy + 10],
        [cx - 12, cy + 2],
      ],
      '#e2e8f0',
      '#64748b',
      '#334155',
      'rgba(248, 250, 252, 0.45)'
    );

    // Slim fuselage
    drawMetallicPolygon(
      ctx,
      [
        [cx + 26, cy],
        [cx + 12, cy - 4.5],
        [cx - 19, cy - 3.8],
        [cx - 22, cy - 2.4],
        [cx - 22, cy + 2.4],
        [cx - 19, cy + 3.8],
        [cx + 12, cy + 4.5],
      ],
      '#f1f5f9',
      '#94a3b8',
      '#475569',
      '#e2e8f0'
    );

    // Silver panel seam lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx - 5, cy - 15);
    ctx.lineTo(cx - 5, cy + 15);
    ctx.stroke();

    // Nozzle ring
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 23, cy - 2.8, 3, 5.6);

    drawCanopy(ctx, cx + 6, cy, 7.5, 2.7, '#38bdf8');
  });

  // 2. BARREL JAMMER — Rugged twin-engine gunmetal strike fighter with #EAB308 accents
  const jammerCfg = ENEMY_TYPES_BY_ID[ENEMY_TYPE_IDS.BARREL_JAMMER];
  makeCanvasTex(scene, jammerCfg.textureKey, 68, 60, (ctx, w, h) => {
    const cx = w / 2 + 1;
    const cy = h / 2;

    drawThrusterFlame(ctx, cx - 21, cy - 6, 13, 4, 'rgba(234, 179, 8, 0.85)', 'rgba(254, 249, 195, 1)');
    drawThrusterFlame(ctx, cx - 21, cy + 6, 13, 4, 'rgba(234, 179, 8, 0.85)', 'rgba(254, 249, 195, 1)');

    // Wide mechanical wings
    drawMetallicPolygon(
      ctx,
      [
        [cx + 6, cy - 6],
        [cx + 1, cy - 25],
        [cx - 11, cy - 23],
        [cx - 13, cy + 23],
        [cx + 1, cy + 25],
        [cx + 6, cy + 6],
      ],
      '#475569',
      '#334155',
      '#1e293b',
      'rgba(234, 179, 8, 0.65)'
    );

    // Yellow hazard wing plates
    ctx.fillStyle = '#eab308';
    ctx.fillRect(cx - 7, cy - 22, 8, 10);
    ctx.fillRect(cx - 7, cy + 12, 8, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 7, cy - 17, 2.5, 4);
    ctx.fillRect(cx - 7, cy + 13, 2.5, 4);

    // Under-wing ordnance jam pods
    for (const py of [-16, 16]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 3, cy + py - 3.5, 14, 7);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 3, cy + py - 3.5, 14, 7);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx + 8, cy + py - 2, 3, 4);
    }

    // Rear horizontal stabilizer
    drawMetallicPolygon(
      ctx,
      [
        [cx - 15, cy - 13],
        [cx - 24, cy - 14],
        [cx - 24, cy + 14],
        [cx - 15, cy + 13],
      ],
      '#64748b',
      '#334155',
      '#0f172a',
      'rgba(250, 204, 21, 0.45)'
    );

    // Heavy twin-engine fuselage
    drawMetallicPolygon(
      ctx,
      [
        [cx + 25, cy],
        [cx + 15, cy - 7.5],
        [cx - 18, cy - 8],
        [cx - 22, cy - 5],
        [cx - 22, cy + 5],
        [cx - 18, cy + 8],
        [cx + 15, cy + 7.5],
      ],
      '#fde047',
      '#eab308',
      '#a16207',
      '#fef9c3'
    );

    // Dark mechanical armor spine
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 16, cy - 3.8, 22, 7.6);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(cx - 16, cy - 3.8, 22, 7.6);

    drawCanopy(ctx, cx + 8, cy, 6.8, 3.6, '#facc15');
  });

  // 3. ROTATION DISABLER — Futuristic electric-blue delta-wing interceptor (#0EA5E9)
  const rotCfg = ENEMY_TYPES_BY_ID[ENEMY_TYPE_IDS.ROTATION_DISABLER];
  makeCanvasTex(scene, rotCfg.textureKey, 68, 62, (ctx, w, h) => {
    const cx = w / 2 + 2;
    const cy = h / 2;

    drawThrusterFlame(ctx, cx - 18, cy, 18, 6, 'rgba(14, 165, 233, 0.9)', 'rgba(224, 242, 254, 1)');

    // Sleek stealth delta wing
    drawMetallicPolygon(
      ctx,
      [
        [cx + 26, cy],
        [cx - 16, cy - 26],
        [cx - 11, cy - 10],
        [cx - 18, cy - 5],
        [cx - 18, cy + 5],
        [cx - 11, cy + 10],
        [cx - 16, cy + 26],
      ],
      '#334155',
      '#1e293b',
      '#0f172a',
      '#7dd3fc'
    );

    // Inner electric-blue armor delta overlay
    drawMetallicPolygon(
      ctx,
      [
        [cx + 21, cy],
        [cx - 11, cy - 19],
        [cx - 7, cy],
        [cx - 11, cy + 19],
      ],
      '#7dd3fc',
      '#0ea5e9',
      '#0369a1',
      '#e0f2fe'
    );

    // Illuminated EMP wing channels
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 16);
    ctx.lineTo(cx + 12, cy - 3);
    ctx.moveTo(cx - 10, cy + 16);
    ctx.lineTo(cx + 12, cy + 3);
    ctx.stroke();

    // Central EMP ring core
    ctx.fillStyle = '#082f49';
    ctx.beginPath();
    ctx.arc(cx - 1, cy, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawCanopy(ctx, cx + 10, cy, 6.2, 2.8, '#38bdf8');
  });

  // 4. BULLET DISRUPTOR — Dark stealth asymmetric angular e-warfare craft (#A855F7)
  const disCfg = ENEMY_TYPES_BY_ID[ENEMY_TYPE_IDS.BULLET_DISRUPTOR];
  makeCanvasTex(scene, disCfg.textureKey, 70, 62, (ctx, w, h) => {
    const cx = w / 2 + 2;
    const cy = h / 2;

    drawThrusterFlame(ctx, cx - 21, cy - 1, 16, 5.2, 'rgba(168, 85, 247, 0.9)', 'rgba(250, 232, 255, 1)');

    // Distinct asymmetric angular composite wings
    drawMetallicPolygon(
      ctx,
      [
        [cx + 14, cy - 3],
        [cx + 7, cy - 26],
        [cx - 4, cy - 20],
        [cx - 13, cy - 5],
        [cx - 22, cy - 7],
        [cx - 18, cy + 5],
        [cx - 22, cy + 23],
        [cx - 7, cy + 18],
        [cx + 3, cy + 25],
        [cx + 5, cy + 7],
      ],
      '#3b0764',
      '#1e1b4b',
      '#0f172a',
      '#d8b4fe'
    );

    // Purple electronic hull deck
    drawMetallicPolygon(
      ctx,
      [
        [cx + 26, cy - 1],
        [cx + 9, cy - 7.5],
        [cx - 17, cy - 6],
        [cx - 16, cy + 5.5],
        [cx + 9, cy + 7],
      ],
      '#d8b4fe',
      '#a855f7',
      '#6b21a8',
      '#f3e8ff'
    );

    // Glowing asymmetric e-warfare emitter nodes
    const nodes = [
      [cx + 5, cy - 19],
      [cx - 14, cy + 17],
    ];
    for (const [nx, ny] of nodes) {
      const ng = ctx.createRadialGradient(nx, ny, 0.5, nx, ny, 7);
      ng.addColorStop(0, '#fae8ff');
      ng.addColorStop(0.5, '#c084fc');
      ng.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCanopy(ctx, cx + 6, cy - 0.5, 6.8, 3.0, '#e879f9');
  });

  // 5. HEAVY DESTROYER — Massive quad-engine armoured bomber (#EF4444)
  const heavyCfg = ENEMY_TYPES_BY_ID[ENEMY_TYPE_IDS.HEAVY_DESTROYER];
  makeCanvasTex(scene, heavyCfg.textureKey, 96, 88, (ctx, w, h) => {
    const cx = w / 2 + 2;
    const cy = h / 2;

    for (const ny of [-24, -12, 12, 24]) {
      drawThrusterFlame(ctx, cx - 20, cy + ny, 16, 4.5, 'rgba(249, 115, 22, 0.9)', 'rgba(254, 240, 138, 1)');
    }

    // Broad armored bomber main wing
    drawMetallicPolygon(
      ctx,
      [
        [cx + 15, cy - 7],
        [cx + 3, cy - 39],
        [cx - 14, cy - 36],
        [cx - 17, cy + 36],
        [cx + 3, cy + 39],
        [cx + 15, cy + 7],
      ],
      '#475569',
      '#1e293b',
      '#0f172a',
      '#f87171'
    );

    // Crimson armored wing plates
    drawMetallicPolygon(
      ctx,
      [
        [cx + 11, cy - 6],
        [cx + 1, cy - 34],
        [cx - 11, cy - 31],
        [cx - 11, cy + 31],
        [cx + 1, cy + 34],
        [cx + 11, cy + 6],
      ],
      '#f87171',
      '#ef4444',
      '#991b1b',
      '#fecaca'
    );

    // Four heavy turbine nacelles
    for (const ny of [-24, -12, 12, 24]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 19, cy + ny - 4, 25, 8);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 19, cy + ny - 4, 25, 8);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx + 2, cy + ny - 2.5, 3, 5);
    }

    // Heavy rear stabilizer
    drawMetallicPolygon(
      ctx,
      [
        [cx - 19, cy - 2],
        [cx - 33, cy - 20],
        [cx - 39, cy - 17],
        [cx - 33, cy],
        [cx - 39, cy + 17],
        [cx - 33, cy + 20],
        [cx - 19, cy + 2],
      ],
      '#7f1d1d',
      '#450a0a',
      '#1e293b',
      'rgba(248, 113, 113, 0.7)'
    );

    // Massive reinforced central hull
    drawMetallicPolygon(
      ctx,
      [
        [cx + 36, cy],
        [cx + 21, cy - 11],
        [cx - 27, cy - 10],
        [cx - 35, cy - 6],
        [cx - 35, cy + 6],
        [cx - 27, cy + 10],
        [cx + 21, cy + 11],
      ],
      '#fca5a5',
      '#dc2626',
      '#7f1d1d',
      '#fecaca'
    );

    // Armored dorsal bay & panel lines
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 22, cy - 6.5, 30, 13);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 22, cy - 6.5, 30, 13);
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 6.5);
    ctx.lineTo(cx - 7, cy + 6.5);
    ctx.stroke();

    drawCanopy(ctx, cx + 15, cy, 8.5, 4.8, '#f87171');
  });
}

/**
 * Generates premium futuristic metallic silhouettes + additive RGB neon outline layers
 * for all 6 special power-up aircraft.
 */
export function ensurePowerUpAircraftTextures(scene) {
  const buildPair = (typeCfg, w, h, ptsFn) => {
    const cx = w / 2;
    const cy = h / 2;

    makeCanvasTex(scene, typeCfg.textureKey, w, h, (ctx) => {
      const pts = ptsFn(cx, cy);
      // Brushed dark-titanium futuristic hull
      drawMetallicPolygon(ctx, pts, '#334155', '#1e293b', '#0f172a', '#e2e8f0');

      // Recessed inner panel highlight
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.72, 0.72);
      ctx.translate(-cx, -cy);
      drawMetallicPolygon(ctx, pts, '#1f2937', '#0f172a', '#020617', typeCfg.symbolColor);
      ctx.restore();

      // Identification glow core behind upright symbol badge
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 16);
      g.addColorStop(0, `${typeCfg.symbolColor}cc`);
      g.addColorStop(0.55, `${typeCfg.symbolColor}44`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();

      // Twin futuristic rear engine intakes
      ctx.fillStyle = '#020617';
      ctx.fillRect(cx - 21, cy - 7, 5, 4);
      ctx.fillRect(cx - 21, cy + 3, 5, 4);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx - 21, cy - 6, 2, 2);
      ctx.fillRect(cx - 21, cy + 4, 2, 2);
    });

    makeCanvasTex(scene, typeCfg.outlineTextureKey, w, h, (ctx) => {
      const pts = ptsFn(cx, cy);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    });
  };

  buildPair(POWER_UP_TYPES_BY_ID[POWER_UP_IDS.REPAIR], 76, 68, (cx, cy) => [
    [cx + 26, cy - 10],
    [cx + 14, cy - 23],
    [cx - 16, cy - 23],
    [cx - 25, cy - 11],
    [cx - 25, cy + 11],
    [cx - 16, cy + 23],
    [cx + 14, cy + 23],
    [cx + 26, cy + 10],
  ]);

  buildPair(POWER_UP_TYPES_BY_ID[POWER_UP_IDS.SHIELD], 78, 74, (cx, cy) => [
    [cx + 29, cy],
    [cx + 14, cy - 24],
    [cx - 8, cy - 30],
    [cx - 24, cy - 17],
    [cx - 17, cy],
    [cx - 24, cy + 17],
    [cx - 8, cy + 30],
    [cx + 14, cy + 24],
  ]);

  buildPair(POWER_UP_TYPES_BY_ID[POWER_UP_IDS.RAPID_FIRE], 80, 66, (cx, cy) => [
    [cx + 33, cy],
    [cx + 7, cy - 8],
    [cx + 11, cy - 25],
    [cx - 11, cy - 17],
    [cx - 27, cy - 9],
    [cx - 20, cy],
    [cx - 27, cy + 9],
    [cx - 11, cy + 17],
    [cx + 11, cy + 25],
    [cx + 7, cy + 8],
  ]);

  buildPair(POWER_UP_TYPES_BY_ID[POWER_UP_IDS.MULTI_SHOT], 78, 74, (cx, cy) => [
    [cx + 30, cy],
    [cx + 11, cy - 7],
    [cx + 24, cy - 24],
    [cx + 6, cy - 28],
    [cx - 15, cy - 17],
    [cx - 24, cy - 21],
    [cx - 21, cy],
    [cx - 24, cy + 21],
    [cx - 15, cy + 17],
    [cx + 6, cy + 28],
    [cx + 24, cy + 24],
    [cx + 11, cy + 7],
  ]);

  buildPair(POWER_UP_TYPES_BY_ID[POWER_UP_IDS.FREEZE], 74, 74, (cx, cy) => {
    const pts = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI) / 6;
      const r = i % 2 === 0 ? 29 : 16;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  });

  buildPair(POWER_UP_TYPES_BY_ID[POWER_UP_IDS.BONUS], 76, 72, (cx, cy) => [
    [cx + 31, cy],
    [cx + 2, cy - 28],
    [cx - 26, cy - 12],
    [cx - 19, cy],
    [cx - 26, cy + 12],
    [cx + 2, cy + 28],
  ]);
}

/**
 * Generates detailed science-fiction projectile textures for all 4 enemy bombs.
 */
export function ensureBombTextures(scene) {
  // 1. Barrel Jammer — Yellow illuminated mechanical hex clamp pod
  makeCanvasTex(scene, BOMB_CONFIGS[BOMB_TYPES.BARREL_JAM].textureKey, 34, 34, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 16);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.7)');
    glow.addColorStop(1, 'rgba(234, 179, 8, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * 10;
      const py = cy + Math.sin(a) * 10;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.55, '#eab308');
    g.addColorStop(1, '#713f12');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 4.2, cy - 4.2);
    ctx.lineTo(cx + 4.2, cy + 4.2);
    ctx.moveTo(cx + 4.2, cy - 4.2);
    ctx.lineTo(cx - 4.2, cy + 4.2);
    ctx.stroke();
  });

  // 2. Rotation Disabler — Blue electrical EMP orb with metallic prongs
  makeCanvasTex(scene, BOMB_CONFIGS[BOMB_TYPES.ROTATION_DISABLE].textureKey, 36, 36, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 17);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.8)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();

    // Metallic stabilizer prongs
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(cx - 1.8, cy - 13, 3.6, 5);
    ctx.fillRect(cx - 1.8, cy + 8, 3.6, 5);
    ctx.fillRect(cx - 13, cy - 1.8, 5, 3.6);
    ctx.fillRect(cx + 8, cy - 1.8, 5, 3.6);

    const g = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 10.5);
    g.addColorStop(0, '#f0f9ff');
    g.addColorStop(0.45, '#0ea5e9');
    g.addColorStop(1, '#082f49');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 10.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 3. Bullet Disruptor — Purple crystal energy mine with zigzag core
  makeCanvasTex(scene, BOMB_CONFIGS[BOMB_TYPES.BULLET_DISRUPTION].textureKey, 36, 36, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 17);
    glow.addColorStop(0, 'rgba(192, 132, 252, 0.78)');
    glow.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx - 12, cy);
    ctx.closePath();
    const g = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 12);
    g.addColorStop(0, '#fae8ff');
    g.addColorStop(0.5, '#a855f7');
    g.addColorStop(1, '#3b0764');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + 1);
    ctx.lineTo(cx - 2.5, cy - 3.5);
    ctx.lineTo(cx + 2, cy + 3.5);
    ctx.lineTo(cx + 6, cy - 1);
    ctx.stroke();
  });

  // 4. Heavy Destroyer — Large crimson armored missile warhead
  makeCanvasTex(scene, BOMB_CONFIGS[BOMB_TYPES.HEALTH_DAMAGE].textureKey, 46, 42, (ctx, w, h) => {
    const cx = w / 2 + 1;
    const cy = h / 2;

    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 20);
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.72)');
    glow.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();

    // Rear fins
    drawMetallicPolygon(
      ctx,
      [
        [cx - 8, cy],
        [cx - 18, cy - 11],
        [cx - 13, cy - 11],
        [cx - 4, cy],
        [cx - 13, cy + 11],
        [cx - 18, cy + 11],
      ],
      '#991b1b',
      '#450a0a',
      '#0f172a',
      '#f87171'
    );

    // Armored warhead casing
    ctx.beginPath();
    ctx.ellipse(cx, cy, 13.5, 9.5, 0, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(cx, cy - 10, cx, cy + 10);
    g.addColorStop(0, '#f87171');
    g.addColorStop(0.45, '#dc2626');
    g.addColorStop(1, '#450a0a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Dark hazard band + bright seeker tip
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 5, cy - 8.5, 5, 17);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx + 7.5, cy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Generates crisp directional plasma ammunition textures for normal & disrupted shots.
 */
export function ensureBulletTextures(scene, normalKey, disruptedKey) {
  const buildPlasma = (key, trailRgba, midHex, coreHex) => {
    makeCanvasTex(scene, key, 34, 22, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;

      // Directional tapering glow tail
      const trail = ctx.createLinearGradient(cx - 15, cy, cx + 10, cy);
      trail.addColorStop(0, 'rgba(0,0,0,0)');
      trail.addColorStop(0.55, trailRgba);
      trail.addColorStop(1, midHex);
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.ellipse(cx - 1, cy, 14, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Solid energy core
      ctx.fillStyle = midHex;
      ctx.beginPath();
      ctx.ellipse(cx + 3, cy, 8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright white-hot plasma head
      ctx.fillStyle = coreHex;
      ctx.beginPath();
      ctx.ellipse(cx + 5.5, cy, 5.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  buildPlasma(normalKey, 'rgba(249, 115, 22, 0.55)', '#fbbf24', '#fefce8');
  buildPlasma(disruptedKey, 'rgba(126, 34, 206, 0.6)', '#c084fc', '#faf5ff');
}
