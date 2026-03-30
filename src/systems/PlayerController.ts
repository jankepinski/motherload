import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";
import { ChunkManager } from "./ChunkManager";
import { TileType } from "./WorldGenerator";
import {
  TILE_SIZE,
  WORLD_WIDTH_TILES,
  CHUNK_HEIGHT_TILES,
  GRAVITY,
  HORIZONTAL_SPEED,
  THRUST_ACCEL,
  MAX_RISE_SPEED,
  DRILL_BASE_TIME_MS,
  DRILL_DEPTH_SCALE,
  FUEL_DRAIN_PER_SEC,
  FALL_DAMAGE_PER_TILE,
  LAVA_DPS,
} from "../config";
import { UPGRADES } from "../data/upgrades";

const MAX_FALL_SPEED = TILE_SIZE * 12;
const WORLD_WIDTH_PX = WORLD_WIDTH_TILES * TILE_SIZE;
const HALF_TILE = TILE_SIZE / 2;
const PLAYER_HALF_W = 12;
const PLAYER_HALF_H = 13;

function colCenterX(col: number): number {
  return col * TILE_SIZE + HALF_TILE;
}

export class PlayerController {
  sprite: Phaser.GameObjects.Sprite;
  stats: PlayerStats;

  private scene: Phaser.Scene;
  private chunkManager: ChunkManager;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;

  private posX: number;
  private gridRow = -1;

  private velocityY = 0;
  private isGrounded = true;
  private fallDistance = 0;

  private isDrilling = false;
  private drillTarget: { col: number; row: number } | null = null;
  private drillStartX = 0;
  private drillStartRow = 0;
  private drillDuration = 0;
  private drillElapsed = 0;

