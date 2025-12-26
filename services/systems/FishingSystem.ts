import { Player, PlayerState, FishingState, Direction, Rect } from '../../types';

export class FishingSystem {
  
  // Timings (ms)
  // Casting: 15 frames * 100ms = 1500ms
  private readonly CAST_DURATION = 1500; 
  
  // Increased wait time to ~10 seconds range
  private readonly MIN_WAIT = 8000;
  private readonly MAX_WAIT = 12000;
  private readonly BITE_WINDOW = 2000; // Gave a bit more time to react
  
  // Reeling: 4 frames * 150ms = 600ms
  private readonly REEL_DURATION = 600; 
  
  private readonly CATCH_ANIM_DURATION = 1000;
  private readonly FAIL_ANIM_DURATION = 800;

  constructor(private swimmableTiles: Rect[]) {}

  /**
   * Attempts to start fishing. Returns true if successful.
   */
  public startFishing(player: Player): { success: boolean, log: string } {
    // 1. Check if facing water
    if (!this.isFacingWater(player)) {
        return { success: false, log: 'Fishing: Must face water!' };
    }

    // 2. Set State
    player.state = PlayerState.Fishing;
    player.fishingState = FishingState.Cast;
    player.fishingTimer = 0;
    
    return { success: true, log: 'Fishing: Casting...' };
  }

  public update(player: Player, dt: number): { log?: string, particle?: any, drop?: any } {
    if (player.state !== PlayerState.Fishing || !player.fishingState) return {};
    
    player.fishingTimer = (player.fishingTimer || 0) + dt;
    const timer = player.fishingTimer;

    switch (player.fishingState) {
        case FishingState.Cast:
            if (timer >= this.CAST_DURATION) {
                player.fishingState = FishingState.Idle;
                player.fishingTimer = 0; // Reset for wait timer
                // Determine wait time now
                player.actionDuration = this.MIN_WAIT + Math.random() * (this.MAX_WAIT - this.MIN_WAIT);
                return { log: 'Fishing: Waiting...' };
            }
            break;

        case FishingState.Idle:
            // Waiting for a bite
            if (player.actionDuration && timer > player.actionDuration) {
                player.fishingState = FishingState.Hooked;
                player.fishingTimer = 0;
                // Visual Cue: Log only, App.tsx handles the Text Overlay. Particle removed.
                return { 
                    log: 'Fishing: BITE!'
                };
            }
            break;

        case FishingState.Hooked:
            // Player must press USE. If timer runs out, they fail.
            if (timer > this.BITE_WINDOW) {
                player.fishingState = FishingState.Fail;
                player.fishingTimer = 0;
                return { log: 'Fishing: Got away...' };
            }
            break;
            
        case FishingState.Reel:
            if (timer > this.REEL_DURATION) {
                player.fishingState = FishingState.Catch;
                player.fishingTimer = 0;
                
                // Randomly select one of the 8 fish (0 to 7)
                const fishId = Math.floor(Math.random() * 8);
                
                return { 
                    log: 'Fishing: Caught!',
                    drop: { itemId: `fish_${fishId}`, x: player.x, y: player.y }
                };
            }
            break;

        case FishingState.Catch:
            if (timer > this.CATCH_ANIM_DURATION) {
                this.stopFishing(player);
            }
            break;

        case FishingState.Fail:
            if (timer > this.FAIL_ANIM_DURATION) {
                this.stopFishing(player);
            }
            break;
    }

    return {};
  }

  /**
   * Handles user input (USE button) while fishing
   */
  public handleInput(player: Player): { log: string } {
      if (player.state !== PlayerState.Fishing) return { log: '' };

      switch (player.fishingState) {
          case FishingState.Cast:
              // Cannot interrupt cast
              return { log: 'Fishing: Casting...' };
          
          case FishingState.Idle:
              // Cancel fishing
              this.stopFishing(player);
              return { log: 'Fishing: Cancelled.' };

          case FishingState.Hooked:
              // Success! Hooked it.
              player.fishingState = FishingState.Reel;
              player.fishingTimer = 0;
              return { log: 'Fishing: Reeling!' };

          default:
              return { log: '' };
      }
  }

  private stopFishing(player: Player) {
      player.state = PlayerState.Idle;
      player.fishingState = undefined;
      player.fishingTimer = 0;
  }

  private isFacingWater(player: Player): boolean {
      let tx = Math.round(player.x);
      let ty = Math.round(player.y);

      switch(player.direction) {
          case Direction.Left: tx -= 1; break;
          case Direction.Right: tx += 1; break;
          case Direction.Up: ty -= 1; break;
          case Direction.Down: ty += 1; break;
      }

      // Check swimmable tiles
      // We check if the target tile (1x1) intersects with any swimmable rect
      const targetRect: Rect = { x: tx, y: ty, w: 1, h: 1 };
      return this.swimmableTiles.some(water => 
          targetRect.x < water.x + water.w &&
          targetRect.x + targetRect.w > water.x &&
          targetRect.y < water.y + water.h &&
          targetRect.y + targetRect.h > water.y
      );
  }
}