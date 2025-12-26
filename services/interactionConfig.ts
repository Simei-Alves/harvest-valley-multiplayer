
export const INTERACTION_CONFIG = {
  // 0 means Math.round (center), -0.5 means floor (top-left), etc.
  baseOffsetX: 0, 
  baseOffsetY: 0,
  
  // Distance to target tile based on direction
  directionDistance: 1.0,
  
  // Fine tuning for specific directions if needed
  dirOffsets: {
    0: { x: 0, y: 1 },  // Down
    1: { x: -1, y: 0 }, // Left
    2: { x: 1, y: 0 },  // Right
    3: { x: 0, y: -1 }  // Up
  },
  
  // Debug visualization
  showDebugBox: false,
  
  // Visual Offsets
  crateRenderY: 101, // Default starting value, adjustable via debugger
};
