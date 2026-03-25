import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";
import { ChunkManager } from "./ChunkManager";
import { TileType } from "./WorldGenerator";
import {
  TILE_SIZE,
  WORLD_WIDTH_TILES,
  CHUNK_HEIGHT_TILES,
  GRAVITY,
  MOVE_SPEED,
  MOVE_COOLDOWN_MS,
  DRILL_BASE_TIME_MS,
  FUEL_DRAIN_PER_SEC,
  FUEL_THRUST_EXTRA_PER_SEC,
  FALL_DAMAGE_PER_TILE,
  LAVA_DPS,
} from "../config";
import { UPGRADES } from "../data/upgrades";

const MAX_FALL_SPEED = TILE_SIZE * 12;

export class PlayerController {
  sprite: Phaser.GameObjects.Sprite;
  stats: PlayerStats;

  private scene: Phaser.Scene;
  private chunkManager: ChunkManager;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;

  private gridCol = 0;
  private gridRow = -1;
  private isDrilling = false;
  private drillTimer = 0;
  private drillTarget: { col: number; row: number } | null = null;

  private velocityY = 0;
  private isGrounded = true;
  private fallDistance = 0;
  private moveCooldown = 0;

  constructor(scene: Phaser.Scene, stats: PlayerStats, chunkManager: ChunkManager) {
    this.scene = scene;
    this.stats = stats;
    this.chunkManager = chunkManager;

    this.gridCol = Math.floor(WORLD_WIDTH_TILES / 2);
    this.gridRow = -1;

    this.sprite = scene.add.sprite(
      this.gridCol * TILE_SIZE + TILE_SIZE / 2,
      this.gridRow * TILE_SIZE + TILE_SIZE / 2,
      "player"
    );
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
    return this.gridCol;
  }

  getGridRow(): number {
    return this.gridRow;
  }

  getIsGrounded(): boolean {
    return this.isGrounded;
  }

  teleportToSurface(): void {
    this.gridRow = -1;
    this.gridCol = Math.floor(WORLD_WIDTH_TILES / 2);
    this.velocityY = 0;
    this.fallDistance = 0;
    this.isGrounded = true;
  }

  update(delta: number): void {
    this.drainFuel(delta);

    if (this.isDrilling) {
      this.updateDrilling(delta);
      return;
    }

    if (this.moveCooldown > 0) {
      this.moveCooldown -= delta;
    }

    this.handleMovement(delta);
    this.applyGravity(delta);
    this.checkLava(delta);
    this.updateSpritePosition();
    this.updateDepthRecord();
  }

  private drainFuel(delta: number): void {
    if (this.stats.fuel <= 0) return;
    const dt = delta / 1000;
    const upPressed = this.cursors.up.isDown || this.wasd.up.isDown;
    let rate = FUEL_DRAIN_PER_SEC;
    if (upPressed) rate += FUEL_THRUST_EXTRA_PER_SEC;
    this.stats.fuel = Math.max(0, this.stats.fuel - rate * dt);
  }

  private handleMovement(delta: number): void {
    if (this.stats.fuel <= 0 && this.gridRow < 0) return;

    const engineLevel = this.stats.upgradeLevels["engine"] ?? 0;
    const engineEffect = UPGRADES.find((u) => u.id === "engine")!.effectAtLevel(engineLevel);

    const leftPressed = this.cursors.left.isDown || this.wasd.left.isDown;
    const rightPressed = this.cursors.right.isDown || this.wasd.right.isDown;
    const upPressed = this.cursors.up.isDown || this.wasd.up.isDown;
    const downPressed = this.cursors.down.isDown || this.wasd.down.isDown;

    if (this.moveCooldown <= 0 && this.stats.fuel > 0) {
      const cooldown = MOVE_COOLDOWN_MS / engineEffect;

      if (leftPressed) {
        const targetCol = this.gridCol - 1;
        if (targetCol >= 0 && this.canMoveTo(targetCol, this.gridRow)) {
          this.gridCol = targetCol;
          this.moveCooldown = cooldown;
        }
      } else if (rightPressed) {
        const targetCol = this.gridCol + 1;
        if (targetCol < WORLD_WIDTH_TILES && this.canMoveTo(targetCol, this.gridRow)) {
          this.gridCol = targetCol;
          this.moveCooldown = cooldown;
        }
      }
    }

    if (upPressed && this.stats.fuel > 0) {
      this.velocityY = -MOVE_SPEED * engineEffect;
      this.fallDistance = 0;
    }

    if (downPressed && this.isGrounded) {
      const targetRow = Math.floor(this.gridRow) + 1;
      if (targetRow >= 0) {
        const tileType = this.chunkManager.getTileAt(this.gridCol, targetRow);
        if (tileType !== null && tileType !== TileType.Empty) {
          this.startDrilling(this.gridCol, targetRow);
        }
      }
    }
  }

