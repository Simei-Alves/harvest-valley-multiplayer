
import { InventoryItem, DroppedItem, Player } from '../../types';
import { CollisionSystem } from './CollisionSystem';
import { MapDataRaw } from '../../types';

export class InventorySystem {
  public inventory: InventoryItem[] = [];
  public drops: DroppedItem[] = [];
  
  private mapData: MapDataRaw;

  constructor(mapData: MapDataRaw) {
      this.mapData = mapData;
  }

  public updateDrops(now: number, player: Player, collisionSystem: CollisionSystem): string | null {
    const JUMP_DURATION = 600; 
    let log: string | null = null;

    this.drops = this.drops.filter(drop => {
        const elapsed = now - drop.spawnTime;
        let progress = elapsed / JUMP_DURATION;
        if (progress > 1) progress = 1;

        drop.x = drop.startX + (drop.targetX - drop.startX) * progress;
        drop.y = drop.startY + (drop.targetY - drop.startY) * progress;

        // Pickup Logic
        if (progress >= 1) {
            const px = player.x + 0.5;
            const py = player.y + 0.5;
            const dx = drop.x; 
            const dy = drop.y;
            const dist = Math.sqrt((px - dx) ** 2 + (py - dy) ** 2);
            
            if (dist < 0.8) {
                // Regular pickup
                this.addToInventory(drop);
                log = `Collected: ${drop.itemId} x${drop.count || 1}`;
                return false; // Remove from world
            }
        }
        return true; // Keep in world
    });

    return log;
  }

  public addDirectlyToInventory(itemId: string, count: number) {
      const coords = this.resolveItemSprite(itemId);
      const existing = this.inventory.find(i => i.id === itemId);
      if (existing) {
          existing.count += count;
      } else {
          this.inventory.push({
              id: itemId,
              count: count,
              srcX: coords.srcX,
              srcY: coords.srcY
          });
      }
  }

  public addToInventory(drop: DroppedItem) {
      // Re-use logic for direct add to handle sprite resolution
      this.addDirectlyToInventory(drop.itemId, drop.count || 1);
  }

  public consumeItem(item: InventoryItem) {
      item.count--;
      if (item.count <= 0) {
           const idx = this.inventory.indexOf(item);
           if (idx > -1) this.inventory.splice(idx, 1);
      }
  }

  public cleanupEmpty() {
      this.inventory = this.inventory.filter(i => i.count > 0);
  }

  public spawnDrop(worldX: number, worldY: number, itemId: string, count: number = 1, collisionSystem: CollisionSystem) {
        const coords = this.resolveItemSprite(itemId);
        const target = this.findValidDropTarget(worldX, worldY, collisionSystem);

        this.drops.push({
            id: `drop-${Date.now()}-${Math.random()}`,
            itemId: itemId,
            count: count,
            x: worldX,
            y: worldY,
            srcX: coords.srcX,
            srcY: coords.srcY,
            srcX_outline: coords.srcX,
            srcY_outline: coords.srcY + 1,
            spawnTime: performance.now(),
            startX: worldX,
            startY: worldY,
            targetX: target.x,
            targetY: target.y
        });
  }

  private findValidDropTarget(startX: number, startY: number, collisionSystem: CollisionSystem): { x: number, y: number } {
    const attempts = 20;
    for (let i = 0; i < attempts; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.5 + Math.random() * 1.5; 
        
        const candidateX = startX + Math.cos(angle) * radius;
        const candidateY = startY + Math.sin(angle) * radius;

        if (candidateX < 0 || candidateY < 0 || 
            candidateX >= this.mapData.map.width || 
            candidateY >= this.mapData.map.height) {
            continue;
        }

        const tx = Math.floor(candidateX);
        const ty = Math.floor(candidateY);

        if (!collisionSystem.isTileBlocked(tx, ty)) {
            return { x: tx + 0.5, y: ty + 0.5 };
        }
    }
    return { x: startX, y: startY };
  }

  public resolveItemSprite(itemId: string): { srcX: number, srcY: number } {
        let srcX = 0;
        let srcY = 0;
        if (itemId === 'sunflower_seed') {
            srcX = 0; srcY = 3; 
        } else if (itemId === 'sunflower') {
            srcX = 9; srcY = 3;
        } else if (itemId === 'wood') {
            srcX = 3; srcY = 0;
        } else if (itemId === 'fish') {
            srcX = 11; srcY = 0; 
        } else if (itemId.startsWith('fish_')) {
            const id = parseInt(itemId.split('_')[1]);
            srcX = id; srcY = 0; 
        } else if (itemId === 'crate' || itemId === 'crate_full') {
            // Placeholder: handled by Inventory.tsx to use custom icon
            srcX = 0; srcY = 0;
        }
        return { srcX, srcY };
  }
}