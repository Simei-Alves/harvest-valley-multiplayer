
import { AssetManager } from './AssetManager';
import { 
  MapDataRaw, 
  Player, 
  Camera, 
  FarmTile, 
  SoilState, 
  ToolType, 
  Effect, 
  DroppedItem,
  TileRaw,
  Particle,
  Rect,
  FishCrate,
  InventoryItem,
  Chicken,
  ChickenState,
  Direction,
  RemotePlayer
} from '../types';
import { 
  SCALED_TILE_SIZE, 
  TILE_SIZE, 
  DEBUG_COLORS, 
  CURSOR_CONFIG
} from '../constants';
import { PLAYER_HITBOX } from '../config/playerConfig';
import { TREE_CONFIG } from '../config/treeConfig';
import { PlayerRenderer } from './renderers/PlayerRenderer';
import { INTERACTION_CONFIG } from './interactionConfig';

interface ProcessedAnimation {
  totalDuration: number;
  frames: { tileId: number; duration: number; cumulativeDuration: number }[];
}

interface Renderable {
    ySort: number; 
    type: 'tile' | 'player' | 'drop' | 'effect' | 'plant' | 'object' | 'chicken';
    zSubSort: number; 
    draw: (debug?: boolean) => void;
    debugLabel?: string; 
    tileX?: number;
    tileY?: number;
}

export class TileRenderer {
  private ctx: CanvasRenderingContext2D;
  private mapData: MapDataRaw;
  private assetManager: AssetManager;
  private canvasWidth: number = 0;
  private canvasHeight: number = 0;
  public lastDebugInfo: string[] = [];
  private playerRenderer: PlayerRenderer;
  private soilTileLookup: Map<string, TileRaw> = new Map();
  private readonly SOIL_TILESET_ID = "tileset-1765046605881";
  private animationCache: Map<string, ProcessedAnimation> = new Map();

  constructor(ctx: CanvasRenderingContext2D, mapData: MapDataRaw, assetManager: AssetManager) {
    this.ctx = ctx;
    this.mapData = mapData;
    this.assetManager = assetManager;
    this.playerRenderer = new PlayerRenderer(ctx, assetManager);
    this.preprocessAnimations();
    this.buildSoilLookup();
  }

