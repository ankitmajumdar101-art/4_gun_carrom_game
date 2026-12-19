# 4-Gun Rotational Shooter (Phase 1 Prototype)

A browser-based, top-down 2D rotational shooting game built with **Phaser.js** and **Vite**. Phase 1 implements the core mechanical prototype: a fixed central four-barrel firing machine that rotates freely in 360 degrees, fires synchronized four-barrel volleys inside a clearly marked rectangular damage boundary, and intercepts incoming enemy fighter aircraft.

## Technology Stack

- **Phaser.js** (`^3.90.0`) — 2D rendering, Arcade Physics, scaling, and particles
- **JavaScript (ES6+ Modules)**
- **HTML5 & CSS3**
- **Vite** (`^6.2.0`) — development server and production bundler
- **Node.js & npm** — dependency management

No external image assets, backend services, or UI frameworks are used in Phase 1; all graphics and particle effects are generated procedurally.

## Installation & Running

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

To create a production build:

```bash
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## Game Controls

| Action | Input |
| --- | --- |
| Rotate clockwise | `Right Arrow`, `Up Arrow`, or Mouse Scroll Up |
| Rotate anticlockwise | `Left Arrow`, `Down Arrow`, or Mouse Scroll Down |
| Fire 4-barrel volley | `Left Mouse Button`, `Right Mouse Button`, or `Enter` |

Notes:

- Holding an arrow key produces continuous, frame-rate-independent rotation.
- Mouse scrolling rotates incrementally (smoothed across each step).
- Holding a fire input does **not** auto-fire; each press/click fires one volley (subject to the minimum cooldown).
- Default arrow-key scrolling, wheel scrolling, and right-click context menus are suppressed while interacting with the game canvas.
- The turret remains permanently fixed at the battlefield center `(640, 360)`.

## Project Structure

```text
4_gun_carrom_game/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── public/
│   └── assets/
└── src/
    ├── main.js
    ├── style.css
    ├── config/
    │   └── gameConfig.js
    ├── scenes/
    │   └── GameScene.js
    ├── entities/
    │   ├── Turret.js
    │   ├── Bullet.js
    │   └── EnemyAircraft.js
    ├── systems/
    │   ├── InputSystem.js
    │   ├── BulletSystem.js
    │   └── EnemySpawner.js
    └── utils/
        └── MathUtils.js
```

## Implemented Phase 1 Features

- Fixed `1280 × 720` logical battlefield with aspect-ratio-preserving responsive scaling (`Phaser.Scale.FIT`).
- Dark tactical grid with a prominent rectangular bullet damage boundary and corner brackets.
- Stationary center-mounted 4-barrel mechanical turret starting diagonally (`45°`, `135°`, `225°`, `315°`).
- Smooth, unlimited 360° keyboard and mouse-wheel rotation with simultaneous firing support.
- Synchronized 4-barrel volleys spawning bullets from each barrel's exact world muzzle tip with muzzle flashes.
- Pooled glowing yellow/orange projectiles confined strictly inside the bullet damage boundary.
- Red top-down enemy fighter aircraft spawning off-screen from multiple directions with straight, diagonal, and gently curved flight paths.
- Aircraft orientation tracks instantaneous velocity direction continuously.
- Enemy aircraft freely enter, cross, and exit the damage boundary and are recycled in an extended off-screen cleanup margin.
- Single-hit Arcade Physics collision detection strictly enforced inside the damage boundary, guarded against duplicate kills.
- Procedural particle + shockwave explosion effects on valid enemy destruction.

## Configurable Gameplay Parameters

All major gameplay and visual constants live in `src/config/gameConfig.js`:

| Parameter | Path | Default |
| --- | --- | --- |
| Resolution | `GAME_CONFIG.width / height` | `1280 × 720` |
| Damage boundary inset | `GAME_CONFIG.battlefield.boundaryMargin` | `top/bottom: 20 px`, `left/right: 96 px` (`1088 × 680`, `16:10` ratio) |
| Initial barrel angle | `GAME_CONFIG.turret.initialAngleDeg` | `45` deg |
| Keyboard rotation speed | `GAME_CONFIG.turret.keyboardRotationSpeedDegPerSec` | `150` deg/s |
| Mouse wheel increment | `GAME_CONFIG.turret.mouseWheelRotationStepDeg` | `8` deg |
| Firing cooldown | `GAME_CONFIG.firing.cooldownMs` | `200` ms |
| Bullet speed | `GAME_CONFIG.bullets.speed` | `600` px/s |
| Bullet collision radius | `GAME_CONFIG.bullets.radius` | `5` px |
| Bullet damage | `GAME_CONFIG.bullets.damage` | `1` |
| Bullet initial pool size | `GAME_CONFIG.bullets.poolSize` | `64` |
| Enemy spawn interval | `GAME_CONFIG.enemies.spawnIntervalMs` | `1500` ms |
| Max active enemies | `GAME_CONFIG.enemies.maxActive` | `6` |
| Enemy speed range | `GAME_CONFIG.enemies.minSpeed / maxSpeed` | `80 – 150` px/s |
| Enemy spawn / cleanup margins | `GAME_CONFIG.enemies.spawnMargin / cleanupMargin` | `48` / `150` px |

## Known Limitations (Phase 1 Scope)

- No menus, scoring, player health, enemy attacks, game-over states, levels, upgrades, audio, persistence, or mobile touch controls are implemented yet.
- Graphics use procedural Phaser vector shapes and generated textures rather than external sprite art.
- Holding a fire button intentionally does not auto-fire in Phase 1.
- The handwritten reference sketch referenced in the Phase 1 specification was not present in the repository; the initial diagonal 4-barrel layout (`45°`) and central top-down geometry follow the written requirements.
