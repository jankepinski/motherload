import { SeededRandom } from "../utils/SeededRandom";
import { getMineralsAtDepth, MINERALS, MineralDef } from "../data/minerals";
import {
  WORLD_WIDTH_TILES,
  CHUNK_HEIGHT_TILES,
  WORLD_SEED,
  DEPTH_LAVA_START,
} from "../config";
import { clamp } from "../utils/math";

export enum TileType {
  Empty = 0,
  Dirt = 1,
  Rock = 2,
  Lava = 3,
  Mineral = 4,
}

export interface TileData {
  type: TileType;
  mineralId?: string;
  hardness: number;
}

export type ChunkData = TileData[][];

export class WorldGenerator {
  generate(chunkIndex: number): ChunkData {
    const rng = new SeededRandom(WORLD_SEED + chunkIndex * 7919);
    const depthStart = chunkIndex * CHUNK_HEIGHT_TILES;
    const chunk: ChunkData = [];

    for (let row = 0; row < CHUNK_HEIGHT_TILES; row++) {
      const tileRow: TileData[] = [];
      const depth = depthStart + row;

      for (let col = 0; col < WORLD_WIDTH_TILES; col++) {
        tileRow.push(this.generateTile(rng, depth));
      }
      chunk.push(tileRow);
    }

    this.clusterMinerals(chunk, rng);
    this.ensureTraversablePath(chunk, depthStart);
    return chunk;
  }

  private generateTile(rng: SeededRandom, depth: number): TileData {
    const roll = rng.next();

    const rockChance = clamp(0.1 + depth * 0.0002, 0.1, 0.35);
    const lavaChance =
      depth >= DEPTH_LAVA_START
        ? clamp((depth - DEPTH_LAVA_START) * 0.0001, 0, 0.08)
        : 0;
    const mineralChance = clamp(0.08 + depth * 0.00005, 0.08, 0.18);
    const emptyChance = 0.03;

    let cumulative = 0;
    cumulative += emptyChance;
    if (roll < cumulative) return { type: TileType.Empty, hardness: 0 };

    cumulative += lavaChance;
    if (roll < cumulative) return { type: TileType.Lava, hardness: 0 };

    cumulative += rockChance;
    if (roll < cumulative) return { type: TileType.Rock, hardness: 1 + depth * 0.01 };

    cumulative += mineralChance;
    if (roll < cumulative) {
      const mineral = this.pickMineral(rng, depth);
      return {
        type: TileType.Mineral,
        mineralId: mineral.id,
        hardness: 0.5 + depth * 0.005,
      };
    }

    return { type: TileType.Dirt, hardness: 0.3 + depth * 0.005 };
  }

  private pickMineral(rng: SeededRandom, depth: number): MineralDef {
    const available = getMineralsAtDepth(depth);
    if (available.length === 0) {
      return MINERALS[0];
    }
    const totalWeight = available.reduce((sum, m) => sum + m.rarityWeight, 0);
    if (totalWeight <= 0) {
      return available[0];
    }
    let roll = rng.next() * totalWeight;
    for (const m of available) {
      roll -= m.rarityWeight;
      if (roll <= 0) return m;
    }
    return available[available.length - 1];
  }

  private clusterMinerals(chunk: ChunkData, rng: SeededRandom): void {
    for (let row = 0; row < chunk.length; row++) {
      for (let col = 0; col < chunk[row].length; col++) {
        const tile = chunk[row][col];
        if (tile.type === TileType.Mineral && rng.next() < 0.4) {
          const directions = [
            [0, 1],
            [1, 0],
            [0, -1],
            [1, 1],
          ];
          for (const [dr, dc] of directions) {
            const nr = row + dr;
            const nc = col + dc;
            if (
              nr >= 0 &&
              nr < chunk.length &&
              nc >= 0 &&
              nc < chunk[0].length &&
              chunk[nr][nc].type === TileType.Dirt &&
              rng.next() < 0.5
            ) {
              chunk[nr][nc] = { ...tile };
            }
          }
        }
      }
    }
  }

  private ensureTraversablePath(chunk: ChunkData, depthStart: number): void {
    const rows = chunk.length;
    const cols = chunk[0].length;
    const isPassable = (t: TileType) =>
      t === TileType.Empty || t === TileType.Dirt || t === TileType.Mineral;

    const reachable = Array.from({ length: rows }, () => new Uint8Array(cols));

    for (let c = 0; c < cols; c++) {
      if (isPassable(chunk[0][c].type)) reachable[0][c] = 1;
    }

    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (isPassable(chunk[r][c].type) && reachable[r - 1][c]) {
          reachable[r][c] = 1;
        }
      }
      for (let c = 1; c < cols; c++) {
        if (isPassable(chunk[r][c].type) && reachable[r][c - 1]) reachable[r][c] = 1;
      }
      for (let c = cols - 2; c >= 0; c--) {
        if (isPassable(chunk[r][c].type) && reachable[r][c + 1]) reachable[r][c] = 1;
      }
    }

    const bottomReachable = reachable[rows - 1].some((v) => v === 1);
    if (!bottomReachable) {
      const col = Math.floor(cols / 2);
      for (let r = 0; r < rows; r++) {
        if (chunk[r][col].type === TileType.Rock || chunk[r][col].type === TileType.Lava) {
          const depth = depthStart + r;
          chunk[r][col] = { type: TileType.Dirt, hardness: 0.3 + depth * 0.005 };
        }
      }
    }
  }
}
