import Phaser from 'phaser';
import './style.css';
import { GAME_CONFIG } from './config/gameConfig.js';
import { GameScene } from './scenes/GameScene.js';

const phaserConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_CONFIG.width,
  height: GAME_CONFIG.height,
  backgroundColor: GAME_CONFIG.backgroundColor,
  antialias: true,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: GAME_CONFIG.width,
    height: GAME_CONFIG.height,
  },
  scene: [GameScene],
};

// Prevent duplicate game instances during Vite hot-module reloads.
if (window.__FOUR_GUN_SHOOTER_GAME__) {
  window.__FOUR_GUN_SHOOTER_GAME__.destroy(true);
}

const game = new Phaser.Game(phaserConfig);
window.__FOUR_GUN_SHOOTER_GAME__ = game;
