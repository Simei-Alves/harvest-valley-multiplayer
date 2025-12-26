
import { MapDataRaw } from '../../types';

export class ShopSystem {
  private shopLocations: {x: number, y: number}[] = [];
  // The specific tileset filename provided by the user
  private readonly SHOP_TILESET_KEY = 'tileset-1765067650992';

  constructor(mapData: MapDataRaw) {
    this.scanForShops(mapData);
  }

  private scanForShops(mapData: MapDataRaw) {
     // Find the tileset that matches the user's file
     const tileset = mapData.tilesets.find(t => t.url.includes(this.SHOP_TILESET_KEY));
     
     if (!tileset) {
         console.warn(`ShopSystem: Could not find tileset containing '${this.SHOP_TILESET_KEY}'`);
         return;
     }

     // User Specs (1-based): Rows 10, 11, 12 | Cols 1, 2, 3
     // Converted to 0-based: Rows 9, 10, 11 | Cols 0, 1, 2
     const targetSrcY = [9, 10, 11];
     const targetSrcX = [0, 1, 2];

     mapData.layers.forEach(layer => {
         if (!layer.visible) return;
         layer.tiles.forEach(tile => {
             if (tile.tilesetId === tileset.id) {
                 if (targetSrcX.includes(tile.srcX) && targetSrcY.includes(tile.srcY)) {
                     this.shopLocations.push({ x: tile.x, y: tile.y });
                 }
             }
         });
     });
     
     console.log(`ShopSystem: Found ${this.shopLocations.length} shop tiles.`);
  }

  public isNearShop(px: number, py: number): boolean {
      if (this.shopLocations.length === 0) return false;

      // Check distance to any shop tile. 
      // Shop is 3x3, we want to be within ~3 tiles of any part of it.
      const PROXIMITY_THRESHOLD = 3.0; 

      return this.shopLocations.some(loc => {
          const dist = Math.sqrt(Math.pow(px - loc.x, 2) + Math.pow(py - loc.y, 2));
          return dist <= PROXIMITY_THRESHOLD;
      });
  }
}
