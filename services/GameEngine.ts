
import { Direction, Player, FarmTile, ToolType, MapDataRaw, PlayerState, Effect, InventoryItem, DroppedItem, Particle, FishCrate, Rect, Chicken, RemotePlayer, ChatMessage } from '../types';
import { MOVEMENT_SPEED, RUN_SPEED } from '../constants';
import { FarmingSystem } from './systems/FarmingSystem';
import { TreeSystem } from './systems/TreeSystem';
import { FishingSystem } from './systems/FishingSystem';
import { CollisionSystem } from './systems/CollisionSystem';
import { InventorySystem } from './systems/InventorySystem';
import { FishCrateSystem } from './systems/FishCrateSystem';
import { ShopSystem } from './systems/ShopSystem';
import { ChickenSystem } from './systems/ChickenSystem';
import { INTERACTION_CONFIG } from './interactionConfig';

export class GameEngine {
  public player: Player;
  public remotePlayers: Map<string, RemotePlayer> = new Map();
  public chatMessages: ChatMessage[] = [];

  public selectedTool: ToolType = ToolType.Hoe;
  public effects: Effect[] = [];
  public particles: Particle[] = [];
  public lastDebugLog: string[] = ["Ready."]; 
  public money: number = 100;

  // Systems
  public farmingSystem: FarmingSystem;
  public treeSystem: TreeSystem;
  public fishingSystem: FishingSystem;
  public collisionSystem: CollisionSystem;
  public inventorySystem: InventorySystem;
  public fishCrateSystem: FishCrateSystem;
  public shopSystem: ShopSystem;
  public chickenSystem: ChickenSystem;

  private mapData: MapDataRaw;

  constructor(mapData: MapDataRaw) {
    this.mapData = mapData;
    
    // Initialize Systems
    this.collisionSystem = new CollisionSystem(mapData);
    this.inventorySystem = new InventorySystem(mapData);
    this.farmingSystem = new FarmingSystem(mapData);
    this.treeSystem = new TreeSystem(mapData);
    this.fishingSystem = new FishingSystem(this.collisionSystem.swimmableTiles);
    this.fishCrateSystem = new FishCrateSystem(); 
    this.shopSystem = new ShopSystem(mapData);
    this.chickenSystem = new ChickenSystem();

    // Initialize Player
    this.player = {
      x: 10,
      y: 8,
      direction: Direction.Down,
      state: PlayerState.Idle,
      speed: MOVEMENT_SPEED,
      animTime: 0,
      name: 'Guest', // Default
      id: 'local'
    };

    // DROP SEEDS FOR TESTING
    this.inventorySystem.spawnDrop(11.5, 8.5, 'sunflower_seed', 5, this.collisionSystem);
    
    // ADD 1 CRATE TO INVENTORY INITIALLY (Still kept for initial placement test if needed)
    this.inventorySystem.addDirectlyToInventory('crate', 1);

    // ADD 3 FISH FOR TESTING
    this.inventorySystem.addDirectlyToInventory('fish_0', 1);
    this.inventorySystem.addDirectlyToInventory('fish_1', 1);
    this.inventorySystem.addDirectlyToInventory('fish_2', 1);
  }

  // Getters for external access (App.tsx, TileRenderer)
  public get farmingState(): Map<string, FarmTile> { return this.farmingSystem.getTiles(); }
  public get inventory(): InventoryItem[] { return this.inventorySystem.inventory; }
  public get drops(): DroppedItem[] { return this.inventorySystem.drops; }
  public get ladderTiles(): Rect[] { return this.collisionSystem.ladderTiles; }
  public get swimmableTiles(): Rect[] { return this.collisionSystem.swimmableTiles; }
  public get fishCrates(): Map<string, FishCrate> { return this.fishCrateSystem.getCrates(); }
  public get chickens(): Chicken[] { return this.chickenSystem.getChickens(); }
  
