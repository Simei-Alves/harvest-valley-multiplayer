
export const PLAYER_HITBOX = {
  x: 0.25,  // Center horizontally
  y: 0.5,   // Start from middle of tile
  w: 0.5,   // Narrower width to avoid getting stuck
  h: 0.5    // Ends at 1.0 (bottom of tile)
};

export const PLAYER_SPRITES = {
  Idle: { file: 'Idle.png', frames: 4, width: 32, height: 32 },
  Walk: { file: 'Walk.png', frames: 4, width: 32, height: 32 }, 
  Run: { file: 'Run.png', frames: 8, width: 32, height: 32 },
  Hoe: { file: 'Hoe.png', frames: 6, width: 32, height: 32 }, 
  Axe: { file: 'Axe.png', frames: 6, width: 32, height: 32 },
  Sickle: { file: 'Sickle.png', frames: 6, width: 32, height: 32 },
  Watering: { file: 'Watering.png', frames: 6, width: 32, height: 32 },
  Climb: { file: 'Climbing.png', frames: 5, width: 32, height: 32 },
  Swim: { file: 'Swim/Swim.png', frames: 4, width: 32, height: 32 },
  SwimIdle: { file: 'Swim/Idle.png', frames: 4, width: 32, height: 32 },

  // Base Carrying Body Animations (Arms Up) - 64x64
  Carry_Idle: { file: 'Pick Up Itens/Idle.png', frames: 4, width: 64, height: 64 },
  Carry_Walk: { file: 'Pick Up Itens/Walk.png', frames: 4, width: 64, height: 64 },
  Carry_Run: { file: 'Pick Up Itens/Run.png', frames: 8, width: 64, height: 64 },

  // Crate Overlay Sprites (Empty) - 64x64
  Idle_Box: { file: 'Pick Up Itens/Idle Box.png', frames: 4, width: 64, height: 64 },
  Walk_Box: { file: 'Pick Up Itens/Walk Box.png', frames: 4, width: 64, height: 64 },
  Run_Box: { file: 'Pick Up Itens/Run Box.png', frames: 8, width: 64, height: 64 },

  // Crate Overlay Sprites (With Fish) - 64x64
  Idle_Box_Fish: { file: 'Pick Up Itens/Idle Box With Fish.png', frames: 4, width: 64, height: 64 },
  Walk_Box_Fish: { file: 'Pick Up Itens/Walk Box With Fish.png', frames: 4, width: 64, height: 64 },
  Run_Box_Fish: { file: 'Pick Up Itens/Run Box With Fish.png', frames: 8, width: 64, height: 64 },

  // Pick Up Animations - 64x64
  PickUp: { file: 'Pick Up Itens/Pick Up Itens.png', frames: 5, width: 64, height: 64 }, 
  PickUp_Box: { file: 'Pick Up Itens/Pick Up Itens Box.png', frames: 5, width: 64, height: 64 }, 
  PickUp_Box_Fish: { file: 'Pick Up Itens/Pick Up Itens Box With Fish.png', frames: 5, width: 64, height: 64 }, 

  // Fishing Sprites
  Fishing_Cast: { 
    file: 'Fishing/Casting.png', 
    frames: 15, 
    width: 64, height: 64
  },
  
  Fishing_Idle: { 
    file: 'Fishing/Wait Idle.png', 
    frames: 4, 
    width: 64, height: 64
  },
  
  Fishing_Hooked: { 
    file: 'Fishing/Hooked.png', 
    frames: 8, 
    width: 64, height: 64
  },
  
  Fishing_Reel: { 
    file: 'Fishing/Roll.png', 
    frames: 4, 
    width: 64, height: 64
  },
  
  Fishing_Catch: { 
    file: 'Fishing/Captured Fish.png', 
    frames: 4, 
    width: 64, height: 64
  },
  
  Fishing_Fail: { 
    file: 'Fishing/Captured No Fish.png', 
    frames: 4, 
    width: 64, height: 64
  },
};

export const DIR_TO_ROW = {
  0: 0, // Down -> Row 0
  3: 1, // Up -> Row 1
  1: 2, // Left -> Row 2 (flipped in renderer)
  2: 2, // Right -> Row 2
};
