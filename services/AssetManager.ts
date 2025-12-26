import { MapDataRaw } from '../types';
import { ASSETS_PATH, PLAYER_ASSETS_PATH, UI_ASSETS_PATH, CURSOR_CONFIG } from '../constants';
import { PLAYER_SPRITES } from '../config/playerConfig';

export class AssetManager {
  private images: Map<string, HTMLImageElement> = new Map();

  async loadMapAssets(mapData: MapDataRaw): Promise<void> {
    const promises = mapData.tilesets.map((tileset) => {
      return this.loadImage(tileset.id, `${ASSETS_PATH}${tileset.url}`, tileset.imageWidth, tileset.imageHeight);
    });

    // Load Standard Player Sprites
    Object.entries(PLAYER_SPRITES).forEach(([key, config]) => {
       // Check if it includes slash (in a subfolder)
       const path = config.file.includes('/') ? config.file : config.file; 
       promises.push(this.loadImage(`player_${key}`, `${PLAYER_ASSETS_PATH}${path}`, config.width * config.frames, config.height * 4));
    });

    // --- NEW: Load Pick Up / Carry Sprites ---
    const PICKUP_PATH = '/assets/Josh/Pick Up Itens/';
    // Now using 64x64 for all items in this folder
    const carryAssets = [
        // Box Overlays
        { id: 'player_Idle_Box', file: 'Idle Box.png', w: 64, h: 64 },
        { id: 'player_Idle_Box_Fish', file: 'Idle Box With Fish.png', w: 64, h: 64 },
        { id: 'player_Walk_Box', file: 'Walk Box.png', w: 64, h: 64 },
        { id: 'player_Walk_Box_Fish', file: 'Walk Box With Fish.png', w: 64, h: 64 },
        { id: 'player_Run_Box', file: 'Run Box.png', w: 64, h: 64 },
        { id: 'player_Run_Box_Fish', file: 'Run Box With Fish.png', w: 64, h: 64 },
        
        // Pick Up Animations (Composite)
        { id: 'player_PickUp', file: 'Pick Up Itens.png', w: 64, h: 64 }, // Body
        { id: 'player_PickUp_Box', file: 'Pick Up Itens Box.png', w: 64, h: 64 }, // Overlay
        { id: 'player_PickUp_Box_Fish', file: 'Pick Up Itens Box With Fish.png', w: 64, h: 64 }, // Overlay
        
        // Base Body Animations (arms up)
        { id: 'player_Carry_Idle', file: 'Idle.png', w: 64, h: 64 },
        { id: 'player_Carry_Walk', file: 'Walk.png', w: 64, h: 64 },
        { id: 'player_Carry_Run', file: 'Run.png', w: 64, h: 64 },
    ];

    carryAssets.forEach(asset => {
        // Assuming 4 directions (rows) * height, and frames * width
        // We load them large enough to cover the sheet
        promises.push(this.loadImage(asset.id, `${PICKUP_PATH}${asset.file}`, 512, 512));
    });


    // Load UI Assets
    promises.push(this.loadImage('ui_extras', `${UI_ASSETS_PATH}${CURSOR_CONFIG.file}`, 512, 512));
    
    // Load General UI (for Currency/Miris)
    promises.push(this.loadImage('ui_general', `${UI_ASSETS_PATH}0.2.png`, 512, 512));

    // Load HUD (For Inventory Icon)
    promises.push(this.loadImage('ui_hud', `${UI_ASSETS_PATH}HUD.png`, 512, 512));
    
    // Load Inventory Slots Frame
    promises.push(this.loadImage('ui_slots', `${UI_ASSETS_PATH}Inventory/Slots.png`, 224, 288));

    // Load Items Sprite Sheet for Dropped Items
    promises.push(this.loadImage('items_sheet', '/assets/Icons/Weapons/14.png', 512, 512));

    // Load Summer Crops for Sunflower
    promises.push(this.loadImage('summer_crops', '/assets/Farm Crops/Summer Crops.png', 128, 256));
    
    // Load Fish Sheet (for drops/inventory) - Using the path provided
    promises.push(this.loadImage('fish_icons', '/assets/Josh/Fishing/Fish.png', 128, 16));

    // Load Chicken Sprite
    // Assuming 64x64 for standard 4x4 frames of 16px
    promises.push(this.loadImage('chicken_white', '/assets/Farm Animals/Chicken/Chicken White.png', 64, 64));

    await Promise.all(promises);
  }

  private loadImage(id: string, src: string, w: number, h: number): Promise<void> {
    return new Promise<void>((resolve) => {
        const img = new Image();
        img.src = src;
        
        img.onerror = () => {
            console.warn(`Failed to load ${src}, using placeholder.`);
            this.createPlaceholder(id, w, h);
            resolve();
        };

        img.onload = () => {
          this.images.set(id, img);
          resolve();
        };
    });
  }

  // Create a grid pattern placeholder so we can see tiles even without assets
  private createPlaceholder(id: string, w: number, h: number) {
     const canvas = document.createElement('canvas');
     canvas.width = w;
     canvas.height = h;
     const ctx = canvas.getContext('2d');
     if(ctx) {
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = '#388E3C';
        ctx.lineWidth = 1;
        // Draw grid
        for(let y=0; y<h; y+=16) {
            for(let x=0; x<w; x+=16) {
                ctx.strokeRect(x,y,16,16);
            }
        }
        // Add Text ID
        ctx.fillStyle = 'black';
        ctx.font = '10px sans-serif';
        ctx.fillText(id.substring(0, 5), 2, 12);
     }
     const img = new Image();
     img.src = canvas.toDataURL();
     this.images.set(id, img);
  }

  getImage(id: string): HTMLImageElement | undefined {
    return this.images.get(id);
  }
}

export const assetManager = new AssetManager();