  public get isNearShop(): boolean { return this.shopSystem.isNearShop(this.player.x, this.player.y); }

  public set ladderBounds(bounds: { x: number, y: number, w: number, h: number }) {
      this.collisionSystem.ladderBounds = bounds;
  }

  public rebuildColliders() {
      this.collisionSystem.rebuildColliders();
  }

  public get interactionTarget(): { x: number, y: number } {
      const originX = Math.round(this.player.x + INTERACTION_CONFIG.baseOffsetX);
      const originY = Math.round(this.player.y + INTERACTION_CONFIG.baseOffsetY);
      
      let tx = originX;
      let ty = originY;
      
      const dirOffset = INTERACTION_CONFIG.dirOffsets[this.player.direction as keyof typeof INTERACTION_CONFIG.dirOffsets] || {x:0, y:0};
      
      tx += dirOffset.x * INTERACTION_CONFIG.directionDistance;
      ty += dirOffset.y * INTERACTION_CONFIG.directionDistance;
      
      return { x: Math.round(tx), y: Math.round(ty) };
  }

  public get targetCrate(): FishCrate | undefined {
      const target = this.interactionTarget;
      return this.fishCrateSystem.getCrateAt(target.x, target.y);
  }

  // --- MULTIPLAYER METHODS ---
  public updateRemotePlayer(data: RemotePlayer) {
      this.remotePlayers.set(data.id, data);
  }

  public removeRemotePlayer(id: string) {
      this.remotePlayers.delete(id);
  }

  public addChatMessage(msg: ChatMessage) {
      this.chatMessages.push(msg);
      if (this.chatMessages.length > 50) {
          this.chatMessages.shift(); // Keep history size managed
      }

      // Handle Speech Bubbles
      // Local Player
      if (msg.sender === this.player.name) {
          this.player.activeChat = msg.text;
          this.player.chatTimer = 5000; // 5 seconds display
      } 
      // Remote Players
      else {
          for (const rp of this.remotePlayers.values()) {
              if (rp.name === msg.sender) {
                  rp.activeChat = msg.text;
                  rp.chatTimer = 5000;
                  break; // Found matching name
              }
          }
      }
  }

  public sellFish() {
    if (!this.isNearShop) return;

    let totalValue = 0;
    
    // 1. SELL CARRIED CRATE
    if (this.player.carriedItem && this.player.carriedItem.includes('crate')) {
        const isFull = this.player.carriedItem === 'crate_full';
        // Value: 10 for crate + 45 for fish (if full) + 5 bonus
        const value = isFull ? 60 : 10;
        
        this.money += value;
        this.player.carriedItem = undefined; // Remove from hands (sold)
        this.lastDebugLog = [`Sold ${isFull ? 'Full' : 'Empty'} Crate for ${value} miris!`];
        return;
    }

    // 2. SELL INVENTORY FISH
    let itemsSold = 0;
    const FISH_PRICE = 15;
    const fishItems = this.inventorySystem.inventory.filter(i => i.id === 'fish' || i.id.startsWith('fish_'));

    if (fishItems.length === 0) {
        this.lastDebugLog = ['No fish or crate to sell!'];
        return;
    }

    fishItems.forEach(item => {
        totalValue += item.count * FISH_PRICE;
        itemsSold += item.count;
        item.count = 0; // Mark for cleanup
    });

    this.inventorySystem.cleanupEmpty();
    this.money += totalValue;
    this.lastDebugLog = [`Sold ${itemsSold} fish for ${totalValue} miris.`];
  }

