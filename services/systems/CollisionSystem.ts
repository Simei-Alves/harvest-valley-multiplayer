

import { MapDataRaw, Rect, Player } from '../../types';
import { TILE_SIZE } from '../../constants';
import { PLAYER_HITBOX } from '../../config/playerConfig';

export class CollisionSystem {
  public staticColliders: Rect[] = [];
  public ladderTiles: Rect[] = [];
  public swimmableTiles: Rect[] = [];
  
  // Tunable Ladder Bounds (relative to tile)
  public ladderBounds = { x: 0, y: 0, w: 1, h: 1 };

  constructor(private mapData: MapDataRaw) {
    this.rebuildColliders();
  }

  public rebuildColliders() {
    this.staticColliders = [];
    this.ladderTiles = [];
    
    // Map to track if a tile coordinate is swimmable. 
    const swimmableMap = new Map<string, boolean>();
    const bridgeLevels = new Map<string, number>();

    // 1. Identify Bridges
    this.mapData.layers.forEach((layer, layerIdx) => {
        if (!layer.visible) return;
        layer.tiles.forEach(tile => {
            const tileset = this.mapData.tilesets.find(t => t.id === tile.tilesetId);
            if (!tileset) return;
            
            const name = tileset.name.toLowerCase();
            const layerName = layer.name.toLowerCase();
            const isBridge = name.includes('bridge') || layerName.includes('bridge');
            
            if (isBridge) {
                const key = `${tile.x},${tile.y}`;
                const currentMax = bridgeLevels.get(key) || -1;
                if (layerIdx > currentMax) {
                    bridgeLevels.set(key, layerIdx);
                }
            }
        });
    });

    // 2. Identify Collisions & Ladders & Water
    const collisionLayer = this.mapData.layers.find(l => 
        l.name.toLowerCase() === "collisions" || l.id === "layer-collisions"
    );

    this.mapData.layers.forEach((layer, layerIdx) => {
        if (!layer.visible) return;

        const layerName = layer.name.toLowerCase();
        const isMetaCollisionLayer = layer === collisionLayer || 
                                     layerName.includes('collision') || 
                                     layerName.includes('colisao');
        
        const isMaterialLayer = isMetaCollisionLayer ||
                                 layerName.includes('water') || 
                                 layerName.includes('river') || 
                                 layerName.includes('ocean') ||
                                 layerName.includes('agua') ||
                                 layerName.includes('lake') ||
                                 layerName.includes('sea') ||
                                 layerName.includes('pond');

        layer.tiles.forEach(tile => {
             // Skip if under a bridge
             const bridgeLayerIdx = bridgeLevels.get(`${tile.x},${tile.y}`);
             if (bridgeLayerIdx !== undefined && bridgeLayerIdx > layerIdx) return;

             const tileset = this.mapData.tilesets.find(t => t.id === tile.tilesetId);
             const tilesetName = tileset ? tileset.name.toLowerCase() : '';
             const tilesetUrl = tileset ? tileset.url : '';
             const filename = tilesetUrl.split('/').pop() || '';
             
             // --- LADDER DETECTION ---
             let isLadder = false;
             if (layerName.includes('ladder') || layerName.includes('escada') || 
                 tilesetName.includes('ladder') || tilesetName.includes('escada')) {
                 isLadder = true;
             }
             if (filename.includes('tileset-1765148303802')) {
                 const isRow = tile.srcY === 12 || tile.srcY === 13;
                 const isCol = tile.srcX === 13 || tile.srcX === 14;
                 if (isRow && isCol) isLadder = true;
             }

             if (isLadder) {
                 this.ladderTiles.push({ x: tile.x, y: tile.y, w: 1, h: 1 });
                 swimmableMap.set(`${tile.x},${tile.y}`, false);
                 return;
             }
             
             // --- SWIM DETECTION ---
             let isWater = false;
             if (filename.includes('tileset-1765046603651') && tile.srcX === 9 && tile.srcY === 14) isWater = true;
             if (filename.includes('tileset-1765046598902') && tile.srcY === 7 && tile.srcX <= 13) isWater = true;
             if (filename.includes('tileset-1765050436184')) isWater = true;
             if (filename.includes('tileset-1765050437589')) isWater = true;
             if (filename.includes('tileset-1765046602753') && tile.srcY === 20 && tile.srcX <= 24) isWater = true;

             const key = `${tile.x},${tile.y}`;
             if (!isMetaCollisionLayer) {
                 if (isWater) {
                     swimmableMap.set(key, true);
                 } else {
                     swimmableMap.set(key, false);
                 }
             }

             // --- COLLISION ---
             const shouldAddFullLayerCollision = isMaterialLayer && !isWater;

             if (shouldAddFullLayerCollision) {
                 this.staticColliders.push({ x: tile.x, y: tile.y, w: 1, h: 1 });
                 return;
             }

             if (tileset && tileset.collisions) {
                 const localId = tile.srcY * tileset.columns + tile.srcX;
                 const collisionDefs = tileset.collisions[localId];
                 
                 if (collisionDefs) {
                     collisionDefs.forEach(def => {
                         this.staticColliders.push({
                             x: tile.x + (def.x / TILE_SIZE),
                             y: tile.y + (def.y / TILE_SIZE),
                             w: def.width / TILE_SIZE,
                             h: def.height / TILE_SIZE
                         });
                     });
                 }
             }
        });
    });

    this.swimmableTiles = [];
    swimmableMap.forEach((val, key) => {
        if (val === true) {
            const [x, y] = key.split(',').map(Number);
            this.swimmableTiles.push({ x, y, w: 1, h: 1 });
        }
    });
  }

