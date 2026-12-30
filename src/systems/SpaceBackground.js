import Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { VISUAL_CONFIG } from '../config/VisualConfig.js';
import { randomRange } from '../utils/MathUtils.js';

/**
 * Animated 7-layer deep-space parallax battlefield background.
 * Strictly decorative: zero collisions, zero gameplay impact, stationary world,
 * reusable offscreen-canvas textures generated once, and clean teardown.
 *
 * Layers (back -> front, all behind gameplay objects):
 * 1. Deep space gradient + distant spiral galaxies
 * 2. Translucent drifting blue/purple nebula clouds
 * 3. Distant twinkling stars
 * 4. Nearby stars & drifting space dust
 * 5. Distant shaded planets & ringed moon
 * 6. Slowly rotating decorative asteroids
 * 7. Occasional shooting stars with glowing trails
 */
export class SpaceBackground {
  /**
   * @param {Phaser.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.w = GAME_CONFIG.width;
    this.h = GAME_CONFIG.height;
    this.q = VISUAL_CONFIG.quality;
    this.cfg = VISUAL_CONFIG.background;

    this.root = scene.add.container(0, 0);
    this.root.setDepth(-10);

    this.galaxies = [];
    this.nebulae = [];
    this.distantStars = [];
    this.nearStars = [];
    this.dust = [];
    this.planets = [];
    this.asteroids = [];
    this.activeStreaks = new Set();

    this.timeSec = 0;
    this.shootingStarTimerMs = randomRange(
      this.cfg.shootingStarMinIntervalMs,
      this.cfg.shootingStarMaxIntervalMs
    );

    this.ensureTextures();
    this.buildLayer1DeepSpace();
    if (this.q.enableNebula) this.buildLayer2Nebulae();
    this.buildLayer3DistantStars();
    this.buildLayer4NearStarsAndDust();
    if (this.q.enablePlanets) this.buildLayer5Planets();
    if (this.q.enableAsteroids) this.buildLayer6Asteroids();
  }

  ensureTextures() {
    this.createCanvasTexture('bg_space_base', this.w, this.h, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.72);
      grad.addColorStop(0, '#0b1428');
      grad.addColorStop(0.42, '#070d1b');
      grad.addColorStop(0.78, '#040710');
      grad.addColorStop(1, '#02040a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle atmospheric galactic band sweeping diagonally
      ctx.save();
      ctx.translate(w * 0.5, h * 0.48);
      ctx.rotate(-0.34);
      const band = ctx.createLinearGradient(0, -180, 0, 180);
      band.addColorStop(0, 'rgba(30, 58, 138, 0)');
      band.addColorStop(0.38, 'rgba(56, 38, 118, 0.14)');
      band.addColorStop(0.5, 'rgba(37, 99, 235, 0.11)');
      band.addColorStop(0.65, 'rgba(88, 28, 135, 0.10)');
      band.addColorStop(1, 'rgba(30, 58, 138, 0)');
      ctx.fillStyle = band;
      ctx.fillRect(-w, -180, w * 2, 360);
      ctx.restore();
    });

    this.createCanvasTexture('bg_galaxy', 180, 120, (ctx, w, h) => {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.28);
      ctx.scale(1, 0.58);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 72);
      g.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
      g.addColorStop(0.22, 'rgba(147, 197, 253, 0.28)');
      g.addColorStop(0.55, 'rgba(126, 34, 206, 0.12)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 72, 0, Math.PI * 2);
      ctx.fill();

      // Subtle spiral arms
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.18)';
      ctx.lineWidth = 4;
      for (let arm = 0; arm < 2; arm += 1) {
        ctx.beginPath();
        for (let t = 0; t < 2.8; t += 0.12) {
          const r = 8 + t * 22;
          const a = t * 1.4 + arm * Math.PI;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    });

    const createNebula = (key, colorInner, colorMid) => {
      this.createCanvasTexture(key, 380, 280, (ctx, w, h) => {
        const puffs = [
          { x: 190, y: 140, r: 125 },
          { x: 120, y: 118, r: 88 },
          { x: 256, y: 162, r: 96 },
          { x: 224, y: 95, r: 74 },
          { x: 150, y: 185, r: 78 },
        ];
        for (const p of puffs) {
          const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
          g.addColorStop(0, colorInner);
          g.addColorStop(0.48, colorMid);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    createNebula('bg_nebula_blue', 'rgba(37, 99, 235, 0.18)', 'rgba(29, 78, 216, 0.06)');
    createNebula('bg_nebula_purple', 'rgba(126, 34, 206, 0.17)', 'rgba(88, 28, 135, 0.06)');
    createNebula('bg_nebula_teal', 'rgba(14, 165, 233, 0.12)', 'rgba(12, 74, 110, 0.04)');

    this.createCanvasTexture('bg_star_soft', 16, 16, (ctx) => {
      const g = ctx.createRadialGradient(8, 8, 0.5, 8, 8, 7.5);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.32, 'rgba(219,234,254,0.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(8, 8, 7.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Ringed distant gas giant
    this.createCanvasTexture('bg_planet_ringed', 190, 150, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;

      // Back ring arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, 76, 18, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 14, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet sphere shaded top-left -> shadow bottom-right
      const pGrad = ctx.createRadialGradient(cx - 18, cy - 18, 4, cx, cy, 42);
      pGrad.addColorStop(0, '#60a5fa');
      pGrad.addColorStop(0.35, '#1e3a8a');
      pGrad.addColorStop(0.75, '#0f172a');
      pGrad.addColorStop(1, '#020617');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, Math.PI * 2);
      ctx.fill();

      // Subtle atmospheric rim glow
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 40, -2.5, -0.4);
      ctx.stroke();

      // Front ring arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, 76, 18, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 14, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    });

    // Distant violet-slate cratered moon
    this.createCanvasTexture('bg_planet_moon', 96, 96, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const g = ctx.createRadialGradient(cx - 12, cy - 12, 3, cx, cy, 34);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.38, '#64748b');
      g.addColorStop(0.78, '#1e293b');
      g.addColorStop(1, '#090d16');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();

      // Subtle craters
      const craters = [
        { x: -10, y: -6, r: 6 },
        { x: 9, y: 10, r: 7 },
        { x: 6, y: -12, r: 4 },
        { x: -8, y: 14, r: 3.5 },
      ];
      for (const c of craters) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.arc(cx + c.x, cy + c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Procedural cratered rocky asteroid
    this.createCanvasTexture('bg_asteroid', 48, 48, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const pts = [
        [-16, -8],
        [-6, -18],
        [8, -16],
        [18, -5],
        [15, 9],
        [4, 17],
        [-10, 15],
        [-19, 4],
      ];
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(cx + px, cy + py);
        else ctx.lineTo(cx + px, cy + py);
      });
      ctx.closePath();

      const g = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 22);
      g.addColorStop(0, '#64748b');
      g.addColorStop(0.55, '#334155');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.beginPath();
      ctx.arc(cx - 4, cy + 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 6, cy - 5, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  createCanvasTexture(key, width, height, drawFn) {
    if (this.scene.textures.exists(key)) {
      return;
    }
    const tex = this.scene.textures.createCanvas(key, width, height);
    const ctx = tex.getContext();
    drawFn(ctx, width, height);
    tex.refresh();
  }

  buildLayer1DeepSpace() {
    this.baseImage = this.scene.add.image(this.w / 2, this.h / 2, 'bg_space_base');
    this.root.add(this.baseImage);

    const galaxySpecs = [
      { x: 210, y: 150, scale: 0.72, alpha: 0.36, vx: 1.1, vy: 0.35 },
      { x: 1055, y: 540, scale: 0.58, alpha: 0.28, vx: -0.9, vy: 0.25 },
    ];
    for (const s of galaxySpecs) {
      const img = this.scene.add.image(s.x, s.y, 'bg_galaxy');
      img.setScale(s.scale);
      img.setAlpha(s.alpha);
      this.root.add(img);
      this.galaxies.push({ img, vx: s.vx, vy: s.vy });
    }
  }

  buildLayer2Nebulae() {
    const specs = [
      { key: 'bg_nebula_blue', x: 280, y: 210, scale: 1.45, alpha: 0.52, vx: 3.5, vy: 1.1 },
      { key: 'bg_nebula_purple', x: 960, y: 260, scale: 1.55, alpha: 0.48, vx: -3.2, vy: 0.9 },
      { key: 'bg_nebula_teal', x: 760, y: 560, scale: 1.3, alpha: 0.44, vx: 2.8, vy: -0.8 },
      { key: 'bg_nebula_purple', x: 260, y: 570, scale: 1.25, alpha: 0.38, vx: -2.4, vy: -0.6 },
    ];
    for (let i = 0; i < specs.length; i += 1) {
      const s = specs[i];
      const img = this.scene.add.image(s.x, s.y, s.key);
      img.setScale(s.scale);
      img.setAlpha(s.alpha);
      img.setBlendMode(Phaser.BlendModes.SCREEN);
      this.root.add(img);
      this.nebulae.push({
        img,
        baseAlpha: s.alpha,
        phase: i * 1.6,
        vx: s.vx,
        vy: s.vy,
      });
    }
  }

  buildLayer3DistantStars() {
    const count = Math.round(this.cfg.distantStarCount * this.q.particleDensity);
    const tints = [0xe2e8f0, 0xbfdbfe, 0xddd6fe, 0xcbd5e1];
    for (let i = 0; i < count; i += 1) {
      const s = this.scene.add.image(
        randomRange(0, this.w),
        randomRange(0, this.h),
        'bg_star_soft'
      );
      const scale = randomRange(0.08, 0.22);
      const baseAlpha = randomRange(0.22, 0.62);
      s.setScale(scale);
      s.setAlpha(baseAlpha);
      s.setTint(tints[i % tints.length]);
      this.root.add(s);
      this.distantStars.push({
        img: s,
        vx: randomRange(-2.6, -0.8),
        vy: randomRange(0.3, 1.1),
        baseAlpha,
        phase: randomRange(0, Math.PI * 2),
        twinkleSpeed: randomRange(0.6, 1.5),
      });
    }
  }

  buildLayer4NearStarsAndDust() {
    const starCount = Math.round(this.cfg.nearStarCount * this.q.particleDensity);
    for (let i = 0; i < starCount; i += 1) {
      const s = this.scene.add.image(
        randomRange(0, this.w),
        randomRange(0, this.h),
        'bg_star_soft'
      );
      const baseAlpha = randomRange(0.4, 0.85);
      s.setScale(randomRange(0.2, 0.36));
      s.setAlpha(baseAlpha);
      s.setTint(i % 4 === 0 ? 0xbae6fd : 0xf8fafc);
      this.root.add(s);
      this.nearStars.push({
        img: s,
        vx: randomRange(-7.5, -3.5),
        vy: randomRange(0.8, 2.2),
        baseAlpha,
        phase: randomRange(0, Math.PI * 2),
      });
    }

    const dustCount = Math.round(this.cfg.dustCount * this.q.particleDensity);
    for (let i = 0; i < dustCount; i += 1) {
      const d = this.scene.add.image(
        randomRange(0, this.w),
        randomRange(0, this.h),
        'bg_star_soft'
      );
      d.setScale(randomRange(0.35, 0.65));
      d.setAlpha(randomRange(0.04, 0.11));
      d.setTint(i % 2 === 0 ? 0x93c5fd : 0xc084fc);
      this.root.add(d);
      this.dust.push({
        img: d,
        vx: randomRange(-11, -5),
        vy: randomRange(1, 3.2),
      });
    }
  }

  buildLayer5Planets() {
    const ringed = this.scene.add.image(1108, 175, 'bg_planet_ringed');
    ringed.setScale(0.9);
    ringed.setAlpha(0.55);
    this.root.add(ringed);
    this.planets.push({ img: ringed, vx: -1.8, vy: 0.45 });

    const moon = this.scene.add.image(168, 560, 'bg_planet_moon');
    moon.setScale(0.75);
    moon.setAlpha(0.42);
    this.root.add(moon);
    this.planets.push({ img: moon, vx: -1.2, vy: 0.3 });
  }

  buildLayer6Asteroids() {
    const count = Math.round(this.cfg.asteroidCount * this.q.particleDensity);
    for (let i = 0; i < count; i += 1) {
      const a = this.scene.add.image(
        randomRange(0, this.w),
        randomRange(0, this.h),
        'bg_asteroid'
      );
      const scale = randomRange(0.32, 0.85);
      a.setScale(scale);
      a.setAlpha(randomRange(0.28, 0.56));
      a.setRotation(randomRange(0, Math.PI * 2));
      this.root.add(a);
      this.asteroids.push({
        img: a,
        vx: randomRange(-16, -6),
        vy: randomRange(-4, 6),
        rotSpeed: randomRange(-0.28, 0.28),
      });
    }
  }

  spawnShootingStar() {
    const startX = randomRange(this.w * 0.25, this.w + 40);
    const startY = randomRange(-20, this.h * 0.45);
    const angle = randomRange(Math.PI * 0.68, Math.PI * 0.88);
    const travelDist = randomRange(260, 460);
    const endX = startX + Math.cos(angle) * travelDist;
    const endY = startY + Math.sin(angle) * travelDist;

    const g = this.scene.add.graphics();
    g.setDepth(-9);
    g.lineStyle(2.2, 0xe0f2fe, 0.9);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-Math.cos(angle) * 68, -Math.sin(angle) * 68);
    g.strokePath();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, 0, 2.2);
    g.setPosition(startX, startY);
    g.setAlpha(0);

    this.activeStreaks.add(g);

    this.scene.tweens.add({
      targets: g,
      x: endX,
      y: endY,
      alpha: { from: 0.9, to: 0 },
      duration: randomRange(520, 820),
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.activeStreaks.delete(g);
        g.destroy();
      },
    });
  }

  /**
   * Adapts the animated space background seamlessly to any resized logical world
   * without stretching aspect ratios or duplicating layers.
   * @param {number} worldWidth
   * @param {number} worldHeight
   */
  resize(worldWidth, worldHeight) {
    this.w = worldWidth;
    this.h = worldHeight;

    if (this.baseImage) {
      this.baseImage.setPosition(worldWidth / 2, worldHeight / 2);
      const texW = this.baseImage.width || 1280;
      const texH = this.baseImage.height || 720;
      const coverScale = Math.max(worldWidth / texW, worldHeight / texH) * 1.04;
      this.baseImage.setScale(coverScale);
    }

    // Wrap any decorative objects outside the new viewport cleanly inside.
    for (const g of this.galaxies) this.wrapPosition(g.img, 120);
    for (const n of this.nebulae) this.wrapPosition(n.img, 240);
    for (const s of this.distantStars) this.wrapPosition(s.img, 10);
    for (const s of this.nearStars) this.wrapPosition(s.img, 16);
    for (const d of this.dust) this.wrapPosition(d.img, 20);
    for (const p of this.planets) this.wrapPosition(p.img, 130);
    for (const a of this.asteroids) this.wrapPosition(a.img, 40);
  }