  public depositFish() {
    const crate = this.targetCrate;
    if (!crate) return;
    if (crate.isFull) {
        this.lastDebugLog = ['Crate is full!'];
        return;
    }

    const fishItem = this.inventorySystem.inventory.find(i => i.id === 'fish' || i.id.startsWith('fish_'));
    
    if (fishItem && fishItem.count > 0) {
        const added = this.fishCrateSystem.addFish(crate, 1);
        if (added) {
            this.inventorySystem.consumeItem(fishItem);
            this.inventorySystem.cleanupEmpty();
            
            this.effects.push({
                id: `fish-jump-${Date.now()}`,
                type: 'fish_jump',
                x: crate.x, y: crate.y, 
                startX: this.player.x,
                startY: this.player.y - 0.5, 
                targetX: crate.x,
                targetY: crate.y,
                itemId: fishItem.id, 
                startTime: performance.now(),
                duration: 500
            });

            // Removed PlayerState.Action assignment to keep player idle/normal during deposit
            
            this.lastDebugLog = ['Deposited 1 fish.'];
        }
    } else {
        this.lastDebugLog = ['No fish to deposit!'];
    }
  }

  update(dt: number, inputVector: {x: number, y: number}) {
    const now = performance.now();

    this.effects = this.effects.filter(e => now - e.startTime < e.duration);
    this.farmingSystem.update(now);
    this.chickenSystem.update(dt);

    // Update Chat Timers
    if (this.player.chatTimer && this.player.chatTimer > 0) {
        this.player.chatTimer -= dt;
        if (this.player.chatTimer <= 0) this.player.activeChat = undefined;
    }

    this.remotePlayers.forEach(rp => {
        if (rp.chatTimer && rp.chatTimer > 0) {
            rp.chatTimer -= dt;
            if (rp.chatTimer <= 0) rp.activeChat = undefined;
        }
    });

    const fishingResult = this.fishingSystem.update(this.player, dt);
    if (fishingResult.log) this.lastDebugLog = [fishingResult.log];
    if (fishingResult.particle) this.spawnParticles(fishingResult.particle.x, fishingResult.particle.y, fishingResult.particle.color, fishingResult.particle.count);
    if (fishingResult.drop) {
        this.inventorySystem.addDirectlyToInventory(fishingResult.drop.itemId, 1);
        this.lastDebugLog = [`Caught: ${fishingResult.drop.itemId}`];
    }

    this.particles = this.particles.filter(p => {
        p.x += p.vx * (dt / 16);
        p.y += p.vy * (dt / 16);
        p.life -= p.decay * (dt / 16);
        return p.life > 0;
    });

    const dropLog = this.inventorySystem.updateDrops(now, this.player, this.collisionSystem);
    if (dropLog) this.lastDebugLog = [dropLog];

    if (this.player.state === PlayerState.Action) {
        if (this.player.actionStart && this.player.actionDuration && (now - this.player.actionStart > this.player.actionDuration)) {
            this.player.state = PlayerState.Idle;
            this.player.actionStart = undefined;
            this.player.actionDuration = undefined;
            this.player.actionTool = undefined;
            this.player.actionMetadata = undefined; // Clear metadata
        } else {
            return;
        }
    }

    if (this.player.state !== PlayerState.Fishing) {
        this.handleMovement(dt, inputVector);
    }
  }