  private applyGravity(delta: number): void {
    const dt = delta / 1000;

    if (this.gridRow < -1) {
      this.velocityY += GRAVITY * dt;
      this.velocityY = Math.min(this.velocityY, MAX_FALL_SPEED);
      const proposedRow = this.gridRow + (this.velocityY * dt) / TILE_SIZE;

      if (proposedRow >= -1) {
        const tileBelow = this.chunkManager.getTileAt(this.gridCol, 0);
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
    const tileBelow = this.chunkManager.getTileAt(this.gridCol, currentIntRow + 1);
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
          const tile = this.chunkManager.getTileAt(this.gridCol, checkRow);
          if (tile !== null && tile !== TileType.Empty) {
            this.gridRow = checkRow - 1;
            this.land();
            return;
          }
        }
        this.fallDistance += Math.abs(rowDelta);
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

    const tileData = this.chunkManager.getTileDataAt(col, row);
    const drillLevel = this.stats.upgradeLevels["drill"] ?? 0;
    const drillEffect = UPGRADES.find((u) => u.id === "drill")!.effectAtLevel(drillLevel);
    const hardness = tileData?.hardness ?? 1;

    this.drillTimer = (DRILL_BASE_TIME_MS * hardness) / drillEffect;

    const tileSprite = this.chunkManager.getTileSpriteAt(col, row);
    if (tileSprite) {
      tileSprite.setTint(0xffffff);
      this.scene.time.delayedCall(120, () => {
        tileSprite.clearTint();
      });
    }
  }

  private updateDrilling(delta: number): void {
    this.drillTimer -= delta;
    if (this.drillTimer <= 0) {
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
    this.gridCol = this.drillTarget.col;
    this.isDrilling = false;
    this.drillTarget = null;
    this.velocityY = 0;
    this.fallDistance = 0;
    this.isGrounded = true;
  }

  private canMoveTo(col: number, row: number): boolean {
    if (row < 0) return true;
    const floorRow = Math.floor(row);
    const tile = this.chunkManager.getTileAt(col, floorRow);
    if (tile !== TileType.Empty && tile !== null) return false;

    const ceilRow = Math.ceil(row);
    if (ceilRow !== floorRow) {
      const tile2 = this.chunkManager.getTileAt(col, ceilRow);
      if (tile2 !== TileType.Empty && tile2 !== null) return false;
    }
    return true;
  }

  private checkLava(delta: number): void {
    if (this.gridRow < 0) return;
    const tile = this.chunkManager.getTileAt(this.gridCol, Math.floor(this.gridRow));
    if (tile === TileType.Lava) {
      const radiatorLevel = this.stats.upgradeLevels["radiator"] ?? 0;
      const radiatorEffect = UPGRADES.find((u) => u.id === "radiator")!.effectAtLevel(radiatorLevel);
      this.stats.hull -= LAVA_DPS * radiatorEffect * (delta / 1000);
    }
  }

  private updateSpritePosition(): void {
    this.sprite.x = this.gridCol * TILE_SIZE + TILE_SIZE / 2;
    this.sprite.y = this.gridRow * TILE_SIZE + TILE_SIZE / 2;
  }

  private updateDepthRecord(): void {
    this.stats.depthMeters = Math.floor(this.currentDepth);
    if (this.currentDepth > this.stats.maxDepthReached) {
      this.stats.maxDepthReached = this.currentDepth;
    }
  }
}
