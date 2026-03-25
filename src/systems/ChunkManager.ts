import Phaser from "phaser";
import { WorldGenerator, ChunkData, TileData, TileType } from "./WorldGenerator";
import {
  TILE_SIZE,
  WORLD_WIDTH_TILES,
  CHUNK_HEIGHT_TILES,
  ACTIVE_CHUNKS_ABOVE,
  ACTIVE_CHUNKS_BELOW,
} from "../config";

interface ChunkEntry {
  index: number;
  data: ChunkData;
  sprites: Phaser.GameObjects.Sprite[][];
}

export class ChunkManager {
  private scene: Phaser.Scene;
  private generator: WorldGenerator;
  private loadedChunks: Map<number, ChunkEntry> = new Map();
  private modifications: Map<number, Map<string, TileType>> = new Map();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.generator = new WorldGenerator();
  }

  update(playerChunkIndex: number): void {
    const minChunk = Math.max(0, playerChunkIndex - ACTIVE_CHUNKS_ABOVE);
    const maxChunk = playerChunkIndex + ACTIVE_CHUNKS_BELOW;

    for (let i = minChunk; i <= maxChunk; i++) {
      if (!this.loadedChunks.has(i)) {
        this.loadChunk(i);
      }
    }

    const toUnload: number[] = [];
    for (const index of this.loadedChunks.keys()) {
      if (index < minChunk || index > maxChunk) {
        toUnload.push(index);
      }
    }
    for (const index of toUnload) {
      const entry = this.loadedChunks.get(index);
      if (entry) this.unloadChunk(index, entry);
    }
  }

  getTileAt(worldCol: number, worldRow: number): TileType | null {
    if (worldRow < 0 || worldCol < 0 || worldCol >= WORLD_WIDTH_TILES) return null;
    const rowIndex = Math.floor(worldRow);
    const chunkIndex = Math.floor(rowIndex / CHUNK_HEIGHT_TILES);
    const localRow = rowIndex - chunkIndex * CHUNK_HEIGHT_TILES;
    const entry = this.loadedChunks.get(chunkIndex);
    if (!entry) return null;
    return entry.data[localRow]?.[worldCol]?.type ?? null;
  }

  getTileDataAt(worldCol: number, worldRow: number): TileData | null {
    if (worldRow < 0 || worldCol < 0 || worldCol >= WORLD_WIDTH_TILES) return null;
    const rowIndex = Math.floor(worldRow);
    const chunkIndex = Math.floor(rowIndex / CHUNK_HEIGHT_TILES);
    const localRow = rowIndex - chunkIndex * CHUNK_HEIGHT_TILES;
    const entry = this.loadedChunks.get(chunkIndex);
    if (!entry) return null;
    return entry.data[localRow]?.[worldCol] ?? null;
  }

  getTileSpriteAt(worldCol: number, worldRow: number): Phaser.GameObjects.Sprite | null {
    if (worldRow < 0 || worldCol < 0 || worldCol >= WORLD_WIDTH_TILES) return null;
    const rowIndex = Math.floor(worldRow);
    const chunkIndex = Math.floor(rowIndex / CHUNK_HEIGHT_TILES);
    const localRow = rowIndex - chunkIndex * CHUNK_HEIGHT_TILES;
    const entry = this.loadedChunks.get(chunkIndex);
    if (!entry) return null;
    return entry.sprites[localRow]?.[worldCol] ?? null;
  }

  digTile(worldCol: number, worldRow: number): string | null {
    if (worldRow < 0 || worldCol < 0 || worldCol >= WORLD_WIDTH_TILES) return null;
    const rowIndex = Math.floor(worldRow);
    const chunkIndex = Math.floor(rowIndex / CHUNK_HEIGHT_TILES);
    const localRow = rowIndex - chunkIndex * CHUNK_HEIGHT_TILES;
    const entry = this.loadedChunks.get(chunkIndex);
    if (!entry) return null;

    const tile = entry.data[localRow][worldCol];
    const mineralId = tile.mineralId ?? null;

    tile.type = TileType.Empty;
    tile.mineralId = undefined;
    tile.hardness = 0;

    this.saveMod(chunkIndex, worldCol, localRow);

    const sprite = entry.sprites[localRow]?.[worldCol];
    if (sprite) {
      sprite.setTexture("empty");
    }

    return mineralId;
  }

  destroyTilesInRadius(centerCol: number, centerRow: number, radius: number): string[] {
    const minerals: string[] = [];
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const col = centerCol + dc;
        const row = centerRow + dr;
        const tileData = this.getTileDataAt(col, row);
        if (tileData && tileData.type !== TileType.Empty) {
          const mineralId = this.digTile(col, row);
          if (mineralId) minerals.push(mineralId);
        }
      }
    }
    return minerals;
  }

  private loadChunk(index: number): void {
    const data = this.generator.generate(index);
    this.applyMods(index, data);

    const sprites: Phaser.GameObjects.Sprite[][] = [];
    const yOffset = index * CHUNK_HEIGHT_TILES * TILE_SIZE;

    for (let row = 0; row < CHUNK_HEIGHT_TILES; row++) {
      const spriteRow: Phaser.GameObjects.Sprite[] = [];
      for (let col = 0; col < WORLD_WIDTH_TILES; col++) {
        const tile = data[row][col];
        const textureKey = this.getTextureKey(tile);
        const sprite = this.scene.add.sprite(
          col * TILE_SIZE + TILE_SIZE / 2,
          yOffset + row * TILE_SIZE + TILE_SIZE / 2,
          textureKey
        );
        spriteRow.push(sprite);
      }
      sprites.push(spriteRow);
    }

    this.loadedChunks.set(index, { index, data, sprites });
  }

  private unloadChunk(index: number, entry: ChunkEntry): void {
    for (const row of entry.sprites) {
      for (const sprite of row) {
        sprite.destroy();
      }
    }
    this.loadedChunks.delete(index);
  }

  private getTextureKey(tile: { type: TileType; mineralId?: string }): string {
    switch (tile.type) {
      case TileType.Dirt:
        return "dirt";
      case TileType.Rock:
        return "rock";
      case TileType.Lava:
        return "lava";
      case TileType.Mineral:
        return `mineral_${tile.mineralId}`;
      case TileType.Empty:
      default:
        return "empty";
    }
  }

  private saveMod(chunkIndex: number, col: number, localRow: number): void {
    if (!this.modifications.has(chunkIndex)) {
      this.modifications.set(chunkIndex, new Map());
    }
    this.modifications.get(chunkIndex)!.set(`${col},${localRow}`, TileType.Empty);
  }

  private applyMods(chunkIndex: number, data: ChunkData): void {
    const mods = this.modifications.get(chunkIndex);
    if (!mods) return;
    for (const [key, type] of mods) {
      const [col, row] = key.split(",").map(Number);
      data[row][col] = { type, hardness: 0 };
    }
  }
}