  private handleMovement(dt: number, inputVector: {x: number, y: number}) {
      const mag = Math.sqrt(inputVector.x*inputVector.x + inputVector.y*inputVector.y);
      const isMoving = mag > 0.1;
      const timeScale = dt / 16.6667;
      
      const overlappingLadder = this.collisionSystem.getOverlappingLadder(this.player.x, this.player.y);
      const isOnLadder = !!overlappingLadder;
      const isSwimming = this.collisionSystem.isOverlappingSwimmable(this.player.x, this.player.y);

      if (isOnLadder) {
          this.player.state = PlayerState.Climb;
          this.player.speed = MOVEMENT_SPEED * 1.0; 
          inputVector.x = 0; 
          if (overlappingLadder) this.player.x = overlappingLadder.x; 

          if (Math.abs(inputVector.y) > 0.1) {
              this.player.animTime += dt;
              const nextY = this.player.y + (inputVector.y * this.player.speed * timeScale);
              this.player.y = nextY;
              
              if (inputVector.y < 0) this.player.direction = Direction.Up;
              else if (inputVector.y > 0) this.player.direction = Direction.Down;
          }
          if (this.player.y < 0) this.player.y = 0;
          if (this.player.y > this.mapData.map.height - 1) this.player.y = this.mapData.map.height - 1;
          return; 
      }

      if (isMoving) {
        if (isSwimming) {
            this.player.state = PlayerState.Swim;
            this.player.speed = MOVEMENT_SPEED * 0.6; 
            this.player.animTime += dt; 
        } else {
            const isRunning = mag > 0.8;
            this.player.speed = isRunning ? RUN_SPEED : MOVEMENT_SPEED;
            this.player.state = isRunning ? PlayerState.Run : PlayerState.Walk;
        }

        const adjustedSpeed = this.player.speed * timeScale;
        const dx = inputVector.x * adjustedSpeed;
        const dy = inputVector.y * adjustedSpeed;

        const nextX = this.player.x + dx;
        if (!this.collisionSystem.checkCollision(nextX, this.player.y)) {
            this.player.x = nextX;
        }

        const nextY = this.player.y + dy;
        if (!this.collisionSystem.checkCollision(this.player.x, nextY)) {
            this.player.y = nextY;
        }

        if (this.player.x < 0) this.player.x = 0;
        if (this.player.y < 0) this.player.y = 0;
        if (this.player.x > this.mapData.map.width - 1) this.player.x = this.mapData.map.width - 1;
        if (this.player.y > this.mapData.map.height - 1) this.player.y = this.mapData.map.height - 1;

        if (Math.abs(inputVector.x) > Math.abs(inputVector.y)) {
            this.player.direction = inputVector.x > 0 ? Direction.Right : Direction.Left;
        } else {
            this.player.direction = inputVector.y > 0 ? Direction.Down : Direction.Up;
        }

      } else {
          if (isSwimming) {
              this.player.state = PlayerState.SwimIdle;
              this.player.animTime += dt; 
          } else {
              this.player.state = PlayerState.Idle;
              this.player.animTime = 0; 
          }
      }
  }

