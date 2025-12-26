import { Chicken, ChickenState, Direction } from '../../types';

export class ChickenSystem {
  private chickens: Chicken[] = [];
  
  // Restricted Area
  private readonly BOUNDS = {
      minX: 64, maxX: 72,
      minY: 17, maxY: 25
  };

  private readonly MOVEMENT_SPEED = 0.02; // Slower than player

  constructor() {
    this.spawnChickens(5);
  }

  private spawnChickens(count: number) {
      for (let i = 0; i < count; i++) {
          this.chickens.push({
              id: `chicken-${i}`,
              x: this.BOUNDS.minX + Math.random() * (this.BOUNDS.maxX - this.BOUNDS.minX),
              y: this.BOUNDS.minY + Math.random() * (this.BOUNDS.maxY - this.BOUNDS.minY),
              state: ChickenState.Idle,
              direction: Math.random() > 0.5 ? Direction.Right : Direction.Left,
              stateTimer: Math.random() * 3000,
              animTime: Math.random() * 1000
          });
      }
  }

  public getChickens(): Chicken[] {
      return this.chickens;
  }

  public update(dt: number) {
      this.chickens.forEach(chicken => {
          chicken.stateTimer -= dt;
          chicken.animTime += dt;

          // State Machine Transition
          if (chicken.stateTimer <= 0) {
              this.pickNewState(chicken);
          }

          // Movement Logic
          if (chicken.state === ChickenState.Walk) {
              this.moveChicken(chicken, dt);
          }
      });
  }

  private pickNewState(chicken: Chicken) {
      const rand = Math.random();
      
      if (rand < 0.4) {
          chicken.state = ChickenState.Idle;
          chicken.stateTimer = 2000 + Math.random() * 3000;
      } else if (rand < 0.7) {
          chicken.state = ChickenState.Walk;
          chicken.stateTimer = 1000 + Math.random() * 3000;
          
          // Pick a random direction
          const dirRand = Math.random();
          if (dirRand < 0.25) chicken.direction = Direction.Up;
          else if (dirRand < 0.5) chicken.direction = Direction.Down;
          else if (dirRand < 0.75) chicken.direction = Direction.Left;
          else chicken.direction = Direction.Right;

      } else if (rand < 0.9) {
          chicken.state = ChickenState.Eat;
          chicken.stateTimer = 1000 + Math.random() * 2000;
      } else {
          chicken.state = ChickenState.Sleep;
          chicken.stateTimer = 4000 + Math.random() * 5000;
      }
  }

  private moveChicken(chicken: Chicken, dt: number) {
      let dx = 0;
      let dy = 0;

      switch(chicken.direction) {
          case Direction.Up: dy = -1; break;
          case Direction.Down: dy = 1; break;
          case Direction.Left: dx = -1; break;
          case Direction.Right: dx = 1; break;
      }

      const nextX = chicken.x + dx * this.MOVEMENT_SPEED * (dt / 16);
      const nextY = chicken.y + dy * this.MOVEMENT_SPEED * (dt / 16);

      // Boundary Check
      if (nextX >= this.BOUNDS.minX && nextX <= this.BOUNDS.maxX) {
          chicken.x = nextX;
      } else {
          // Turn around if hit wall
          chicken.direction = chicken.direction === Direction.Left ? Direction.Right : Direction.Left;
      }

      if (nextY >= this.BOUNDS.minY && nextY <= this.BOUNDS.maxY) {
          chicken.y = nextY;
      } else {
          // Turn around if hit wall
          chicken.direction = chicken.direction === Direction.Up ? Direction.Down : Direction.Up;
      }
  }
}
