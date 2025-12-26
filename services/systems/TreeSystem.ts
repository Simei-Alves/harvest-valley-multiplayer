

import { TreeDefinition, MapDataRaw, TileRaw, Effect, DroppedItem } from '../../types';
import { TREE_CONFIG } from '../../config/treeConfig';
import { TILE_SIZE } from '../../constants';

export class TreeSystem {
  private objectHealth: Map<string, number> = new Map();
  private mapData: MapDataRaw;

  constructor(mapData: MapDataRaw) {
    this.mapData = mapData;
  }

  public handleAxe(tx: number, ty: number): { 
      effects: Effect[], 
      drops: { itemId: string, x: number, y: number }[], 
      mapModified: boolean,
      log: string 
  } {
    const result = { effects: [] as Effect[], drops: [] as any[], mapModified: false, log: '' };
    result.log = `Action: Axe @ (${tx}, ${ty})`;

    let hitContext: { 
        layer: any, 
        tile: TileRaw, 
        def: any, 
        anchorX: number, 
        anchorY: number,
        isStump: boolean 
    } | null = null;

    // Find the tree part at tx, ty
    for (const layer of this.mapData.layers) {
        if (!layer.visible) continue;
        
        const tile = layer.tiles.find(t => t.x === tx && t.y === ty);
        if (!tile) continue;

        const tileset = this.mapData.tilesets.find(t => t.id === tile.tilesetId);
        if (!tileset) continue;

        const treeDefs = TREE_CONFIG[tileset.name];
        if (!treeDefs) continue;

        for (const def of treeDefs) {
            const isBodyX = tile.srcX >= def.srcX && tile.srcX < def.srcX + def.width;
            const isBodyY = tile.srcY >= def.srcY && tile.srcY < def.srcY + def.height;
            
            if (isBodyX && isBodyY) {
                hitContext = {
                    layer: layer, tile: tile, def: def,
                    anchorX: tile.x - (tile.srcX - def.srcX),
                    anchorY: tile.y - (tile.srcY - def.srcY),
                    isStump: false
                };
                break;
            } 

            const isStumpX = tile.srcX >= def.stumpCol && tile.srcX < def.stumpCol + def.width;
            const isStumpY = tile.srcY === def.stumpRow; 
            
            if (isStumpX && isStumpY) {
                 hitContext = {
                    layer: layer, tile: tile, def: def,
                    anchorX: tile.x - (tile.srcX - def.stumpCol),
                    anchorY: tile.y, 
                    isStump: true
                };
                break;
            }
        }
        if (hitContext) break; 
    }

    if (!hitContext) {
        result.log += " -> Miss";
        return result;
    }

    const { anchorX, anchorY, def, isStump, tile } = hitContext;
    const healthKey = `${anchorX},${anchorY}`;
    let health = this.objectHealth.get(healthKey);
    if (health === undefined) health = 3;

    health -= 1;
    this.objectHealth.set(healthKey, health);
    result.log += ` -> HIT! Health: ${health}`;

    // Create Damage Effect
    let animSrcX = def.srcX;
    let animSrcY = def.srcY;
    let variant: 'small' | 'large' | 'stump' = 'large';

    if (isStump) {
        animSrcX = def.stumpCol;
        animSrcY = def.stumpRow;
        variant = 'stump';
    } else {
        if (def.height < 3) variant = 'small';
    }

    result.effects.push({
        id: `eff-${Date.now()}`,
        type: 'tree_damage',
        x: anchorX, 
        y: anchorY, 
        startTime: performance.now(),
        // Increased duration to allow for 4-frame animation (approx 120ms per frame)
        duration: 480, 
        tilesetId: tile.tilesetId,
        variant: variant,
        targetSrcX: animSrcX,
        targetSrcY: animSrcY,
        targetWidth: def.width,
        targetHeight: isStump ? 1 : def.height // Pass the height for proper sorting
    });

    // Destroy Tree Logic
    if (health <= 0) {
        let clearMinX = anchorX;
        let clearMaxX = anchorX + def.width - 1;
        let clearMinY = anchorY;
        let clearMaxY = anchorY + (isStump ? 0 : def.height - 1); 

        this.mapData.layers.forEach(layer => {
            for(let i = layer.tiles.length - 1; i >= 0; i--) {
                const t = layer.tiles[i];
                if (t.x >= clearMinX && t.x <= clearMaxX && t.y >= clearMinY && t.y <= clearMaxY) {
                    if (t.tilesetId === tile.tilesetId) {
                        layer.tiles.splice(i, 1);
                        result.mapModified = true;
                    }
                }
            }
        });
        
        this.objectHealth.delete(healthKey);
        const isSmall = def.name.toLowerCase().includes('small');

        // If regular tree (not stump/small), leave a stump
        if (!isStump && !isSmall) {
            const stumpMapY = anchorY + def.height - 1;
            const targetLayer = hitContext.layer;

            for (let dx = 0; dx < def.width; dx++) {
                targetLayer.tiles.push({
                    x: anchorX + dx,
                    y: stumpMapY,
                    tilesetId: tile.tilesetId,
                    srcX: def.stumpCol + dx,
                    srcY: def.stumpRow
                });
            }

            const stumpKey = `${anchorX},${stumpMapY}`;
            this.objectHealth.set(stumpKey, 3);
            result.mapModified = true;
        }

        // Drop Wood
        result.drops.push({
            itemId: 'wood',
            x: anchorX + (def.width / 2) - 0.5,
            y: anchorY + (def.height - 1) + 0.2
        });
    }

    return result;
  }
}