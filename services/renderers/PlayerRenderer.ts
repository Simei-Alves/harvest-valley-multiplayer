
import { Player, PlayerState, Direction, FishingState, ToolType, InventoryItem } from '../../types';
import { SCALED_TILE_SIZE, TILE_SIZE } from '../../constants';
import { PLAYER_SPRITES, DIR_TO_ROW } from '../../config/playerConfig';
import { AssetManager } from '../AssetManager';

export class PlayerRenderer {
  constructor(private ctx: CanvasRenderingContext2D, private assetManager: AssetManager) {}

  public draw(player: Player, timestamp: number, activeItem?: InventoryItem) {
      let baseKey = 'Idle';
      let overlayKey: string | null = null;
      let frameOverride: number | null = null;
      let isReversed = false;

      // Determine Base Action Key
      if (player.state === PlayerState.Climb) baseKey = 'Climb';
      else if (player.state === PlayerState.Swim) baseKey = 'Swim';
      else if (player.state === PlayerState.SwimIdle) baseKey = 'SwimIdle';
      else if (player.state === 'walk') baseKey = 'Walk';
      else if (player.state === 'run') baseKey = 'Run';
      else if (player.state === 'action' && player.actionTool) {
          if (player.actionTool === ToolType.Hoe) baseKey = 'Hoe';
          if (player.actionTool === ToolType.Axe) baseKey = 'Axe';
          if (player.actionTool === ToolType.Sickle) baseKey = 'Sickle';
          if (player.actionTool === ToolType.WateringCan) baseKey = 'Watering';
      }
      else if (player.state === PlayerState.Fishing && player.fishingState) {
          if (player.fishingState === FishingState.Cast) baseKey = 'Fishing_Cast';
          if (player.fishingState === FishingState.Idle) baseKey = 'Fishing_Idle';
          if (player.fishingState === FishingState.Hooked) baseKey = 'Fishing_Hooked';
          if (player.fishingState === FishingState.Reel) baseKey = 'Fishing_Reel';
          if (player.fishingState === FishingState.Catch) baseKey = 'Fishing_Catch';
          if (player.fishingState === FishingState.Fail) baseKey = 'Fishing_Fail';
      }

      // --- CARRYING LOGIC ---
      const heldItemId = player.carriedItem || (activeItem && (activeItem.id === 'crate' || activeItem.id === 'crate_full') ? activeItem.id : null);

      if (heldItemId) {
           const isRestrictedState = 
                player.state === PlayerState.Swim || 
                player.state === PlayerState.SwimIdle || 
                player.state === PlayerState.Climb || 
                player.state === PlayerState.Fishing ||
                player.state === PlayerState.Action; 

           if (!isRestrictedState) {
                const suffix = heldItemId === 'crate_full' ? '_Fish' : '';
                
                if (baseKey === 'Idle') baseKey = 'Carry_Idle';
                else if (baseKey === 'Walk') baseKey = 'Carry_Walk';
                else if (baseKey === 'Run') baseKey = 'Carry_Run';

                if (baseKey === 'Carry_Idle') overlayKey = `Idle_Box${suffix}`;
                else if (baseKey === 'Carry_Walk') overlayKey = `Walk_Box${suffix}`;
                else if (baseKey === 'Carry_Run') overlayKey = `Run_Box${suffix}`;
           }

           // Handle Pick Up Animation (Actually picking up)
           if (player.state === PlayerState.Action && !player.actionTool) {
               const suffix = heldItemId === 'crate_full' ? '_Fish' : '';
               baseKey = 'PickUp';
               overlayKey = `PickUp_Box${suffix}`;
           }
      } 
      // Handle Placing Down (Reverse Pick Up)
      else if (player.state === PlayerState.Action && !player.actionTool && player.actionMetadata) {
          // actionMetadata contains 'crate' or 'crate_full'
          const suffix = player.actionMetadata === 'crate_full' ? '_Fish' : '';
          baseKey = 'PickUp';
          overlayKey = `PickUp_Box${suffix}`;
          isReversed = true;
      }
      // Handle Picking Up (Generic - No item yet, fallback)
      else if (player.state === PlayerState.Action && !player.actionTool) {
          baseKey = 'PickUp';
          overlayKey = 'PickUp_Box';
      }

      this.drawLayer(baseKey, player, timestamp, frameOverride, isReversed);
      if (overlayKey) {
          this.drawLayer(overlayKey, player, timestamp, frameOverride, isReversed);
      }
  }

