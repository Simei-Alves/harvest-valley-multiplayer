
import { FishCrate } from '../../types';

export class FishCrateSystem {
  // Store crates by "x,y" key for easy lookup
  private crates: Map<string, FishCrate> = new Map();
  private readonly MAX_CAPACITY = 3;

  constructor() {
      // Empty constructor, no map data needed now
  }

  public getCrates(): Map<string, FishCrate> {
      return this.crates;
  }

  public getCrateAt(x: number, y: number): FishCrate | undefined {
      // Round to ensure we hit integer grid coordinates
      const key = `${Math.round(x)},${Math.round(y)}`;
      return this.crates.get(key);
  }

  public placeCrate(x: number, y: number, initialFish: number = 0, isFull: boolean = false): boolean {
      const key = `${Math.round(x)},${Math.round(y)}`;
      if (this.crates.has(key)) return false; // Already occupied

      this.crates.set(key, {
          id: `crate-${Date.now()}`,
          x: Math.round(x),
          y: Math.round(y),
          fishCount: initialFish,
          isFull: isFull || initialFish >= this.MAX_CAPACITY
      });
      return true;
  }

  public removeCrate(x: number, y: number): FishCrate | undefined {
      const key = `${Math.round(x)},${Math.round(y)}`;
      const crate = this.crates.get(key);
      if (crate) {
          this.crates.delete(key);
      }
      return crate;
  }

  public addFish(crate: FishCrate, amount: number): boolean {
      if (crate.isFull) return false;

      crate.fishCount += amount;
      
      if (crate.fishCount >= this.MAX_CAPACITY) {
          crate.fishCount = this.MAX_CAPACITY;
          crate.isFull = true;
      }
      return true;
  }
}