  wrapPosition(img, pad = 60) {
    if (img.x < -pad) img.x = this.w + pad;
    else if (img.x > this.w + pad) img.x = -pad;
    if (img.y < -pad) img.y = this.h + pad;
    else if (img.y > this.h + pad) img.y = -pad;
  }

  /**
   * Advances parallax drift, gentle star twinkle, asteroid spin, and shooting stars.
   * @param {number} deltaMs
   */
  update(deltaMs) {
    const dt = deltaMs / 1000;
    this.timeSec += dt;

    for (const g of this.galaxies) {
      g.img.x += g.vx * dt;
      g.img.y += g.vy * dt;
      this.wrapPosition(g.img, 120);
    }

    for (const n of this.nebulae) {
      n.img.x += n.vx * dt;
      n.img.y += n.vy * dt;
      n.img.setAlpha(n.baseAlpha * (0.88 + 0.12 * Math.sin(this.timeSec * 0.35 + n.phase)));
      this.wrapPosition(n.img, 240);
    }

    for (const s of this.distantStars) {
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;
      s.img.setAlpha(
        s.baseAlpha * (0.76 + 0.24 * Math.sin(this.timeSec * s.twinkleSpeed + s.phase))
      );
      this.wrapPosition(s.img, 10);
    }

    for (const s of this.nearStars) {
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;
      s.img.setAlpha(s.baseAlpha * (0.82 + 0.18 * Math.sin(this.timeSec * 1.1 + s.phase)));
      this.wrapPosition(s.img, 16);
    }

    for (const d of this.dust) {
      d.img.x += d.vx * dt;
      d.img.y += d.vy * dt;
      this.wrapPosition(d.img, 20);
    }

    for (const p of this.planets) {
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      this.wrapPosition(p.img, 130);
    }

    for (const a of this.asteroids) {
      a.img.x += a.vx * dt;
      a.img.y += a.vy * dt;
      a.img.rotation += a.rotSpeed * dt;
      this.wrapPosition(a.img, 40);
    }

    if (this.q.enableShootingStars) {
      this.shootingStarTimerMs -= deltaMs;
      if (this.shootingStarTimerMs <= 0) {
        this.spawnShootingStar();
        this.shootingStarTimerMs = randomRange(
          this.cfg.shootingStarMinIntervalMs,
          this.cfg.shootingStarMaxIntervalMs
        );
      }
    }
  }

  destroy() {
    for (const g of this.activeStreaks) {
      this.scene.tweens.killTweensOf(g);
      g.destroy();
    }
    this.activeStreaks.clear();
    this.root.destroy(true);
  }
}
