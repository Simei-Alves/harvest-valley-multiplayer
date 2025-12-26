

export interface TileRaw {
  x: number;
  y: number;
  tilesetId: string;
  srcX: number;
  srcY: number;
}

export interface LayerRaw {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  tiles: TileRaw[];
  opacity: number;
}

export interface TileAnimationFrame {
  tileId: number;
  duration: number;
}

export interface TileAnimation {
  name: string;
  frames: TileAnimationFrame[];
  width?: number;
  height?: number;
}

export interface TileCollisionData {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TilesetRaw {
  id: string;
  name: string;
  url: string;
  tileSize: number;
  imageWidth: number;
  imageHeight: number;
  columns: number;
  rows: number;
  animations?: TileAnimation[];
  collisions?: { [key: number]: TileCollisionData[] };
}

export interface MapDataRaw {
  map: {
    width: number;
    height: number;
  };
  layers: LayerRaw[];
  tilesets: TilesetRaw[];
}

export enum Direction {
  Down = 0,
  Left = 1,
  Right = 2,
  Up = 3,
}

export enum ToolType {
  None = 'none',
  Hand = 'hand', // Added Hand
  Hoe = 'hoe',
  WateringCan = 'water',
  Sickle = 'sickle',
  Axe = 'axe',
  FishingRod = 'fishing_rod' // Added Fishing Rod
}

export enum SoilState {
  Normal = 0,
  Tilled = 1,
  Watered = 2,
  Planted = 3,
  HarvestReady = 4,
}

export interface FarmTile {
  state: SoilState;
  plantType?: string;
  growthStage?: number;
  lastWatered?: number;
  plantedAt?: number; // Timestamp when planted
}

export interface FishCrate {
  id: string;
  x: number; // World coordinates
  y: number;
  fishCount: number;
  isFull: boolean;
}

export interface Camera {
  x: number;
  y: number;
}

export enum PlayerState {
  Idle = 'idle',
  Walk = 'walk',
  Run = 'run',
  Action = 'action',
  Climb = 'climb',
  Swim = 'swim',
  SwimIdle = 'swim_idle',
  Fishing = 'fishing'
}

export enum FishingState {
  Cast = 'cast',
  Idle = 'idle', // Waiting for bite
  Hooked = 'hooked', // Fish biting
  Reel = 'reel', // Reeling in
  Catch = 'catch', // Success animation
  Fail = 'fail' // Failure animation
}

export interface Player {
  x: number; // Grid X (float)
  y: number; // Grid Y (float)
  direction: Direction;
  state: PlayerState;
  speed: number;
  animTime: number; // Accumulated time for animation (pausable)
  actionStart?: number; // Timestamp when action started
  actionDuration?: number; // How long the action lasts
  actionTool?: ToolType; // Which tool is being used
  actionMetadata?: string; // Metadata for the action (e.g. 'crate_full' when placing)
  
  // Fishing Specifics
  fishingState?: FishingState;
  fishingTimer?: number; // General purpose timer for fishing phases

  // Carrying System
  carriedItem?: string; // ID of the item being physically carried (e.g. 'crate', 'crate_full')
  
  // Multiplayer Identity
  id?: string;
  name?: string;

  // Chat Bubble
  activeChat?: string;
  chatTimer?: number;
}

// Extends Player but for remote instances
export interface RemotePlayer extends Player {
    id: string;
    name: string;
    lastUpdate: number;
}

export interface ChatMessage {
    id: string;
    sender: string;
    text: string;
    timestamp: number;
    isSystem?: boolean;
}

export interface Effect {
  id: string;
  type: 'tree_damage' | 'fish_jump';
  x: number; // Grid X
  y: number; // Grid Y
  startTime: number;
  duration: number;
  
  // Tree Damage Props
  tilesetId?: string;
  variant?: 'small' | 'large' | 'stump'; 
  targetSrcX?: number; 
  targetSrcY?: number; 
  targetWidth?: number; 
  targetHeight?: number;

  // Fish Jump Props
  itemId?: string;
  startX?: number;
  startY?: number;
  targetX?: number;
  targetY?: number;
}

export interface Particle {
  id: string;
  x: number; // World Grid X
  y: number; // World Grid Y
  vx: number;
  vy: number;
  color: string;
  life: number; // 0 to 1
  decay: number; // speed of decay
  size: number;
}

export interface TreeDefinition {
  name: string;
  srcX: number;
  srcY: number;
  width: number;
  height: number;
  stumpCol: number;
  stumpRow: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface InventoryItem {
  id: string;
  count: number;
  srcX: number;
  srcY: number;
}

export interface DroppedItem {
  id: string;
  itemId: string;
  count?: number; // Optional count property for dropped items
  x: number;
  y: number;
  srcX: number;
  srcY: number;
  srcX_outline: number; // For blinking effect
  srcY_outline: number;
  
  // Animation Properties
  spawnTime: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

// --- CHICKEN TYPES ---
export enum ChickenState {
    Idle = 'idle',
    Walk = 'walk',
    Sleep = 'sleep',
    Eat = 'eat'
}

export interface Chicken {
    id: string;
    x: number;
    y: number;
    state: ChickenState;
    direction: Direction;
    stateTimer: number; // Time until next state change
    animTime: number;   // Animation accumulator
}