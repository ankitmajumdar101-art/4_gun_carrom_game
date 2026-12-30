# 4-Gun Rotational Shooter (Phase 6)

A fully responsive, edge-to-edge browser-based top-down 2D science-fiction space defence arcade game built with **Phaser.js**, **HTML5 Canvas 2D**, **Web Audio API**, and **Vite**. Phase 6 upgrades the game to fill the complete viewport across desktops, laptops, tablets, and smartphones (portrait & landscape) with uniform world scaling, dynamic borders, multi-touch controls, optional fullscreen mode, adaptive visual quality, and iframe compatibility.

## Supported Devices & Browsers

- **Desktop & Laptop (Landscape):** `1366×768`, `1920×1080`, `2560×1440`, and any resizable window
- **Smartphones (Portrait-first):** `320×568`, `360×640`, `360×800`, `390×844`, `412×915`, `430×932`
- **Tablets (Portrait-first):** `600×960`, `768×1024`, `820×1180`, `1024×1366`
- **Hybrid touchscreen laptops:** Simultaneous keyboard, mouse, and toggleable touch controls
- **Browsers:** Chrome, Edge, Firefox, Safari, Android Chrome, iOS Safari (also safe inside iframes)

> **Orientation behaviour:** Smartphones and tablets use a dedicated vertical 3-zone layout (Top HUD & active power-ups, Middle battlefield, Bottom thumb controls). Rotating a smartphone or tablet horizontally safely pauses gameplay (physics, timers, movement, attacks, and inputs) and displays a **ROTATE YOUR DEVICE** overlay; returning to portrait resumes instantly with zero lost progress. Desktops and laptops always remain in full-screen landscape mode.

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

## Controls

### Desktop (Keyboard & Mouse)
| Action | Input |
| --- | --- |
| Rotate clockwise | `Right Arrow`, `Up Arrow`, or Mouse Scroll Up |
| Rotate anticlockwise | `Left Arrow`, `Down Arrow`, or Mouse Scroll Down |
| Fire volley (all unblocked barrels) | `Left Mouse Button`, `Right Mouse Button`, or `Enter` |
| Mute / Unmute audio | `SFX` / `MUTE` button (top-right) |
| Toggle fullscreen | Fullscreen button (top-right, when supported) |
| Show / hide touch pad | `PAD` button (shown on touch-capable / hybrid devices) |

### Touchscreen (Multi-Touch)
| Control | Position | Behaviour |
| --- | --- | --- |
| **Anticlockwise (`↺`)** | Bottom-left | Continuous rotation while held; dims when `ROT LOCK` is active |
| **Clockwise (`↻`)** | Bottom-left | Continuous rotation while held; holding both buttons cancels rotation |
| **Fire (`FIRE`)** | Bottom-right | Single tap fires 1 volley; holding repeats at effective cooldown (supports Rapid Fire, Triple Shot, Bullet Disruption, and blocked barrels) |

All three buttons track independent `pointerId` sets so rotating and firing work simultaneously with reliable release on `pointerup`, `pointercancel`, `lostpointercapture`, window `blur`, tab backgrounding, and orientation changes.

## Responsive Scaling Architecture

- **Edge-to-edge canvas:** Uses `Phaser.Scale.RESIZE` inside a `100vw × 100dvh` (`100vh` fallback) shell with `viewport-fit=cover` and `env(safe-area-inset-*)` padding for notches and gesture navigation bars.
- **Uniform world scale (`src/config/ResponsiveConfig.js`):** Computes a circular, distortion-free camera zoom (`0.44`–`1.15`) from the viewport's shortest dimension (`1.0` on standard `720p–1080p` desktops).
- **Dynamic battlefield border:** Resizes cleanly near the visible screen edges while preserving the `180 px` aircraft restricted zone formula (`120 + (240 - 120) × 0.5`).
- **Live resize & orientation preservation:** Debounced resize updates canvas, camera, background, spawners, and boundary while shifting active entities relative to the new center and keeping health, score, timers, active effects, power-ups, and turret angle continuous without restarting.
- **Adaptive visual quality (`src/utils/DeviceDetector.js`, `src/config/VisualConfig.js`):** Automatically selects `high`, `medium`, or `low` decorative particle/effect presets based on device capability without altering gameplay speeds, hitboxes, scoring, or difficulty.

## Fullscreen Behaviour

- Optional user-initiated fullscreen toggle via `src/utils/FullscreenManager.js`.
- Never forced on load; gracefully handles permission denials and embedded iframe restrictions.
- Game fills the available viewport even without browser fullscreen mode.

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
    │   ├── ResponsiveConfig.js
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
    │   ├── TouchControls.js
    │   ├── RotateDeviceOverlay.js
    │   └── GameOverUI.js
    └── utils/
        ├── MathUtils.js
        ├── DeviceDetector.js
        ├── FullscreenManager.js
        ├── RestrictedZoneAvoidance.js
        ├── AircraftArtwork.js
        └── EffectsManager.js
```

## Existing Gameplay Summary (Phases 1–5)

- **11 distinct aircraft:** 5 realistic metallic enemies (Scout, Barrel Jammer, Rotation Disabler, Bullet Disruptor, Heavy Destroyer) + 6 futuristic RGB power-up craft (Repair, Shield, Rapid Fire, Multi-Shot, Freeze, Bonus).
- **Aircraft restricted zone (`180 px`):** Smooth predictive tangent avoidance for all aircraft; bombs and player bullets pass freely.
- **7-layer deep-space parallax background:** Deep space/galaxies, drifting nebulae, twinkling stars, nearby stars/dust, shaded ringed planet & moon, rotating asteroids, shooting stars.
- **Realistic turret & VFX:** Recoil-animated 4-barrel space-defence turret, dynamic HP damage visuals, sparks/debris/smoke explosions, directional plasma bolts, and procedural Web Audio SFX (`localStorage` mute & high score persistence).
