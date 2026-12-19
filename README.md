# 4-Gun Rotational Shooter (Phase 2)

A browser-based, top-down 2D rotational shooting game built with **Phaser.js** and **Vite**. Phase 2 expands the Phase 1 prototype with five distinct data-driven enemy aircraft types, four specialized enemy bombs, bomb interception, independent status effects, a player health system, a minimal tactical HUD, and a Game Over / Restart loop.

## Technology Stack

- **Phaser.js** (`^3.90.0`) — 2D rendering, Arcade Physics, scaling, particles, and UI
- **JavaScript (ES6+ Modules)**
- **HTML5 & CSS3**
- **Vite** (`^6.2.0`) — development server and production bundler
- **Node.js & npm** — dependency management

No external image assets, backend services, or UI frameworks are used; all aircraft silhouettes, bomb designs, turret parts, and particle effects are generated procedurally.

## Installation & Running

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

To build for production:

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
| Fire volley (all unblocked barrels) | `Left Mouse Button`, `Right Mouse Button`, or `Enter` |

- Holding an arrow key produces continuous, frame-rate-independent rotation.
- Mouse scrolling rotates incrementally (smoothed across each step).
- Holding a fire button does **not** auto-fire; each press/click fires one volley (subject to the `200 ms` minimum cooldown).
- While rotation is disabled, rotation inputs are ignored and **not** queued for recovery.
- Default browser scrolling and right-click context menus are suppressed inside the canvas.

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
    │   ├── gameConfig.js
    │   ├── EnemyTypeConfig.js
    │   └── BombConfig.js
    ├── scenes/
    │   └── GameScene.js
    ├── entities/
    │   ├── Turret.js
    │   ├── Bullet.js
    │   ├── EnemyAircraft.js
    │   └── EnemyBomb.js
    ├── systems/
    │   ├── InputSystem.js
    │   ├── BulletSystem.js
    │   ├── EnemySpawner.js
    │   ├── BombSystem.js
    │   ├── StatusEffectSystem.js
    │   └── HealthSystem.js
    ├── ui/
    │   ├── HUD.js
    │   └── GameOverUI.js
    └── utils/
        └── MathUtils.js
```

## Enemy Aircraft Types

All five aircraft use distinct procedural silhouettes and weighted random spawning (`src/config/EnemyTypeConfig.js`):

| Enemy Type | Colour & Silhouette | Spawn Weight | Speed (px/s) | Bomb Type | Attack Cooldown |
| --- | --- | ---: | ---: | --- | ---: |
| **Scout Aircraft** | Silver grey, slim dart fuselage, narrow wings | 45 | 115–165 | None | — |
| **Barrel Jammer Aircraft** | Yellow/amber, boxy mechanical wings with clamp pods | 20 | 85–130 | `BARREL_JAM` | 3.5 s |
| **Rotation Disabler Aircraft** | Electric blue, wide triangular delta wings | 15 | 90–140 | `ROTATION_DISABLE` | 4.0 s |
| **Bullet Disruptor Aircraft** | Purple, angular asymmetric wings with coil nodes | 15 | 85–135 | `BULLET_DISRUPTION` | 4.5 s |
| **Heavy Destroyer Aircraft** | Crimson red, large quad-engine heavy bomber | 5 | 65–100 | `HEALTH_DAMAGE` | 6.0 s |

Attacking aircraft release bombs only while inside the battlefield boundary and at a safe minimum distance from the turret, continuing smoothly along their flight path afterwards.

## Specialized Enemy Bombs & Status Effects

Configured in `src/config/BombConfig.js` and tracked independently via active gameplay time in `src/systems/StatusEffectSystem.js`:

| Bomb Type | Shape / Visual | Speed | Effect & Duration | Health Damage |
| --- | --- | ---: | --- | ---: |
| **`BARREL_JAM`** | Yellow hexagon with `X` mark | 170 px/s | Targets a firing mouth at release; hitting a rotated barrel disables **only that barrel** for `2.0 s` (body-only hits consume the bomb with no jam). Shows red cross + countdown. | 0 |
| **`ROTATION_DISABLE`** | Electric blue pronged EMP orb | 150 px/s | Disables all arrow-key and mouse-wheel rotation for `2.0 s` (angle preserved, inputs ignored). Shows blue lock ring + `ROT LOCK` chip. | 0 |
| **`BULLET_DISRUPTION`** | Purple diamond with zigzag icon | 150 px/s | Newly fired bullets travel in controlled zigzag paths for `3.0 s` (purple projectiles). Existing bullets retain their original trajectory. Shows purple aura + `DISRUPT` chip. | 0 |
| **`HEALTH_DAMAGE`** | Heavy crimson finned warhead | 120 px/s | Strong explosion + red damage flash; reduces player HP. | 15–25 HP (randomized) |

- **Bomb Interception:** One normal or disrupted player bullet neutralizes any enemy bomb on contact. Bullet-to-bomb interception is evaluated **before** bomb-to-turret collisions within the same frame so neutralized bombs never harm the player.
- **Simultaneous Effects:** Multiple blocked barrels, rotation lock, and bullet disruption can operate simultaneously and expire independently. Re-hitting an active effect **refreshes** its duration rather than stacking.

## Health System, HUD & Game Over

- **Player Health:** `100 HP` maximum, clamped to `[0, 100]`, no regeneration. Only `HEALTH_DAMAGE` bombs reduce HP (roughly 4–7 hits to destroy the firing machine).
- **Minimal HUD:** Top-left health bar (`>60%` green, `31–60%` amber, `≤30%` red) with numeric HP readout, plus active-only status chips for blocked barrels (`B1..B4 JAM`), `ROT LOCK`, and `DISRUPT`.
- **Game Over & Restart:** At `0 HP`, the turret explodes, gameplay halts, remaining entities are cleared, and the **Game Over** overlay appears with a **Restart Game** button that cleanly resets health, turret angle, status effects, pools, and timers without duplicating listeners.

## Key Configurable Parameters

| Parameter | File | Default |
| --- | --- | --- |
| Battlefield resolution | `src/config/gameConfig.js` | `1280 × 720` |
| Damage boundary margin | `src/config/gameConfig.js` | `top/bottom: 20 px`, `left/right: 96 px` (`1088 × 680`, `16:10`) |
| Turret rotation speed / wheel step | `src/config/gameConfig.js` | `150 deg/s` / `8 deg` |
| Firing cooldown | `src/config/gameConfig.js` | `200 ms` |
| Bullet speed / pool size | `src/config/gameConfig.js` | `600 px/s` / `64` initial (`160` max) |
| Zigzag disruption parameters | `src/config/gameConfig.js` | `lateralSpeed: 230 px/s`, `halfPeriod: 0.1 s` |
| Enemy spawn interval / max active | `src/config/gameConfig.js` | `1500 ms` / `6` |
| Enemy type weights, speeds, cooldowns | `src/config/EnemyTypeConfig.js` | See table above |
| Bomb speeds, durations, damage | `src/config/BombConfig.js` | See table above |
| Player max health | `src/config/gameConfig.js` | `100 HP` |

## Known Limitations (Phase 2 Scope)

- No scoring, leaderboards, coins, upgrades, shields, health recovery, difficulty levels, boss battles, audio, login, multiplayer, or backend services are implemented yet.
- Graphics use procedural Phaser vector shapes and generated textures rather than external sprite art.
- Holding a fire button intentionally does not auto-fire.