  private drawLayer(spriteKey: string, player: Player, timestamp: number, frameOverride: number | null, isReversed: boolean = false) {
      const config = (PLAYER_SPRITES as any)[spriteKey] || PLAYER_SPRITES['Idle'];
      const img = this.assetManager.getImage(`player_${spriteKey}`);

      if (!img) return;

      let frameIndex = 0;
      
      if (frameOverride !== null) {
          frameIndex = frameOverride;
      }
      else if (player.state === 'action' && player.actionStart) {
          const elapsed = timestamp - player.actionStart;
          const duration = player.actionDuration || 400;
          const progress = Math.min(1, elapsed / duration);
          frameIndex = Math.floor(progress * config.frames);
          if (frameIndex >= config.frames) frameIndex = config.frames - 1;
          
          // Reverse animation for placing
          if (isReversed) {
              frameIndex = (config.frames - 1) - frameIndex;
          }
      } 
      else if (player.state === PlayerState.Fishing) {
            const timer = player.fishingTimer || 0;
             // Fishing animation logic... (simplified for brevity, logic remains same)
             const speed = 150;
             frameIndex = Math.floor(timestamp / speed) % config.frames;
             if (player.fishingState === FishingState.Cast) frameIndex = Math.min(config.frames-1, Math.floor(timer/1500 * config.frames));
      }
      else if (player.state === PlayerState.Climb) {
          const speed = 80; 
          const rawIndex = Math.floor(player.animTime / speed) % config.frames;
          frameIndex = player.direction === Direction.Down ? (config.frames - 1) - rawIndex : rawIndex;
      } else {
          const speed = (player.state === 'run') ? 100 : 150;
          frameIndex = Math.floor(timestamp / speed) % config.frames;
      }

      let row = DIR_TO_ROW[player.direction as keyof typeof DIR_TO_ROW] || 0;
      if (player.state === PlayerState.Climb) row = 0;

      let srcX = frameIndex * config.width;
      let srcY = row * config.height;

      const flip = player.direction === Direction.Left;
      const scaleFactor = SCALED_TILE_SIZE / TILE_SIZE;

      const destW = config.width * scaleFactor;
      const destH = config.height * scaleFactor;
      
      // Pivot is center-bottom of the player's tile
      const pivotX = (player.x * SCALED_TILE_SIZE) + (SCALED_TILE_SIZE / 2);
      const pivotY = (player.y * SCALED_TILE_SIZE) + SCALED_TILE_SIZE;
      
      // --- VISUAL CORRECTION FOR 64x64 SPRITES ---
      // Standard 32x32 sprites draw at -Height.
      // 64x64 sprites (Pickup/Carry) need to be shifted down so their feet align with 32x32 feet.
      // The user calibrated this to be approx 16 source pixels.
      let offsetY = (config.offsetY || 0) * scaleFactor;
      
      if (config.width === 64) {
          // Hardcoded calibrated offset to fix teleportation
          // Shift down by 16 source pixels
          offsetY += (16 * scaleFactor); 
      }

      this.ctx.save();
      this.ctx.translate(pivotX, pivotY);

      if (flip && player.state !== PlayerState.Climb) {
          this.ctx.scale(-1, 1);
      }

      // Draw relative to pivot (horizontal center, vertical bottom + offset)
      this.ctx.drawImage(img, srcX, srcY, config.width, config.height, -destW / 2, -destH + offsetY, destW, destH);
      this.ctx.restore();
  }
}