  performAction(activeTool: ToolType, selectedItem?: InventoryItem) {
    if (this.player.state === PlayerState.Fishing) {
        const result = this.fishingSystem.handleInput(this.player);
        if (result.log) this.lastDebugLog = [result.log];
        return;
    }

    if (this.player.state === PlayerState.Action) return;
    
    if (this.player.state === PlayerState.Swim || 
        this.player.state === PlayerState.SwimIdle || 
        this.player.state === PlayerState.Climb) return;

    const target = this.interactionTarget;
    const tx = target.x;
    const ty = target.y;

    if (activeTool === ToolType.FishingRod && !this.player.carriedItem) {
         const fishResult = this.fishingSystem.startFishing(this.player);
         this.lastDebugLog = [fishResult.log];
         return;
    }
    
    // 1. PLACE CARRIED CRATE (Priority 1: Handled before tools)
    if (this.player.carriedItem) {
        if (!this.collisionSystem.isTileBlocked(tx, ty)) {
            const isFull = this.player.carriedItem === 'crate_full';
            const placed = this.fishCrateSystem.placeCrate(tx, ty, isFull ? 3 : 0);
            
            if (placed) {
                // IMPORTANT: Store what we just placed in metadata so renderer can play reverse animation with correct sprite
                this.player.actionMetadata = this.player.carriedItem;
                
                this.player.carriedItem = undefined;
                this.player.state = PlayerState.Action;
                this.player.actionStart = performance.now();
                this.player.actionDuration = 300;
                this.player.actionTool = undefined; 
                this.lastDebugLog = ['Placed carried crate.'];
            } else {
                this.lastDebugLog = ['Cannot place crate here.'];
            }
        } else {
            this.lastDebugLog = ['Blocked. Cannot place here.'];
        }
        return; 
    }

    // 2. PICK UP EXISTING CRATE (Priority 2: Handled before tools)
    const targetCrate = this.targetCrate;
    if (targetCrate) {
        const removed = this.fishCrateSystem.removeCrate(tx, ty);
        if (removed) {
            this.player.carriedItem = removed.isFull ? 'crate_full' : 'crate';
            this.player.state = PlayerState.Action;
            this.player.actionStart = performance.now();
            this.player.actionDuration = 300;
            this.player.actionTool = undefined; 
            this.lastDebugLog = ['Picked up crate.'];
        }
        return;
    }

    // 3. PLACE CRATE FROM INVENTORY (Fallback/Testing)
    if (selectedItem && (selectedItem.id === 'crate' || selectedItem.id === 'crate_full')) {
        if (!this.collisionSystem.isTileBlocked(tx, ty)) {
            const isFull = selectedItem.id === 'crate_full';
            
            // Set metadata for animation
            this.player.actionMetadata = selectedItem.id;
            
            this.player.state = PlayerState.Action;
            this.player.actionStart = performance.now();
            this.player.actionDuration = 300;
            this.player.actionTool = undefined; 

            const placed = this.fishCrateSystem.placeCrate(tx, ty, isFull ? 3 : 0);
            if (placed) {
                this.inventorySystem.consumeItem(selectedItem);
                this.lastDebugLog = ['Placed crate (Inventory).'];
                return;
            }
        }
    }

    // --- STANDARD TOOLS ---
    this.player.state = PlayerState.Action;
    this.player.actionStart = performance.now();
    this.player.actionTool = activeTool;
    this.player.actionDuration = activeTool === ToolType.WateringCan ? 700 : 400;

    const isBlocked = this.collisionSystem.isTileBlocked(tx, ty);

    if (activeTool === ToolType.Axe) {
        const result = this.treeSystem.handleAxe(tx, ty);
        this.lastDebugLog = [result.log];
        if (result.effects.length > 0) this.effects.push(...result.effects);
        if (result.drops.length > 0) {
            result.drops.forEach(d => this.inventorySystem.spawnDrop(d.x, d.y, d.itemId, 1, this.collisionSystem));
        }
        if (result.mapModified) this.rebuildColliders();
        return; 
    }

    const farmResult = this.farmingSystem.handleToolAction(activeTool, tx, ty, selectedItem, isBlocked);
    
    if (farmResult.actionPerformed) {
        this.lastDebugLog = [farmResult.log];
        if (farmResult.particles) {
            this.spawnParticles(farmResult.particles.x, farmResult.particles.y, farmResult.particles.color, farmResult.particles.count);
        }
        if (farmResult.inventoryConsumed && selectedItem) {
            this.inventorySystem.consumeItem(selectedItem);
        }
        if (farmResult.drop) {
            this.inventorySystem.spawnDrop(farmResult.drop.x + 0.5, farmResult.drop.y + 0.5, farmResult.drop.itemId, 1, this.collisionSystem);
        }
    } else if (activeTool !== ToolType.None) {
        this.lastDebugLog = [farmResult.log || `Used ${activeTool}`];
    }
  }

  setTool(tool: ToolType) {
    this.selectedTool = tool;
  }

  private spawnParticles(tileX: number, tileY: number, color: string, count: number) {
      for(let i=0; i<count; i++) {
          this.particles.push({
              id: `p-${Date.now()}-${i}`,
              x: tileX + 0.5,
              y: tileY + 0.8,
              vx: (Math.random() - 0.5) * 0.1,
              vy: -0.01 - (Math.random() * 0.02),
              life: 1.0,
              decay: 0.005 + (Math.random() * 0.015),
              color: color,
              size: 4 + Math.random() * 3
          });
      }
  }
}
