import Phaser from 'phaser';
import './style.css';
import { RESPONSIVE_CONFIG } from './config/ResponsiveConfig.js';
import { GAME_CONFIG } from './config/gameConfig.js';
import { GameScene } from './scenes/GameScene.js';

const initialWidth = Math.max(280, window.innerWidth || GAME_CONFIG.width);
const initialHeight = Math.max(280, window.innerHeight || GAME_CONFIG.height);

const phaserConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: initialWidth,
  height: initialHeight,
  backgroundColor: '#02040a',
  antialias: true,
  // Cap effective DPR to keep rendering sharp without oversized mobile/4K buffers.
  render: {
    pixelArt: false,
    antialias: true,
    powerPreference: 'high-performance',
  },
  input: {
    activePointers: 5, // Reliable simultaneous multi-touch (rotate + fire + UI)
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: initialWidth,
    height: initialHeight,
  },
  scene: [GameScene],
};

// Expose capped DPR hint for scenes if needed.
window.__FOUR_GUN_DPR__ = Math.min(
  window.devicePixelRatio || 1,
  RESPONSIVE_CONFIG.maxDevicePixelRatio
);

// Prevent duplicate game instances during Vite hot-module reloads.
if (window.__FOUR_GUN_SHOOTER_GAME__) {
  window.__FOUR_GUN_SHOOTER_GAME__.destroy(true);
}

const game = new Phaser.Game(phaserConfig);
window.__FOUR_GUN_SHOOTER_GAME__ = game;