  public checkCollision(targetX: number, targetY: number): boolean {
      const playerRect: Rect = {
          x: targetX + PLAYER_HITBOX.x,
          y: targetY + PLAYER_HITBOX.y,
          w: PLAYER_HITBOX.w,
          h: PLAYER_HITBOX.h
      };

      const onLadder = this.isOverlappingLadder(targetX, targetY);

      for (const obstacle of this.staticColliders) {
          if (this.rectIntersect(playerRect, obstacle)) {
              if (onLadder) return false;
              return true;
          }
      }

      return false;
  }

  public isTileBlocked(tileX: number, tileY: number): boolean {
      // Check Static Colliders
      for (const obstacle of this.staticColliders) {
          const cx = tileX + 0.5;
          const cy = tileY + 0.5;
          if (cx >= obstacle.x && cx <= obstacle.x + obstacle.w &&
              cy >= obstacle.y && cy <= obstacle.y + obstacle.h) {
              return true;
          }
      }
      return false;
  }

  public getOverlappingLadder(x: number, y: number): Rect | null {
      const playerRect: Rect = {
          x: x + PLAYER_HITBOX.x,
          y: y + PLAYER_HITBOX.y,
          w: PLAYER_HITBOX.w,
          h: PLAYER_HITBOX.h
      };
      
      for (const ladder of this.ladderTiles) {
          const ladderRect: Rect = {
              x: ladder.x + this.ladderBounds.x,
              y: ladder.y + this.ladderBounds.y,
              w: ladder.w * this.ladderBounds.w,
              h: ladder.h * this.ladderBounds.h
          };

          if (this.rectIntersect(playerRect, ladderRect)) {
              return ladder;
          }
      }
      return null;
  }

  public isOverlappingLadder(x: number, y: number): boolean {
      return this.getOverlappingLadder(x, y) !== null;
  }
  
  public isOverlappingSwimmable(x: number, y: number): boolean {
      const playerRect: Rect = {
          x: x + PLAYER_HITBOX.x,
          y: y + PLAYER_HITBOX.y,
          w: PLAYER_HITBOX.w,
          h: PLAYER_HITBOX.h
      };
      
      for (const tile of this.swimmableTiles) {
          if (this.rectIntersect(playerRect, tile)) {
              return true;
          }
      }
      return false;
  }

  private rectIntersect(r1: Rect, r2: Rect): boolean {
      return (r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y);
  }
}