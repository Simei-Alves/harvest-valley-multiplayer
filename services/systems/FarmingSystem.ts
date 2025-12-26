
import { FarmTile, SoilState, ToolType, MapDataRaw, InventoryItem, DroppedItem, Particle } from '../../types';
import { TILE_SIZE } from '../../constants';

export class FarmingSystem {
  private tiles: Map<string, FarmTile> = new Map();
  private mapData: MapDataRaw;

  // Constants for growth
  private readonly STAGE_DURATION_MS = 1500;
  private readonly MAX_STAGE = 5;

  // Tile checking constants
  private readonly ALLOWED_SOIL_ID = "tileset-1765046605881";
  private readonly ALLOWED_SOIL_NAME = "Modular_Tilled Soil and wet soil";

  constructor(mapData: MapDataRaw) {
    this.mapData = mapData;
  }

  public getTiles(): Map<string, FarmTile> {
    return this.tiles;
  }

  public update(now: number) {
    this.tiles.forEach((tile, key) => {
        if (tile.state === SoilState.Planted && tile.plantType === 'sunflower' && tile.plantedAt !== undefined) {
             // Only start growing if watered at least once
             if (tile.lastWatered !== undefined) {
                  const timeSinceWatered = now - tile.lastWatered;
                  const expectedStage = Math.floor(timeSinceWatered / this.STAGE_DURATION_MS);
                  const finalStage = Math.min(expectedStage, this.MAX_STAGE);

                  if (finalStage >= 0 && finalStage !== tile.growthStage) {
                      tile.growthStage = finalStage;
                  }
             }
        }
    });
  }

  public handleToolAction(
      tool: ToolType, 
      tx: number, 
      ty: number, 
      selectedItem?: InventoryItem,
      isBlocked?: boolean
  ): { 
      actionPerformed: boolean; 
      log: string; 
      particles?: { x: number, y: number, color: string, count: number };
      inventoryConsumed?: boolean;
      drop?: { itemId: string, x: number, y: number };
      removeTile?: boolean;
  } {
      const key = `${tx},${ty}`;
      const currentTile = this.tiles.get(key);
      
      const result = { 
          actionPerformed: false, 
          log: '', 
          particles: undefined as any,
          inventoryConsumed: false,
          drop: undefined as any,
          removeTile: false
      };

      if (tool === ToolType.Hoe) {
          if (!currentTile) {
              if (this.isTillable(tx, ty) && !isBlocked) {
                  this.tiles.set(key, { state: SoilState.Tilled });
                  result.actionPerformed = true;
                  result.log = `Hoe: Tilled soil @ ${tx},${ty}`;
                  // Changed color to lighter brown for visibility and increased count
                  result.particles = { x: tx, y: ty, color: '#a1887f', count: 16 };
              } else {
                  result.log = `Hoe: Cannot till here`;
              }
          } else {
              result.log = `Hoe: Already tilled`;
          }
      } 
      else if (tool === ToolType.Hand) {
          // Allow planting on Tilled OR Watered soil
          const isTillOrWet = currentTile && (currentTile.state === SoilState.Tilled || currentTile.state === SoilState.Watered);
          
          if (isTillOrWet) {
               if (selectedItem && selectedItem.id === 'sunflower_seed' && selectedItem.count > 0) {
                   const wasWet = currentTile.state === SoilState.Watered;
                   this.tiles.set(key, { 
                       ...currentTile, 
                       state: SoilState.Planted, 
                       plantType: 'sunflower',
                       growthStage: 0,
                       plantedAt: performance.now(),
                       // If soil was already wet, preserve that state so it counts as watered immediately
                       lastWatered: wasWet ? performance.now() : undefined
                   });
                   result.actionPerformed = true;
                   result.inventoryConsumed = true;
                   result.log = `Hand: Planted Sunflower`;
               } else {
                   result.log = `Hand: Need Seed selected`;
               }
          }
      } 
      else if (tool === ToolType.WateringCan) {
        if (currentTile && (currentTile.state === SoilState.Planted || currentTile.state === SoilState.Tilled || currentTile.state === SoilState.Watered)) {
            const isAlreadyWet = currentTile.state === SoilState.Watered || currentTile.lastWatered !== undefined;
            
            if (isAlreadyWet) {
                 result.log = `Water: Already watered.`;
            } else {
                const newState = currentTile.state === SoilState.Planted ? SoilState.Planted : SoilState.Watered;
                this.tiles.set(key, { 
                    ...currentTile, 
                    state: newState,
                    lastWatered: performance.now(),
                });
                result.actionPerformed = true;
                result.log = `Water: Watered soil/crop.`;
            }
        } else {
            result.log = `Water: Nothing to water`;
        }
      } 
      else if (tool === ToolType.Sickle) {
          if (currentTile && currentTile.plantType === 'sunflower' && currentTile.growthStage !== undefined && currentTile.growthStage >= 5) { 
              result.drop = { itemId: 'sunflower', x: tx, y: ty };
              result.removeTile = true;
              result.actionPerformed = true;
              result.log = `Sickle: Harvested Sunflower`;
              
              // Remove the tile data completely to return soil to initial state
              this.tiles.delete(key);
          } else {
               result.log = `Sickle: Nothing to harvest`;
          }
      }

      return result;
  }

  // Checks if a tile is valid for farming (must be from specific tileset)
  private isTillable(x: number, y: number): boolean {
    for (const layer of this.mapData.layers) {
        if (!layer.visible) continue;
        const tile = layer.tiles.find(t => t.x === x && t.y === y);
        if (tile) {
            const tileset = this.mapData.tilesets.find(t => t.id === tile.tilesetId);
            if (tileset && (tileset.id === this.ALLOWED_SOIL_ID || tileset.name === this.ALLOWED_SOIL_NAME)) {
                return true;
            }
        }
    }
    return false;
  }
}