  private preprocessAnimations() {
    this.mapData.tilesets.forEach(tileset => {
        if (!tileset.animations) return;
        tileset.animations.forEach(anim => {
            const w = anim.width || 1;
            const h = anim.height || 1;
            if (anim.frames.length === 0) return;

            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const offset = (y * tileset.columns) + x;
                    const baseId = anim.frames[0].tileId + offset;
                    const key = `${tileset.id}_${baseId}`;
                    let totalDuration = 0;
                    const frames = anim.frames.map(f => {
                        const frameData = {
                            tileId: f.tileId + offset, 
                            duration: f.duration,
                            cumulativeDuration: totalDuration
                        };
                        totalDuration += f.duration;
                        return frameData;
                    });
                    this.animationCache.set(key, { totalDuration, frames });
                }
            }
        });
    });
  }

  private buildSoilLookup() {
    this.mapData.layers.forEach(layer => {
        if (!layer.visible) return;
        layer.tiles.forEach(tile => {
            if (tile.tilesetId === this.SOIL_TILESET_ID) {
                this.soilTileLookup.set(`${tile.x},${tile.y}`, tile);
            }
        });
    });
  }

  public resize(w: number, h: number) {
    this.canvasWidth = w;
    this.canvasHeight = h;
    this.ctx.imageSmoothingEnabled = false;
  }

  public render(
    cameraOffset: Camera, 
    farmingState: Map<string, FarmTile>,
    player: Player,
    effects: Effect[],
    drops: DroppedItem[],
    activeTool: ToolType,
    timestamp: number,
    debugMode: boolean,
    particles?: Particle[],
    ladderBounds: {x: number, y: number, w: number, h: number} = {x:0,y:0,w:1,h:1},
    ladderTiles: Rect[] = [],
    swimmableTiles: Rect[] = [],
    fishCrates: Map<string, FishCrate> = new Map(),
    activeItem?: InventoryItem,
    interactionTarget?: { x: number, y: number },
    targetCrate?: FishCrate,
    chickens: Chicken[] = [],
    remotePlayers: Map<string, RemotePlayer> = new Map()
  ) {
    const mapWidthPx = this.mapData.map.width * SCALED_TILE_SIZE;
    const mapHeightPx = this.mapData.map.height * SCALED_TILE_SIZE;
    
    let camX = (player.x * SCALED_TILE_SIZE) - (this.canvasWidth / 2);
    let camY = (player.y * SCALED_TILE_SIZE) - (this.canvasHeight / 2);

    camX = Math.max(0, Math.min(camX, mapWidthPx - this.canvasWidth));
    camY = Math.max(0, Math.min(camY, mapHeightPx - this.canvasHeight));

    this.ctx.fillStyle = '#111'; 
    this.ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);

    this.ctx.save();
    this.ctx.translate(-Math.floor(camX), -Math.floor(camY));

    const startCol = Math.floor(camX / SCALED_TILE_SIZE);
    const endCol = startCol + Math.ceil(this.canvasWidth / SCALED_TILE_SIZE) + 1;
    const startRow = Math.floor(camY / SCALED_TILE_SIZE);
    const endRow = startRow + Math.ceil(this.canvasHeight / SCALED_TILE_SIZE) + 1;

    const backgroundList: Renderable[] = []; 
    const sortedList: Renderable[] = [];    
    const overheadList: Renderable[] = [];   

    const bgKeywords = ['grass', 'flower', 'plant', 'ground', 'floor', 'path', 'road', 'water', 'decoration', 'detail', 'vegetation', 'foliage', 'weed', 'shrub', 'fern', 'moss', 'dirt', 'sand', 'stone', 'rock', 'gravel', 'crop', 'soil', 'tilled', 'relva', 'flores', 'flor', 'chao', 'caminho', 'estrada', 'agua', 'decoracao', 'detalhe', 'natureza', 'vegetacao', 'arbusto', 'pedra', 'rocha', 'plantas', 'terra', 'solo'];

    this.mapData.layers.forEach((layer, layerIdx) => {
        if (!layer.visible) return;
        if (layer.name.toLowerCase().includes('collision') && !debugMode) return;

        layer.tiles.forEach(tile => {
            if (tile.x < startCol || tile.x > endCol || tile.y < startRow || tile.y > endRow) return;

            const tileset = this.mapData.tilesets.find(t => t.id === tile.tilesetId);
            const tsName = tileset ? tileset.name.toLowerCase() : '';
            const tsUrl = tileset ? tileset.url.toLowerCase() : '';
            const layerName = layer.name.toLowerCase();
            
            let isGround = layerIdx === 0;
            if (!isGround) {
                const isSpecificGrassTileset = tsUrl.includes('tileset-1765046598902');
                const isBgKeyword = bgKeywords.some(k => tsName.includes(k) || layerName.includes(k) || tsUrl.includes(k));
                if (isBgKeyword || isSpecificGrassTileset) isGround = true;
            }

            const isBridge = tsName.includes('bridge') || layerName.includes('bridge');
            const isLadder = ladderTiles.some(l => l.x === tile.x && l.y === tile.y);
            let isTree = false;
            let treeBaseSortY: number | null = null;

            if (tsName.includes('tree') && tileset) {
                const defs = TREE_CONFIG[tileset.name];
                if (defs) {
                    const def = defs.find(d => tile.srcX >= d.srcX && tile.srcX < d.srcX + d.width && tile.srcY >= d.srcY && tile.srcY < d.srcY + d.height);
                    if (def) {
                        isTree = true;
                        isGround = false;
                        const distFromTop = tile.srcY - def.srcY;
                        const distFromBase = (def.height - 1) - distFromTop;
                        treeBaseSortY = (tile.y + distFromBase) + 1.0 - 0.1; 
                    } else {
                        const isStumpSprite = defs.some(d => tile.srcY === d.stumpRow && tile.srcX >= d.stumpCol && tile.srcX < d.stumpCol + d.width);
                        if (isStumpSprite) {
                            isTree = true;
                            isGround = false;
                            treeBaseSortY = tile.y + 1.0 - 0.1;
                        }
                    }
                }
            }

            const isRoof = tsName.includes('roof');
            let forceBackground = false;
            if (isBridge) {
                const pCx = player.x + 0.5; 
                const pCy = player.y + 0.5; 
                if (pCx >= tile.x && pCx <= tile.x + 1 && pCy >= tile.y && pCy <= tile.y + 1) forceBackground = true;
            }
            if (isLadder) forceBackground = true;

            const renderAction = (debug?: boolean) => {
                this.drawTile(tile, layer.id, timestamp);
            };

            if (forceBackground) {
                backgroundList.push({ ySort: -9999, zSubSort: layerIdx, type: 'tile', draw: (dbg) => renderAction() });
            } else if (isGround && !isBridge && !isTree) { 
                backgroundList.push({ ySort: -9999, zSubSort: layerIdx, type: 'tile', draw: (dbg) => renderAction() });
            } else if (isRoof) {
                overheadList.push({ ySort: 99999, zSubSort: layerIdx, type: 'tile', draw: (dbg) => renderAction() });
            } else {
                let finalSortY = (tile.y + 1) - 0.1; 
                if (treeBaseSortY !== null) finalSortY = treeBaseSortY; 
                sortedList.push({ ySort: finalSortY, zSubSort: layerIdx, type: 'tile', draw: (dbg) => renderAction() });
            }
        });
    });

    farmingState.forEach((tile, key) => {
        const [tx, ty] = key.split(',').map(Number);
        if (tx < startCol || tx > endCol || ty < startRow || ty > endRow) return;
        backgroundList.push({ ySort: -9000, zSubSort: 100, type: 'tile', draw: () => this.drawSingleSoil(tx, ty, tile, farmingState) });
    });

    farmingState.forEach((tile, key) => {
        if (tile.state !== SoilState.Planted || !tile.plantType) return;
        const [tx, ty] = key.split(',').map(Number);
        if (tx < startCol || tx > endCol || ty < startRow || ty > endRow) return;
        const sortY = ty + 0.9;
        sortedList.push({ ySort: sortY, zSubSort: 5, type: 'plant', draw: (dbg) => this.drawSinglePlant({ tx, ty, tile }) });
    });

    // Render Dynamic Fish Crates
    fishCrates.forEach(crate => {
         const sortY = crate.y + 0.9;
         sortedList.push({
             ySort: sortY,
             zSubSort: 10,
             type: 'object',
             draw: (dbg) => {
                 this.drawDynamicCrate(crate);
                 if (dbg) this.drawDebugLabel(crate.x, crate.y, `Crate:${crate.fishCount}`, 'orange');
             }
         });
    });
    
    // Render Chickens
    chickens.forEach(chicken => {
        const sortY = chicken.y + 0.8; // Sort near feet
        sortedList.push({
            ySort: sortY,
            zSubSort: 20,
            type: 'chicken',
            draw: () => this.drawChicken(chicken)
        });
    });

    drops.forEach(drop => {
        const sortY = drop.y + 0.8;
        sortedList.push({ ySort: sortY, zSubSort: 10, type: 'drop', draw: (dbg) => this.drawSingleDrop(drop, timestamp) });
    });

    effects.forEach(eff => {
        if (timestamp < eff.startTime) return; 
        if (eff.type === 'fish_jump') {
             const sortY = (eff.targetY || eff.y) + 1.1; 
             sortedList.push({ ySort: sortY, zSubSort: 100, type: 'effect', draw: () => this.drawFishJump(eff, timestamp) });
        } else {
            const height = eff.targetHeight || (eff.variant === 'stump' ? 1 : 1);
            const sortY = eff.y + height - 0.1;
            sortedList.push({ ySort: sortY, zSubSort: 15, type: 'effect', draw: () => this.drawSingleEffect(eff, timestamp) });
        }
    });

    // --- PLAYER RENDER ---
    const drawName = (p: Player) => {
        if (!p.name) return;
        const px = (p.x * SCALED_TILE_SIZE) + (SCALED_TILE_SIZE / 2);
        const py = (p.y * SCALED_TILE_SIZE);
        
        this.ctx.font = 'bold 10px monospace';
        this.ctx.textAlign = 'center';
        
        // Stroke
        this.ctx.lineWidth = 3;
        this.ctx.strokeStyle = 'black';
        this.ctx.strokeText(p.name, px, py - 10);
        
        // Fill
        this.ctx.fillStyle = 'white';
        this.ctx.fillText(p.name, px, py - 10);
    };

    const drawChat = (p: Player) => {
        if (!p.activeChat) return;
        const px = (p.x * SCALED_TILE_SIZE) + (SCALED_TILE_SIZE / 2);
        const py = (p.y * SCALED_TILE_SIZE);
        
        // Draw bubble above head (head is roughly at py - 32)
        this.drawSpeechBubble(px, py - 32, p.activeChat);
    };

    const playerFeetY = player.y + PLAYER_HITBOX.y + PLAYER_HITBOX.h; 
    sortedList.push({ 
        ySort: playerFeetY, 
        zSubSort: 20, 
        type: 'player', 
        draw: (dbg) => {
            this.playerRenderer.draw(player, timestamp, activeItem);
            drawName(player);
            drawChat(player);
        }
    });

    // --- REMOTE PLAYERS ---
    remotePlayers.forEach(remote => {
        const remoteFeetY = remote.y + PLAYER_HITBOX.y + PLAYER_HITBOX.h;
        sortedList.push({
            ySort: remoteFeetY,
            zSubSort: 20,
            type: 'player',
            draw: () => {
                this.playerRenderer.draw(remote, timestamp, undefined);
                drawName(remote);
                drawChat(remote);
            }
        });
    });

    backgroundList.sort((a, b) => a.zSubSort - b.zSubSort);
    backgroundList.forEach(item => item.draw(debugMode));

    sortedList.sort((a, b) => {
        if (Math.abs(a.ySort - b.ySort) > 0.001) return a.ySort - b.ySort;
        return a.zSubSort - b.zSubSort;
    });
    sortedList.forEach(item => item.draw(debugMode));
    overheadList.forEach(item => item.draw(debugMode));

    if (particles) this.drawParticles(particles);
    this.drawDebug(debugMode, startCol, startRow, endCol, endRow, player, ladderTiles, swimmableTiles, ladderBounds);
    
    // --- GAMEPLAY CURSOR (SELECTOR) ---
    // Draw cursor if a tool is active OR if carrying an item
    const shouldDrawCursor = interactionTarget && (activeTool !== ToolType.None || !!player.carriedItem);
    
    if (shouldDrawCursor && interactionTarget) {
        this.drawCursor(interactionTarget.x, interactionTarget.y, timestamp);
    }

    // --- DEBUG TARGET BOX ---
    if (interactionTarget && INTERACTION_CONFIG.showDebugBox) {
        const px = interactionTarget.x * SCALED_TILE_SIZE;
        const py = interactionTarget.y * SCALED_TILE_SIZE;
        
        this.ctx.strokeStyle = targetCrate ? '#00FF00' : '#FFFFFF'; 
        this.ctx.lineWidth = targetCrate ? 4 : 3;
        this.ctx.setLineDash(targetCrate ? [] : [5, 5]);
        this.ctx.strokeRect(px, py, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
        this.ctx.setLineDash([]);
        
        this.ctx.fillStyle = targetCrate ? '#00FF00' : '#FFFFFF';
        this.ctx.font = 'bold 12px monospace';
        if (targetCrate) this.ctx.fillText("CRATE DETECTED", px + 4, py - 4);
    }

    this.ctx.restore();
  }

  // --- HELPERS ---

  private drawSpeechBubble(x: number, y: number, text: string) {
    this.ctx.font = 'bold 12px monospace';
    const padding = 6;
    const metrics = this.ctx.measureText(text);
    const textHeight = 12; 
    const w = metrics.width + (padding * 2);
    const h = textHeight + (padding * 2);
    
    const bx = x - (w / 2);
    const by = y - h - 15; // Shift up above name tag area
    
    // Shadow/Border (Simple black border)
    this.ctx.fillStyle = 'white';
    this.ctx.fillRect(bx, by, w, h);
    
    this.ctx.strokeStyle = 'black';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(bx, by, w, h);
    
    // Triangle pointer
    this.ctx.beginPath();
    this.ctx.moveTo(x, by + h);
    this.ctx.lineTo(x - 5, by + h);
    this.ctx.lineTo(x, by + h + 5);
    this.ctx.lineTo(x + 5, by + h);
    this.ctx.closePath();
    this.ctx.fillStyle = 'white';
    this.ctx.fill();
    this.ctx.stroke();

    // Re-fill triangle top to hide the border line crossing it (simple trick)
    this.ctx.fillStyle = 'white';
    this.ctx.fillRect(x - 4, by + h - 1, 8, 2);

    // Text
    this.ctx.fillStyle = 'black';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(text, x, by + (h/2));
  }

  private drawChicken(chicken: Chicken) {
      const img = this.assetManager.getImage('chicken_white');
      if (!img) return;

      const px = chicken.x * SCALED_TILE_SIZE;
      const py = chicken.y * SCALED_TILE_SIZE;

      // Determine Sprite Row based on user spec
      // 0: Walk Left
      // 1: Walk Down (Diagonal)
      // 2: Walk Right
      // 3: Sleep Left
      // 4: Sleep Down
      // 5: Sleep Up
      // 6: Eat

      let row = 0;
      let flip = false;

      if (chicken.state === ChickenState.Eat) {
          row = 6;
      } else if (chicken.state === ChickenState.Sleep) {
          switch(chicken.direction) {
              case Direction.Left: row = 3; break;
              case Direction.Right: row = 3; flip = true; break; // Mirror Left for Right
              case Direction.Down: row = 4; break;
              case Direction.Up: row = 5; break;
              default: row = 3; break;
          }
      } else {
          // Walk or Idle
          switch(chicken.direction) {
              case Direction.Left: row = 0; break;
              case Direction.Right: row = 2; break;
              case Direction.Down: row = 1; break;
              // No Walk Up sprite provided, reuse Right to avoid moonwalking (using Down would look like walking backwards)
              case Direction.Up: row = 2; break; 
              default: row = 1; break;
          }
      }

      // Animation Frame
      // 4 frames per row
      let frame = 0;
      if (chicken.state === ChickenState.Walk) {
          frame = Math.floor(chicken.animTime / 150) % 4;
      } else if (chicken.state === ChickenState.Eat) {
          frame = Math.floor(chicken.animTime / 200) % 4; 
      } else if (chicken.state === ChickenState.Sleep) {
          frame = Math.floor(chicken.animTime / 800) % 4; // Slow breathe
      } else {
          // Idle - just first frame or slow blink
          frame = 0; 
      }

      const SRC_SIZE = 16;
      const srcX = frame * SRC_SIZE;
      const srcY = row * SRC_SIZE;

      this.ctx.save();
      // Pivot at bottom center
      this.ctx.translate(px + SCALED_TILE_SIZE/2, py + SCALED_TILE_SIZE);
      
      if (flip) {
          this.ctx.scale(-1, 1);
      }

      // Draw centered
      this.ctx.drawImage(
          img, 
          srcX, srcY, SRC_SIZE, SRC_SIZE, 
          -SCALED_TILE_SIZE/2, -SCALED_TILE_SIZE, 
          SCALED_TILE_SIZE, SCALED_TILE_SIZE
      );

      this.ctx.restore();
  }

  private drawCursor(tx: number, ty: number, timestamp: number) {
        const cursorImg = this.assetManager.getImage('ui_extras');
        if (!cursorImg) return;

        const { small } = CURSOR_CONFIG;
        const TILES_IN_SPRITE = 3;
        const RAW_TILE_SIZE = 16;
        
        const srcX = small.startCol * RAW_TILE_SIZE;
        const srcY = small.startRow * RAW_TILE_SIZE;
        const srcSize = TILES_IN_SPRITE * RAW_TILE_SIZE; // 48px

        // Determine drawing position relative to target tile.
        // We want the MIDDLE tile of the 3x3 sprite to land perfectly on (tx, ty).
        // So we offset the drawing position by -1 tile.
        const px = (tx - 1) * SCALED_TILE_SIZE;
        const py = (ty - 1) * SCALED_TILE_SIZE;
        
        const destSize = TILES_IN_SPRITE * SCALED_TILE_SIZE;

        // Draw the full 3x3 sprite centered on the target
        this.ctx.drawImage(cursorImg, srcX, srcY, srcSize, srcSize, px, py, destSize, destSize);
  }

  private drawDynamicCrate(crate: FishCrate) {
      const imgId = crate.isFull ? 'player_Idle_Box_Fish' : 'player_Idle_Box';
      const img = this.assetManager.getImage(imgId);

      if (img) {
          const px = crate.x * SCALED_TILE_SIZE;
          const py = crate.y * SCALED_TILE_SIZE;
          
          const srcSize = 64; 
          const destSize = srcSize * (SCALED_TILE_SIZE / TILE_SIZE); 
          
          // Use config from debug for Y offset
          const offsetY = INTERACTION_CONFIG.crateRenderY;

          // Center horizontally on tile
          const destX = px + (SCALED_TILE_SIZE / 2) - (destSize / 2);
          
          // Bottom align + Custom Offset
          const destY = py + SCALED_TILE_SIZE - destSize + offsetY;

          this.ctx.drawImage(img, 0, 0, srcSize, srcSize, destX, destY, destSize, destSize);
      }
  }
  
  private drawFishJump(eff: Effect, timestamp: number) {
      if (!eff.startX || !eff.targetX || !eff.startY || !eff.targetY) return;

      const elapsed = timestamp - eff.startTime;
      if (elapsed < 0) return;

      const progress = Math.min(1, elapsed / eff.duration);
      
      const lx = eff.startX + (eff.targetX - eff.startX) * progress;
      const ly = eff.startY + (eff.targetY - eff.startY) * progress;

      const height = Math.sin(progress * Math.PI) * 1.5; 
      
      const px = lx * SCALED_TILE_SIZE;
      const py = (ly - height) * SCALED_TILE_SIZE;

      const fishImg = this.assetManager.getImage('fish_icons');
      if (fishImg && eff.itemId) {
         let srcX = 0;
         if (eff.itemId === 'fish') srcX = 0; 
         else if (eff.itemId.startsWith('fish_')) srcX = parseInt(eff.itemId.split('_')[1]);
         
         const srcY = 0;
         const size = SCALED_TILE_SIZE * 0.8;
         
         this.ctx.save();
         this.ctx.translate(px + SCALED_TILE_SIZE/2, py + SCALED_TILE_SIZE/2);
         const angle = Math.atan2(eff.targetY - eff.startY, eff.targetX - eff.startX);
         this.ctx.rotate(angle);
         
         this.ctx.drawImage(fishImg, srcX * 16, srcY * 16, 16, 16, -size/2, -size/2, size, size);
         this.ctx.restore();
      }
  }

  private drawDebugLabel(x: number, y: number, text: string, color: string = 'yellow') {
      if (!text) return;
      const px = x * SCALED_TILE_SIZE;
      const py = y * SCALED_TILE_SIZE;
      this.ctx.fillStyle = 'rgba(0,0,0,0.7)';
      this.ctx.fillRect(px, py, SCALED_TILE_SIZE, 12);
      this.ctx.fillStyle = color;
      this.ctx.font = '10px monospace';
      this.ctx.fillText(text, px + 2, py + 10);
  }

  private drawSingleSoil(tx: number, ty: number, tile: FarmTile, farmingState: Map<string, FarmTile>) {
      const soilImg = this.assetManager.getImage(this.SOIL_TILESET_ID);
      const soilTileset = this.mapData.tilesets.find(t => t.id === this.SOIL_TILESET_ID);
      const px = tx * SCALED_TILE_SIZE;
      const py = ty * SCALED_TILE_SIZE;

      const isWet = tile.state === SoilState.Watered || (tile.state === SoilState.Planted && tile.lastWatered !== undefined);
      
      if (isWet) {
          if (soilImg && soilTileset) {
              const checkWet = (t: FarmTile | undefined) => t && (t.state === SoilState.Watered || (t.state === SoilState.Planted && t.lastWatered !== undefined));
              const leftKey = `${tx - 1},${ty}`;
              const rightKey = `${tx + 1},${ty}`;
              const hasLeft = checkWet(farmingState.get(leftKey));
              const hasRight = checkWet(farmingState.get(rightKey));

              let srcX = 12; 
              const srcY = 3;  
              if (hasRight && !hasLeft) srcX = 13; 
              else if (hasLeft && !hasRight) srcX = 15; 
              else if (hasLeft && hasRight) srcX = 14; 

              this.ctx.drawImage(soilImg, srcX * soilTileset.tileSize, srcY * soilTileset.tileSize, soilTileset.tileSize, soilTileset.tileSize, px, py, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
          } else {
              this.ctx.fillStyle = DEBUG_COLORS.watered;
              this.ctx.fillRect(px, py, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
          }
      } else if (tile.state === SoilState.Tilled || tile.state === SoilState.Planted) {
          const seed = (tx * 12.9898 + ty * 78.233) * 43758.5453;
          const count = 7; 
          for(let i=0; i<count; i++) {
               const r1 = Math.abs(Math.sin(seed + i));
               const r2 = Math.abs(Math.cos(seed * i));
               const speckX = px + (r1 * (SCALED_TILE_SIZE - 4)) + 2;
               const speckY = py + (r2 * (SCALED_TILE_SIZE - 4)) + 2;
               const size = (i % 2 === 0) ? 3 : 2; 
               this.ctx.fillStyle = (i % 3 === 0) ? '#bcaaa4' : '#a1887f';
               this.ctx.fillRect(speckX, speckY, size, size);
          }
      }
  }

  private drawTile(tile: TileRaw, layerId: string, timestamp: number) {
      const tileset = this.mapData.tilesets.find(t => t.id === tile.tilesetId);
      if (tileset) {
          const img = this.assetManager.getImage(tileset.id);
          if (img) {
              let srcX = tile.srcX;
              let srcY = tile.srcY;

              const localId = (tile.srcY * tileset.columns) + tile.srcX;
              const animKey = `${tileset.id}_${localId}`;
              const animation = this.animationCache.get(animKey);

              if (animation) {
                  const time = timestamp % animation.totalDuration;
                  const frame = animation.frames.find(f => time >= f.cumulativeDuration && time < f.cumulativeDuration + f.duration);
                  if (frame) {
                      srcX = frame.tileId % tileset.columns;
                      srcY = Math.floor(frame.tileId / tileset.columns);
                  }
              }

              this.ctx.drawImage(img, srcX * tileset.tileSize, srcY * tileset.tileSize, tileset.tileSize, tileset.tileSize, tile.x * SCALED_TILE_SIZE, tile.y * SCALED_TILE_SIZE, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
          }
      }
  }

  private drawSinglePlant(data: { tx: number, ty: number, tile: FarmTile }) {
      const { tx, ty, tile } = data;
      const px = tx * SCALED_TILE_SIZE;
      const py = ty * SCALED_TILE_SIZE;
      const seedOX = 1;
      const seedOY = -15; 
      const cropsImg = this.assetManager.getImage('summer_crops');

      if (tile.plantType === 'sunflower') {
           if (cropsImg) {
               const stage = Math.max(0, tile.growthStage || 0);
               const isTall = stage >= 3; 
               const srcWidth = 16;
               const srcHeight = isTall ? 32 : 16;
               const srcX = stage * 16; 
               const srcY = isTall ? (2 * 16) : (3 * 16); 

               const destSize = SCALED_TILE_SIZE;
               const drawW = destSize;
               const drawH = isTall ? destSize * 2 : destSize;
               const drawX = px + seedOX; 
               const drawY = isTall ? (py - SCALED_TILE_SIZE + seedOY) : (py + seedOY);

               this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
               this.ctx.beginPath();
               this.ctx.ellipse(px + SCALED_TILE_SIZE/2, py + SCALED_TILE_SIZE - 5 + seedOY, 8, 4, 0, 0, Math.PI*2);
               this.ctx.fill();

               this.ctx.drawImage(cropsImg, srcX, srcY, srcWidth, srcHeight, drawX, drawY, drawW, drawH);
           }
      }
  }

  private drawSingleDrop(drop: DroppedItem, timestamp: number) {
     const itemsImg = this.assetManager.getImage('items_sheet');
     const cropsImg = this.assetManager.getImage('summer_crops');
     const fishImg = this.assetManager.getImage('fish_sheet'); 
     const fishIconsImg = this.assetManager.getImage('fish_icons'); 
     
     const px = drop.x * SCALED_TILE_SIZE;
     const py = drop.y * SCALED_TILE_SIZE;
     
     let yOffset = 0;
     if (drop.targetX !== drop.startX || drop.targetY !== drop.startY) {
        const totalDist = Math.sqrt(Math.pow(drop.targetX - drop.startX, 2) + Math.pow(drop.targetY - drop.startY, 2));
        const currentDist = Math.sqrt(Math.pow(drop.x - drop.startX, 2) + Math.pow(drop.y - drop.startY, 2));
        
        if (totalDist > 0) {
             const t = currentDist / totalDist;
             if (t < 1) {
                 const JUMP_HEIGHT = 24; 
                 yOffset = -1 * (4 * JUMP_HEIGHT * t * (1-t));
             }
        }
     }
     
     const floatOffset = Math.sin(timestamp / 200) * 5;
     const totalOffset = yOffset + (yOffset === 0 ? floatOffset : 0);

     let img = itemsImg;
     if (drop.itemId === 'sunflower_seed' || drop.itemId === 'sunflower') img = cropsImg;
     else if (drop.itemId === 'fish') img = fishImg;
     else if (drop.itemId.startsWith('fish_')) img = fishIconsImg;
     else if (drop.itemId === 'crate') {
         const crateIcon = this.assetManager.getImage('player_Idle_Box');
         if (crateIcon) {
            this.ctx.fillStyle = 'rgba(0,0,0,0.4)';
            this.ctx.beginPath();
            this.ctx.ellipse(px + SCALED_TILE_SIZE/2, py + SCALED_TILE_SIZE - 4, 8, 4, 0, 0, Math.PI*2);
            this.ctx.fill();
            this.ctx.drawImage(crateIcon, 0, 0, 64, 64, px, py + totalOffset - 8, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
            return;
         }
     }

     if (img) {
        this.ctx.fillStyle = 'rgba(0,0,0,0.4)';
        this.ctx.beginPath();
        this.ctx.ellipse(px + SCALED_TILE_SIZE/2, py + SCALED_TILE_SIZE - 4, 8, 4, 0, 0, Math.PI*2);
        this.ctx.fill();

        let sx = drop.srcX;
        const sy = drop.srcY;

        if (drop.itemId === 'wood') {
            const isBlink = Math.floor(timestamp / 500) % 2 === 0;
            sx = isBlink ? 3 : 10;
        }

        const SRC_SIZE = 16;
        this.ctx.drawImage(img, sx * SRC_SIZE, sy * SRC_SIZE, SRC_SIZE, SRC_SIZE, px + 8, py + totalOffset - 8, SCALED_TILE_SIZE - 16, SCALED_TILE_SIZE - 16);
     }
  }

  private drawSingleEffect(eff: Effect, timestamp: number) {
       if (eff.type === 'tree_damage') {
           const tileset = this.mapData.tilesets.find(t => t.id === eff.tilesetId);
           if (!tileset) return;
           const img = this.assetManager.getImage(tileset.id);
           if (!img) return;

           const px = eff.x * SCALED_TILE_SIZE;
           const py = eff.y * SCALED_TILE_SIZE;
           
           const widthInTiles = eff.targetWidth || 2;
           const heightInTiles = eff.targetHeight || (eff.variant === 'stump' ? 1 : 3);
           const destW = widthInTiles * SCALED_TILE_SIZE;
           const destH = heightInTiles * SCALED_TILE_SIZE;

           this.ctx.save();
           const elapsed = timestamp - eff.startTime;
           const TOTAL_FRAMES = 4;
           const frameIndex = Math.floor((elapsed / eff.duration) * TOTAL_FRAMES);
           const clampedFrame = Math.min(frameIndex, TOTAL_FRAMES - 1);
           
           const baseSrcX = eff.targetSrcX ?? 0;
           const frameOffset = clampedFrame * widthInTiles; 
           
           const srcX = (baseSrcX + frameOffset) * tileset.tileSize;
           const srcY = (eff.targetSrcY ?? 0) * tileset.tileSize;
           const srcW = widthInTiles * tileset.tileSize;
           const srcH = heightInTiles * tileset.tileSize;

           this.ctx.drawImage(img, srcX, srcY, srcW, srcH, px, py, destW, destH);
           this.ctx.restore();
       }
  }

  private drawParticles(particles: Particle[]) {
    particles.forEach(p => {
        const px = p.x * SCALED_TILE_SIZE;
        const py = p.y * SCALED_TILE_SIZE;
        this.ctx.fillStyle = p.color;
        this.ctx.fillRect(px, py, p.size, p.size);
    });
  }

  private drawDebug(
    debugMode: boolean,
    startCol: number, startRow: number, endCol: number, endRow: number,
    player: Player,
    ladderTiles: Rect[],
    swimmableTiles: Rect[],
    ladderBounds: {x: number, y: number, w: number, h: number}
  ) {
    if (!debugMode) return;

    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    this.ctx.lineWidth = 1;
    for(let x = startCol; x <= endCol; x++) {
       this.ctx.beginPath();
       this.ctx.moveTo(x * SCALED_TILE_SIZE, startRow * SCALED_TILE_SIZE);
       this.ctx.lineTo(x * SCALED_TILE_SIZE, endRow * SCALED_TILE_SIZE);
       this.ctx.stroke();
    }
    for(let y = startRow; y <= endRow; y++) {
       this.ctx.beginPath();
       this.ctx.moveTo(startCol * SCALED_TILE_SIZE, y * SCALED_TILE_SIZE);
       this.ctx.lineTo(endCol * SCALED_TILE_SIZE, y * SCALED_TILE_SIZE);
       this.ctx.stroke();
    }

    const phx = (player.x + PLAYER_HITBOX.x) * SCALED_TILE_SIZE;
    const phy = (player.y + PLAYER_HITBOX.y) * SCALED_TILE_SIZE;
    const phw = PLAYER_HITBOX.w * SCALED_TILE_SIZE;
    const phh = PLAYER_HITBOX.h * SCALED_TILE_SIZE;
    this.ctx.strokeStyle = 'red';
    this.ctx.strokeRect(phx, phy, phw, phh);

    ladderTiles.forEach(l => {
         const lx = (l.x + ladderBounds.x) * SCALED_TILE_SIZE;
         const ly = (l.y + ladderBounds.y) * SCALED_TILE_SIZE;
         const lw = (l.w * ladderBounds.w) * SCALED_TILE_SIZE;
         const lh = (l.h * ladderBounds.h) * SCALED_TILE_SIZE;
         this.ctx.fillStyle = 'rgba(255, 165, 0, 0.4)';
         this.ctx.fillRect(lx, ly, lw, lh);
         this.ctx.strokeStyle = 'orange';
         this.ctx.strokeRect(lx, ly, lw, lh);
    });

    this.ctx.fillStyle = 'rgba(0, 0, 255, 0.3)';
    swimmableTiles.forEach(s => {
        this.ctx.fillRect(s.x * SCALED_TILE_SIZE, s.y * SCALED_TILE_SIZE, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
    });
  }
}
