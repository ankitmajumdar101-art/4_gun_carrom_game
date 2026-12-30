# 4-Gun Rotational Shooter (Phase 5)

A polished, browser-based top-down 2D science-fiction space defence arcade game built with **Phaser.js** and **Vite**. Phase 5 upgrades the full visual presentation, adds an **aircraft restricted zone with smooth predictive avoidance**, introduces a **7-layer animated deep-space parallax background**, upgrades all **11 aircraft** and the **central 4-barrel turret** to detailed procedural metallic artwork, and enhances VFX, recoil, damage states, and holographic UI styling.

## Technology Stack

- **Phaser.js** (`^3.90.0`) — 2D rendering, Arcade Physics, scaling, particles, tweens, and UI
- **HTML5 Canvas 2D API** — offscreen procedural metallic textures, planets, nebulae, bombs, and plasma projectiles
- **Web Audio API** — procedural arcade sound effects (zero external audio files)
- **JavaScript (ES6+ Modules)**, **HTML5**, **CSS3**, **Vite** (`^6.2.0`)

See [ASSET_CREDITS.md](./ASSET_CREDITS.md) for asset provenance and licensing (100% original procedural project assets).

## Installation & Running

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Production build & preview:

```bash
npm run build
npm run preview
```

## Game Controls

| Action | Input |
| --- | --- |
| Rotate clockwise | `Right Arrow`, `Up Arrow`, or Mouse Scroll Up |
| Rotate anticlockwise | `Left Arrow`, `Down Arrow`, or Mouse Scroll Down |
| Fire volley (all unblocked barrels) | `Left Mouse Button`, `Right Mouse Button`, or `Enter` |
| Toggle sound effects | Click `SFX` / `MUTE` button (top-right corner) |

## Project Structure

```text
4_gun_carrom_game/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── ASSET_CREDITS.md
├── public/assets/
└── src/
    ├── main.js
    ├── style.css
    ├── config/
    │   ├── gameConfig.js
    │   ├── VisualConfig.js
    │   ├── EnemyTypeConfig.js
    │   ├── BombConfig.js
    │   ├── DifficultyConfig.js
    │   ├── ScoreConfig.js
    │   └── PowerUpConfig.js
    ├── scenes/
    │   └── GameScene.js
    ├── entities/
    │   ├── Turret.js
    │   ├── Bullet.js
    │   ├── EnemyAircraft.js
    │   ├── EnemyBomb.js
    │   └── PowerUpAircraft.js
    ├── systems/
    │   ├── InputSystem.js
    │   ├── BulletSystem.js
    │   ├── EnemySpawner.js
    │   ├── BombSystem.js
    │   ├── StatusEffectSystem.js
    │   ├── HealthSystem.js
    │   ├── DifficultySystem.js
    │   ├── ScoreSystem.js
    │   ├── PowerUpSystem.js
    │   ├── PowerUpSpawner.js
    │   ├── SpaceBackground.js
    │   └── AudioSystem.js
    ├── ui/
    │   ├── HUD.js
    │   ├── PowerUpHUD.js
    │   └── GameOverUI.js
    └── utils/
        ├── MathUtils.js
        ├── RestrictedZoneAvoidance.js
        ├── AircraftArtwork.js
        └── EffectsManager.js
```

## Phase 5 Highlights

### 1. Aircraft Restricted Zone (`180 px`)
- Derived dynamically from the existing inner (`120 px`) and outer (`240 px`) surrounding radar circles:
  `restrictedRadius = innerRadius + (outerRadius - innerRadius) × 0.5 = 180 px`
- Applies to the **complete collision shape** (+ `14 px` safety margin) of all **5 normal enemy aircraft** and all **6 RGB power-up aircraft**.
- Predictive tangent steering (`src/utils/RestrictedZoneAvoidance.js`) keeps a consistent turn side per aircraft so planes smoothly curve around the zone and resume their flight paths without teleporting, bouncing, oscillating, or getting stuck.
- A hard non-penetration guard prevents violation even during low frame rates / lag spikes.
- **Enemy bombs** and **player bullets** travel freely through the restricted zone; the zone is strictly distinct from the temporary cyan Shield power-up.

### 2. 7-Layer Animated Deep-Space Parallax Background (`SpaceBackground.js`)
1. Deep space gradient + distant spiral galaxies
2. Drifting translucent blue/purple/teal nebula clouds
3. Distant twinkling stars
4. Nearby stars & floating space dust
5. Distant shaded ringed gas giant & cratered moon
6. Slowly rotating cratered asteroids
7. Occasional shooting stars with glowing trails

Strictly decorative: zero collisions, zero interference with gameplay or camera coordinates.

### 3. Upgraded Aircraft, Turret & VFX
- **5 realistic top-down metallic enemy fighters** (`src/utils/AircraftArtwork.js`): Scout (`#94A3B8`), Barrel Jammer (`#EAB308`), Rotation Disabler (`#0EA5E9`), Bullet Disruptor (`#A855F7`), Heavy Destroyer (`#EF4444`) with brushed gradients, panel seams, tinted canopy reflections, thruster flames, subtle visual banking on turns, and exhaust trails.
- **6 futuristic RGB support spacecraft**: detailed metallic hulls with smooth rainbow additive outlines, upright colored symbols, and rainbow exhaust trails.
- **Central 4-barrel space-defence turret** (`Turret.js`): octagonal armored pedestal, rotating gunmetal platform, glowing animated reactor core, **per-barrel visual recoil animation**, muzzle sparks, and **dynamic HP damage visuals** (clean → scratches → scorch/smoke → pulsing red critical warnings, updated dynamically on healing).
- **Enhanced projectiles & explosions** (`EffectsManager.js`): directional plasma bolts, detailed sci-fi bombs, explosion flashes, sparks, rotating metallic debris shards, fading smoke puffs, rainbow power-up bursts, and layered Game Over turret destruction.
- **Holographic sci-fi HUD & Game Over**: dark translucent glass panels, cyan borders, smooth animated HP bar transitions, subtle score-pop scale bounce, and animated Game Over card.

## Existing Gameplay Summary (Phases 1–4)

- **Progressive difficulty stages** (`0 s` Easy → `20 s` Beginner → `40 s` Medium → `60 s` Hard → `90 s+` Extreme).
- **Enemy bombs** (`90`, `80`, `75`, `60 px/s`): Barrel Jam (`2 s` per hit rotated barrel), Rotation Disable (`2 s`), Bullet Disruption (`3 s` zigzag), Heavy Destructive (`15–25 HP`).
- **RGB power-ups** (first spawn `15 s`, interval `15–25 s`, max `1` active, `40–60 px/s`): Repair (`+25 HP`), Shield (`10 s`), Rapid Fire (`10 s`, `0.4×` cooldown), Triple Shot (`8 s`, `3` bullets @ `±12°`), Time Slow (`8 s`, `0.5×` enemy/bomb speed), Double Score (`15 s`, `2×` points).
- **Scoring & Audio**: `+10/+20/+30/+40/+60` aircraft, `+5` bomb neutralization, `localStorage` high score & mute preference, procedural Web Audio SFX (`50%` default master volume).

## Visual Quality Settings

Internal quality toggles and the disabled production restricted-zone debug flag live in `src/config/VisualConfig.js`.