  constructor(scene: Phaser.Scene, stats: PlayerStats, chunkManager: ChunkManager) {
    this.scene = scene;
    this.stats = stats;
    this.chunkManager = chunkManager;

    const startCol = Math.floor(WORLD_WIDTH_TILES / 2);
    this.posX = colCenterX(startCol);
    this.gridRow = -1;

    this.sprite = scene.add.sprite(this.posX, this.gridRow * TILE_SIZE + HALF_TILE, "player");
    this.sprite.setDepth(10);

    this.cursors = scene.input.keyboard!.createCursorKeys();
    this.wasd = {
      up: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  get currentDepth(): number {
    return Math.max(0, this.gridRow);
  }

  get chunkIndex(): number {
    return Math.max(0, Math.floor(this.gridRow / CHUNK_HEIGHT_TILES));
  }

  getGridCol(): number {
    return Math.floor(this.posX / TILE_SIZE);
  }

  getGridRow(): number {
    return this.gridRow;
  }

  getIsGrounded(): boolean {
    return this.isGrounded;
  }

  teleportToSurface(): void {
    this.gridRow = -1;
    this.posX = colCenterX(Math.floor(WORLD_WIDTH_TILES / 2));
    this.velocityY = 0;
    this.fallDistance = 0;
    this.isGrounded = true;
    this.isDrilling = false;
  }

  update(delta: number): void {
    this.drainFuel(delta);

    if (this.isDrilling) {
      this.updateDrilling(delta);
      this.updateSpritePosition();
      return;
    }

    this.handleMovement(delta);
    this.applyGravity(delta);
    this.checkLava(delta);
    this.updateSpritePosition();
    this.updateDepthRecord();
  }

  private drainFuel(delta: number): void {
    if (this.stats.fuel <= 0) return;
    this.stats.fuel = Math.max(0, this.stats.fuel - FUEL_DRAIN_PER_SEC * (delta / 1000));
  }

  private getOccupiedRows(): number[] {
    const centerY = this.gridRow * TILE_SIZE + HALF_TILE;
    const topRow = Math.floor((centerY - PLAYER_HALF_H) / TILE_SIZE);
    const bottomRow = Math.floor((centerY + PLAYER_HALF_H - 0.01) / TILE_SIZE);
    const rows: number[] = [topRow];
    if (bottomRow !== topRow) rows.push(bottomRow);
    return rows;
  }

  private handleMovement(delta: number): void {
    const dt = delta / 1000;
    const engineLevel = this.stats.upgradeLevels["engine"] ?? 0;
    const engineEffect = UPGRADES.find((u) => u.id === "engine")!.effectAtLevel(engineLevel);

    const leftPressed = this.cursors.left.isDown || this.wasd.left.isDown;
    const rightPressed = this.cursors.right.isDown || this.wasd.right.isDown;
    const upPressed = this.cursors.up.isDown || this.wasd.up.isDown;
    const downPressed = this.cursors.down.isDown || this.wasd.down.isDown;

    const speed = HORIZONTAL_SPEED * engineEffect;

    if (leftPressed) {
      this.posX -= speed * dt;
    } else if (rightPressed) {
      this.posX += speed * dt;
    }

    const blocked = this.resolveHorizontalCollision();

    if (blocked && this.isGrounded && this.gridRow >= 0 && this.stats.fuel > 0) {
      const col = Math.floor(this.posX / TILE_SIZE);
      const currentRow = Math.floor(this.gridRow);
      let drillCol = -1;

      if (leftPressed) drillCol = col - 1;
      else if (rightPressed) drillCol = col + 1;

      if (drillCol >= 0 && drillCol < WORLD_WIDTH_TILES) {
        const tile = this.chunkManager.getTileAt(drillCol, currentRow);
        if (tile !== null && tile !== TileType.Empty) {
          this.startDrilling(drillCol, currentRow);
          return;
        }
      }
    }

    if (upPressed && this.stats.fuel > 0) {
      this.velocityY -= THRUST_ACCEL * engineEffect * dt;
      this.velocityY = Math.max(this.velocityY, -MAX_RISE_SPEED * engineEffect);
      this.fallDistance = 0;
    }

    if (downPressed && this.isGrounded) {
      this.tryInitDrill(leftPressed, rightPressed);
    }
  }

  private resolveHorizontalCollision(): boolean {
    this.posX = Phaser.Math.Clamp(this.posX, PLAYER_HALF_W, WORLD_WIDTH_PX - PLAYER_HALF_W);

    if (this.gridRow < 0) return false;

    let wasBlocked = false;
    const rows = this.getOccupiedRows();

    const leftEdge = this.posX - PLAYER_HALF_W;
    const rightEdge = this.posX + PLAYER_HALF_W;
    const leftCol = Math.floor(leftEdge / TILE_SIZE);
    const rightCol = Math.floor((rightEdge - 0.01) / TILE_SIZE);
    const centerCol = Math.floor(this.posX / TILE_SIZE);

    if (leftCol < centerCol) {
      for (const r of rows) {
        const tile = this.chunkManager.getTileAt(leftCol, r);
        if (tile !== null && tile !== TileType.Empty) {
          this.posX = (leftCol + 1) * TILE_SIZE + PLAYER_HALF_W;
          wasBlocked = true;
          break;
        }
      }
    }

    if (rightCol > centerCol) {
      for (const r of rows) {
        const tile = this.chunkManager.getTileAt(rightCol, r);
        if (tile !== null && tile !== TileType.Empty) {
          this.posX = rightCol * TILE_SIZE - PLAYER_HALF_W;
          wasBlocked = true;
          break;
        }
      }
    }

    this.posX = Phaser.Math.Clamp(this.posX, PLAYER_HALF_W, WORLD_WIDTH_PX - PLAYER_HALF_W);
    return wasBlocked;
  }

  private tryInitDrill(leftHeld: boolean, rightHeld: boolean): void {
    if (this.stats.fuel <= 0) return;
    const col = Math.floor(this.posX / TILE_SIZE);
    const currentRow = Math.floor(this.gridRow);

    let targetCol: number;
    let targetRow: number;

    if (leftHeld) {
      targetCol = col - 1;
      targetRow = currentRow;
    } else if (rightHeld) {
      targetCol = col + 1;
      targetRow = currentRow;
    } else {
      targetCol = col;
      targetRow = currentRow + 1;
    }

    if (targetCol < 0 || targetCol >= WORLD_WIDTH_TILES) return;
    if (targetRow < 0) return;

    const tileType = this.chunkManager.getTileAt(targetCol, targetRow);
    if (tileType === null || tileType === TileType.Empty) return;

    this.startDrilling(targetCol, targetRow);
  }

  private applyGravity(delta: number): void {
    const dt = delta / 1000;
    const col = this.getGridCol();

    if (this.gridRow < -1) {
      this.velocityY += GRAVITY * dt;
      this.velocityY = Math.min(this.velocityY, MAX_FALL_SPEED);
      const proposedRow = this.gridRow + (this.velocityY * dt) / TILE_SIZE;

      if (proposedRow >= -1) {
        const tileBelow = this.chunkManager.getTileAt(col, 0);
        const groundBelow = tileBelow !== null && tileBelow !== TileType.Empty;
        if (groundBelow) {
          this.gridRow = -1;
          this.land();
        } else {
          this.gridRow = proposedRow;
        }
      } else {
        this.gridRow = proposedRow;
      }
      return;
    }

    const currentIntRow = Math.floor(this.gridRow);
    const tileBelow = this.chunkManager.getTileAt(col, currentIntRow + 1);
    const groundBelow = tileBelow !== null && tileBelow !== TileType.Empty;

    if (groundBelow && this.velocityY >= 0) {
      if (this.gridRow !== currentIntRow) {
        this.gridRow = currentIntRow;
      }
      if (this.velocityY > 0 || this.fallDistance > 0) {
        this.land();
      } else {
        this.isGrounded = true;
        this.velocityY = 0;
      }
      return;
    }

    if (!groundBelow || this.velocityY < 0) {
      this.velocityY += GRAVITY * dt;
      this.velocityY = Math.min(this.velocityY, MAX_FALL_SPEED);
      const rowDelta = (this.velocityY * dt) / TILE_SIZE;
      const proposedRow = this.gridRow + rowDelta;
      this.isGrounded = false;

      if (this.velocityY > 0) {
        const startRow = currentIntRow + 1;
        const endRow = Math.floor(proposedRow) + 1;
        for (let checkRow = startRow; checkRow <= endRow; checkRow++) {
          const tile = this.chunkManager.getTileAt(col, checkRow);
          if (tile !== null && tile !== TileType.Empty) {
            this.gridRow = checkRow - 1;
            this.land();
            return;
          }
        }
        this.fallDistance += Math.abs(rowDelta);
      }

      if (this.velocityY < 0) {
        const proposedCenterY = proposedRow * TILE_SIZE + HALF_TILE;
        const headRow = Math.floor((proposedCenterY - PLAYER_HALF_H) / TILE_SIZE);
        if (headRow >= 0) {
          const tile = this.chunkManager.getTileAt(col, headRow);
          if (tile !== null && tile !== TileType.Empty) {
            this.gridRow = headRow + 1;
            this.velocityY = 0;
            return;
          }
        }
      }

      this.gridRow = proposedRow;
    }
  }

  private land(): void {
    this.gridRow = Math.floor(this.gridRow);
    this.velocityY = 0;
    this.isGrounded = true;

    if (this.fallDistance > 2) {
      const damage = Math.floor((this.fallDistance - 2) * FALL_DAMAGE_PER_TILE);
      this.stats.hull -= damage;
    }
    this.fallDistance = 0;
  }

  private startDrilling(col: number, row: number): void {
    if (this.stats.fuel <= 0) return;
    this.isDrilling = true;
    this.drillTarget = { col, row };
    this.drillStartX = this.posX;
    this.drillStartRow = this.gridRow;
    this.drillElapsed = 0;

    const depth = Math.max(0, row);
    const drillLevel = this.stats.upgradeLevels["drill"] ?? 0;
    const drillEffect = UPGRADES.find((u) => u.id === "drill")!.effectAtLevel(drillLevel);

    this.drillDuration = (DRILL_BASE_TIME_MS * (1 + depth * DRILL_DEPTH_SCALE)) / drillEffect;

    const tileSprite = this.chunkManager.getTileSpriteAt(col, row);
    if (tileSprite) {
      tileSprite.setTint(0xffffff);
      this.scene.time.delayedCall(120, () => {
        tileSprite.clearTint();
      });
    }
  }

  private updateDrilling(delta: number): void {
    if (!this.drillTarget) return;
    this.drillElapsed += delta;
    const t = Math.min(1, this.drillElapsed / this.drillDuration);
    const targetX = colCenterX(this.drillTarget.col);
    this.posX = this.drillStartX + (targetX - this.drillStartX) * t;
    this.gridRow = this.drillStartRow + (this.drillTarget.row - this.drillStartRow) * t;
    if (t >= 1) {
      this.completeDrill();
    }
  }

  private completeDrill(): void {
    if (!this.drillTarget) return;

    const mineralId = this.chunkManager.digTile(this.drillTarget.col, this.drillTarget.row);

    if (mineralId && this.stats.cargo.length < this.stats.cargoCapacity) {
      this.stats.cargo.push(mineralId);
    }

    this.gridRow = this.drillTarget.row;
    this.posX = colCenterX(this.drillTarget.col);
    this.isDrilling = false;
    this.drillTarget = null;
    this.velocityY = 0;
    this.fallDistance = 0;
    this.isGrounded = true;
  }

  private checkLava(delta: number): void {
    if (this.gridRow < 0) return;
    const col = this.getGridCol();
    const tile = this.chunkManager.getTileAt(col, Math.floor(this.gridRow));
    if (tile === TileType.Lava) {
      const radiatorLevel = this.stats.upgradeLevels["radiator"] ?? 0;
      const radiatorEffect = UPGRADES.find((u) => u.id === "radiator")!.effectAtLevel(radiatorLevel);
      this.stats.hull -= LAVA_DPS * radiatorEffect * (delta / 1000);
    }
  }

  private updateSpritePosition(): void {
    this.sprite.x = this.posX;
    this.sprite.y = this.gridRow * TILE_SIZE + HALF_TILE;
  }

  private updateDepthRecord(): void {
    this.stats.depthMeters = Math.floor(this.currentDepth);
    if (this.currentDepth > this.stats.maxDepthReached) {
      this.stats.maxDepthReached = this.currentDepth;
    }
  }
}
