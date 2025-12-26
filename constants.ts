
export const TILE_SIZE = 16;
export const ZOOM_LEVEL = 3.0; // Increased to zoom in camera
export const SCALED_TILE_SIZE = TILE_SIZE * ZOOM_LEVEL;

// Placeholder assets path configuration
export const ASSETS_PATH = '/assets/world/';
export const PLAYER_ASSETS_PATH = '/assets/Josh/';
export const UI_ASSETS_PATH = '/assets/UI/';

// Fallback colors if images fail to load
export const DEBUG_COLORS = {
  player: '#e74c3c',
  soil: '#795548',
  tilled: '#5d4037',
  watered: '#3e2723',
  plant: '#2ecc71',
  highlight: 'rgba(255, 255, 255, 0.3)',
};

export const MOVEMENT_SPEED = 0.065; // Increased base speed
export const RUN_SPEED = 0.110;      // Increased run speed

// UI Config
export const CURSOR_CONFIG = {
  file: 'Extras.png',
  // Based on 368x128 debug image:
  // White Cursor (Small) starts at Column 11, Row 0
  small: { startCol: 11, startRow: 0 }, 
  
  // Yellow Cursor (Big) starts at Column 14, Row 0
  big: { startCol: 14, startRow: 0 },   
  
  animationSpeed: 500 // ms per pulse state
};
