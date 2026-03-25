# Motherload Remake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fullscreen, infinite-depth, browser-based Motherload remake with Phaser 3, TypeScript, and Vite.

**Architecture:** Monolithic single GameScene with a parallel UIScene overlay. Chunk-based streaming terrain with seeded procedural generation. Plain data store for player state (upgrades, money, fuel, inventory). All game systems (chunk management, player control, economy, consumables) are standalone classes instantiated by GameScene.

**Tech Stack:** Phaser 3, TypeScript, Vite, npm

**Spec:** `docs/superpowers/specs/2026-03-25-motherload-remake-design.md`

---

## File Structure

```
motherload/
├── index.html                    -- minimal HTML shell, mounts Phaser canvas
├── package.json                  -- dependencies: phaser, vite, typescript
├── tsconfig.json                 -- strict TS config
├── vite.config.ts                -- Vite config with Phaser-compatible settings
├── src/
│   ├── main.ts                   -- Phaser.Game instantiation, scale config (RESIZE)
│   ├── config.ts                 -- all tunable constants in one place
│   ├── scenes/
│   │   ├── BootScene.ts          -- generates placeholder assets (colored rectangles)
│   │   ├── TitleScene.ts         -- "Press any key" title screen
│   │   ├── GameScene.ts          -- main gameplay: creates systems, runs update loop
│   │   ├── UIScene.ts            -- HUD overlay: fuel, hull, depth, money, cargo, consumables
│   │   └── GameOverScene.ts      -- final stats, restart button
│   ├── systems/
│   │   ├── ChunkManager.ts       -- loads/unloads chunks, persists dug state
│   │   ├── WorldGenerator.ts     -- seeded PRNG, per-chunk tile generation, vein clustering
│   │   ├── PlayerController.ts   -- input, grid movement, drilling, gravity, fuel/hull drain
│   │   ├── EconomyManager.ts     -- money, sell minerals, buy upgrades/consumables
│   │   └── ConsumableManager.ts  -- dynamite/C4/teleporter/nanobots activation
│   ├── entities/
│   │   ├── Player.ts             -- player sprite, stats object, inventory array
│   │   └── Explosion.ts          -- blast radius tile destruction + visual effect
│   ├── ui/
│   │   ├── HUD.ts                -- draws fuel/hull bars, depth counter, money, cargo
│   │   ├── ShopOverlay.ts        -- upgrade shop modal (pause game, click to buy)
│   │   └── ConsumableBar.ts      -- hotbar icons with quantity badges
│   ├── data/
│   │   ├── minerals.ts           -- mineral name, value, color, minDepth, rarity weight
│   │   ├── upgrades.ts           -- upgrade id, levels[], cost per level, effect per level
│   │   └── consumables.ts        -- consumable id, price, effect description
│   └── utils/
│       ├── SeededRandom.ts       -- mulberry32 PRNG with seed
│       └── math.ts               -- clamp, lerp, depthScale helpers
└── public/
    └── (empty — all assets generated in BootScene for now)
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/main.ts`
- Create: `src/config.ts`

- [ ] **Step 1: Initialize npm and install dependencies**

```bash
npm init -y
npm install phaser
npm install -D vite typescript
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "sourceMap": true,
    "lib": ["ES2020", "DOM"]
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create vite.config.ts**

```typescript
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    target: "ES2020",
  },
});
```

- [ ] **Step 4: Create index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Motherload</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #000; }
  </style>
</head>
<body>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

- [ ] **Step 5: Create src/config.ts with all game constants**

```typescript
export const TILE_SIZE = 32;
export const WORLD_WIDTH_TILES = 60;
export const CHUNK_HEIGHT_TILES = 16;
export const ACTIVE_CHUNKS_ABOVE = 2;
export const ACTIVE_CHUNKS_BELOW = 2;
export const WORLD_SEED = 42;

export const GRAVITY = 400;
export const THRUST_FORCE = -500;
export const MOVE_SPEED = 200;
export const DRILL_BASE_TIME_MS = 400;

export const FUEL_MAX_BASE = 100;
export const FUEL_COST_MOVE = 0.1;
export const FUEL_COST_DRILL = 0.3;
export const FUEL_COST_THRUST = 0.5;
export const FUEL_PRICE_PER_UNIT = 1;

export const HULL_MAX_BASE = 100;
export const HULL_REPAIR_PRICE_PER_UNIT = 2;
export const FALL_DAMAGE_PER_TILE = 5;
export const LAVA_DAMAGE_PER_TICK = 10;

export const CARGO_BASE_CAPACITY = 6;

export const STARTING_MONEY = 50;

export const DEPTH_LAVA_START = 500;

export const UPGRADE_COST_BASE = 100;
export const UPGRADE_COST_EXPONENT = 1.8;
export const UPGRADE_MAX_LEVEL = 10;
```

- [ ] **Step 6: Create src/main.ts — Phaser game entry point**

```typescript
import Phaser from "phaser";
import { BootScene } from "./scenes/BootScene";
import { TitleScene } from "./scenes/TitleScene";
import { GameScene } from "./scenes/GameScene";
import { UIScene } from "./scenes/UIScene";
import { GameOverScene } from "./scenes/GameOverScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.WEBGL,
  scale: {
    mode: Phaser.Scale.RESIZE,
    parent: document.body,
    width: "100%",
    height: "100%",
  },
  backgroundColor: "#1a1a2e",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, TitleScene, GameScene, UIScene, GameOverScene],
};

new Phaser.Game(config);
```

- [ ] **Step 7: Add dev script to package.json**

Add to `package.json` scripts:
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build"
  }
}
```

- [ ] **Step 8: Verify dev server starts**

```bash
npm run dev
```

Expected: Vite dev server starts, browser shows black screen (no scenes implemented yet). No compile errors.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold project with Phaser 3, TypeScript, Vite"
```

---

## Task 2: Utility Modules

**Files:**
- Create: `src/utils/SeededRandom.ts`
- Create: `src/utils/math.ts`

- [ ] **Step 1: Create SeededRandom — mulberry32 PRNG**

```typescript
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed;
  }

  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  nextFloat(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }
}
```

- [ ] **Step 2: Create math.ts helpers**

```typescript
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function depthScale(depth: number, base: number, rate: number): number {
  return base + depth * rate;
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add SeededRandom PRNG and math utilities"
```

---

## Task 3: Data Definitions

**Files:**
- Create: `src/data/minerals.ts`
- Create: `src/data/upgrades.ts`
- Create: `src/data/consumables.ts`

- [ ] **Step 1: Create minerals.ts**

```typescript
export interface MineralDef {
  id: string;
  name: string;
  value: number;
  minDepth: number;
  color: number;
  rarityWeight: number;
}

export const MINERALS: MineralDef[] = [
  { id: "ironium",      name: "Ironium",      value: 30,    minDepth: 0,    color: 0x8b4513, rarityWeight: 30 },
  { id: "bronzium",     name: "Bronzium",     value: 60,    minDepth: 50,   color: 0xcd7f32, rarityWeight: 25 },
  { id: "silverium",    name: "Silverium",    value: 100,   minDepth: 100,  color: 0xc0c0c0, rarityWeight: 20 },
  { id: "goldium",      name: "Goldium",      value: 250,   minDepth: 200,  color: 0xffd700, rarityWeight: 15 },
  { id: "platinium",    name: "Platinium",    value: 500,   minDepth: 350,  color: 0xe5e4e2, rarityWeight: 12 },
  { id: "einsteinium",  name: "Einsteinium",  value: 800,   minDepth: 500,  color: 0x7df9ff, rarityWeight: 10 },
  { id: "emerald",      name: "Emerald",      value: 1500,  minDepth: 700,  color: 0x50c878, rarityWeight: 8 },
  { id: "ruby",         name: "Ruby",         value: 3000,  minDepth: 1000, color: 0xe0115f, rarityWeight: 5 },
  { id: "diamond",      name: "Diamond",      value: 5000,  minDepth: 1500, color: 0xb9f2ff, rarityWeight: 3 },
  { id: "amazonite",    name: "Amazonite",    value: 10000, minDepth: 2000, color: 0x00c4b0, rarityWeight: 2 },
];

const PROCEDURAL_NAMES = [
  "Obsidianite", "Nebuline", "Cosmium", "Voidstone", "Quasarium",
  "Starflux", "Darkmatter", "Celestium", "Infinitium", "Eternium",
];
const PROCEDURAL_COLORS = [
  0x4b0082, 0x9400d3, 0xff1493, 0x00ff7f, 0xffa500,
  0x1e90ff, 0xdc143c, 0x7cfc00, 0xf0e68c, 0xe6e6fa,
];

export function getMineralsAtDepth(depth: number): MineralDef[] {
  const base = MINERALS.filter((m) => depth >= m.minDepth);
  if (depth >= 2500) {
    const tier = Math.floor((depth - 2500) / 500);
    for (let i = 0; i <= tier && i < PROCEDURAL_NAMES.length; i++) {
      const id = `proc_${i}`;
      if (!base.find((m) => m.id === id)) {
        base.push({
          id,
          name: PROCEDURAL_NAMES[i],
          value: 15000 * Math.pow(2, i),
          minDepth: 2500 + i * 500,
          color: PROCEDURAL_COLORS[i],
          rarityWeight: Math.max(1, 3 - i * 0.2),
        });
      }
    }
  }
  return base;
}
```

- [ ] **Step 2: Create upgrades.ts**

```typescript
import { UPGRADE_COST_BASE, UPGRADE_COST_EXPONENT, UPGRADE_MAX_LEVEL } from "../config";

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  maxLevel: number;
  costAtLevel: (level: number) => number;
  effectAtLevel: (level: number) => number;
}

function standardCost(level: number): number {
  return Math.floor(UPGRADE_COST_BASE * Math.pow(level + 1, UPGRADE_COST_EXPONENT));
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: "drill",
    name: "Drill",
    description: "Faster digging, breaks harder rock",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.3,
  },
  {
    id: "engine",
    name: "Engine",
    description: "Faster movement and thrust",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.2,
  },
  {
    id: "hull",
    name: "Hull",
    description: "More hit points",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.4,
  },
  {
    id: "fuelTank",
    name: "Fuel Tank",
    description: "Larger fuel capacity",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.3,
  },
  {
    id: "cargoBay",
    name: "Cargo Bay",
    description: "More mineral slots",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => Math.floor(6 + level * 2),
  },
  {
    id: "radiator",
    name: "Radiator",
    description: "Reduces lava damage",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 - level * 0.08,
  },
];
```

- [ ] **Step 3: Create consumables.ts**

```typescript
export interface ConsumableDef {
  id: string;
  name: string;
  description: string;
  price: number;
  hotkey: string;
  maxCarry: number;
}

export const CONSUMABLES: ConsumableDef[] = [
  { id: "dynamite",   name: "Dynamite",            description: "Blasts 3x3 area",          price: 100,  hotkey: "1", maxCarry: 10 },
  { id: "c4",         name: "C4",                  description: "Blasts 5x5 area",          price: 300,  hotkey: "2", maxCarry: 5 },
  { id: "teleporter", name: "Quantum Teleporter",  description: "Instant return to surface", price: 500,  hotkey: "3", maxCarry: 3 },
  { id: "nanobots",   name: "Repair Nanobots",     description: "Restores 50% hull",         price: 250,  hotkey: "4", maxCarry: 5 },
];
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add mineral, upgrade, and consumable data definitions"
```

---

## Task 4: BootScene — Placeholder Asset Generation

**Files:**
- Create: `src/scenes/BootScene.ts`

- [ ] **Step 1: Create BootScene that generates colored rectangle textures**

Generate textures programmatically using Phaser's `Graphics` object — no external files needed. One texture per tile type (dirt, rock, lava, empty, each mineral), plus player, sky, and building textures.

```typescript
import Phaser from "phaser";
import { TILE_SIZE } from "../config";
import { MINERALS } from "../data/minerals";

const PROCEDURAL_COLORS = [
  0x4b0082, 0x9400d3, 0xff1493, 0x00ff7f, 0xffa500,
  0x1e90ff, 0xdc143c, 0x7cfc00, 0xf0e68c, 0xe6e6fa,
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  create(): void {
    const g = this.add.graphics();

    this.generateTileTexture(g, "dirt", 0x8b6914);
    this.generateTileTexture(g, "rock", 0x555555);
    this.generateTileTexture(g, "lava", 0xff4500);
    this.generateTileTexture(g, "empty", 0x1a1a2e);
    this.generateTileTexture(g, "sky", 0x87ceeb);
    this.generateTileTexture(g, "surface", 0x4a7c59);
    this.generateTileTexture(g, "building_fuel", 0x3366cc);
    this.generateTileTexture(g, "building_shop", 0xcc9933);
    this.generateTileTexture(g, "building_mineral", 0x33cc66);

    for (const mineral of MINERALS) {
      this.generateTileTexture(g, `mineral_${mineral.id}`, mineral.color);
    }

    for (let i = 0; i < PROCEDURAL_COLORS.length; i++) {
      this.generateTileTexture(g, `mineral_proc_${i}`, PROCEDURAL_COLORS[i]);
    }

    this.generateTileTexture(g, "player", 0xff6600, 24, 28);

    g.destroy();

    this.scene.start("TitleScene");
  }

  private generateTileTexture(
    g: Phaser.GameObjects.Graphics,
    key: string,
    color: number,
    w: number = TILE_SIZE,
    h: number = TILE_SIZE,
  ): void {
    g.clear();
    g.fillStyle(color);
    g.fillRect(0, 0, w, h);
    g.lineStyle(1, 0x000000, 0.3);
    g.strokeRect(0, 0, w, h);
    g.generateTexture(key, w, h);
  }
}
```

- [ ] **Step 2: Verify — run dev server, confirm BootScene loads without errors in console**

```bash
npm run dev
```

Expected: No errors in browser console. Scene transitions to TitleScene (which doesn't exist yet — Phaser will warn but not crash).

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add BootScene with placeholder texture generation"
```

---

## Task 5: TitleScene & GameOverScene

**Files:**
- Create: `src/scenes/TitleScene.ts`
- Create: `src/scenes/GameOverScene.ts`

- [ ] **Step 1: Create TitleScene**

```typescript
import Phaser from "phaser";

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: "TitleScene" });
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height / 3, "MOTHERLOAD", {
        fontSize: "64px",
        color: "#ff6600",
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2, "Press any key to start", {
        fontSize: "24px",
        color: "#ffffff",
        fontFamily: "monospace",
      })
      .setOrigin(0.5);

    this.input.keyboard!.once("keydown", () => {
      this.scene.start("GameScene");
    });
  }
}
```

- [ ] **Step 2: Create GameOverScene**

```typescript
import Phaser from "phaser";

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: "GameOverScene" });
  }

  create(data: { depth: number; money: number }): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height / 4, "GAME OVER", {
        fontSize: "64px",
        color: "#ff0000",
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 - 30, `Depth reached: ${data.depth ?? 0}m`, {
        fontSize: "28px",
        color: "#ffffff",
        fontFamily: "monospace",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 + 20, `Total money earned: $${data.money ?? 0}`, {
        fontSize: "28px",
        color: "#ffd700",
        fontFamily: "monospace",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.7, "Press any key to restart", {
        fontSize: "24px",
        color: "#aaaaaa",
        fontFamily: "monospace",
      })
      .setOrigin(0.5);

    this.input.keyboard!.once("keydown", () => {
      this.scene.start("GameScene");
    });
  }
}
```

- [ ] **Step 3: Verify — run dev server, title screen shows, press key transitions (GameScene will be empty)**

```bash
npm run dev
```

Expected: Title screen renders centered text. Pressing a key starts GameScene (blank for now).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add TitleScene and GameOverScene"
```

---

## Task 6: World Generator

**Files:**
- Create: `src/systems/WorldGenerator.ts`

- [ ] **Step 1: Define TileType enum and Chunk interface**

```typescript
import { SeededRandom } from "../utils/SeededRandom";
import { getMineralsAtDepth, MineralDef } from "../data/minerals";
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
```

- [ ] **Step 2: Implement WorldGenerator.generateChunk**

The method takes a chunk index (0 = first underground chunk, surface is special-cased elsewhere), returns a 2D array of TileData.

```typescript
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
    this.ensureTraversablePath(chunk);
    return chunk;
  }

  private generateTile(rng: SeededRandom, depth: number): TileData {
    const roll = rng.next();

    const rockChance = clamp(0.1 + depth * 0.0002, 0.1, 0.35);
    const lavaChance = depth >= DEPTH_LAVA_START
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
      return { type: TileType.Mineral, mineralId: mineral.id, hardness: 0.5 + depth * 0.005 };
    }

    return { type: TileType.Dirt, hardness: 0.3 + depth * 0.005 };
  }

  private pickMineral(rng: SeededRandom, depth: number): MineralDef {
    const available = getMineralsAtDepth(depth);
    const totalWeight = available.reduce((sum, m) => sum + m.rarityWeight, 0);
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
            [0, 1], [1, 0], [0, -1], [1, 1],
          ];
          for (const [dr, dc] of directions) {
            const nr = row + dr;
            const nc = col + dc;
            if (
              nr >= 0 && nr < chunk.length &&
              nc >= 0 && nc < chunk[0].length &&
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

  private ensureTraversablePath(chunk: ChunkData): void {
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
          chunk[r][col] = { type: TileType.Dirt, hardness: 0.3 + r * 0.005 };
        }
      }
    }
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add WorldGenerator with depth-scaled procedural generation"
```

---

## Task 7: Chunk Manager

**Files:**
- Create: `src/systems/ChunkManager.ts`

- [ ] **Step 1: Implement ChunkManager**

Manages loading/unloading chunks, applies player modifications, renders tile sprites onto the scene.

```typescript
import Phaser from "phaser";
import { WorldGenerator, ChunkData, TileType } from "./WorldGenerator";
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

    for (const [index, entry] of this.loadedChunks) {
      if (index < minChunk || index > maxChunk) {
        this.unloadChunk(index, entry);
      }
    }
  }

  getTileAt(worldCol: number, worldRow: number): TileType | null {
    if (worldRow < 0 || worldCol < 0 || worldCol >= WORLD_WIDTH_TILES) return null;
    const chunkIndex = Math.floor(worldRow / CHUNK_HEIGHT_TILES);
    const localRow = worldRow - chunkIndex * CHUNK_HEIGHT_TILES;
    const entry = this.loadedChunks.get(chunkIndex);
    if (!entry) return null;
    return entry.data[localRow]?.[worldCol]?.type ?? null;
  }

  getTileDataAt(worldCol: number, worldRow: number) {
    if (worldRow < 0 || worldCol < 0 || worldCol >= WORLD_WIDTH_TILES) return null;
    const chunkIndex = Math.floor(worldRow / CHUNK_HEIGHT_TILES);
    const localRow = worldRow - chunkIndex * CHUNK_HEIGHT_TILES;
    const entry = this.loadedChunks.get(chunkIndex);
    if (!entry) return null;
    return entry.data[localRow]?.[worldCol] ?? null;
  }

  digTile(worldCol: number, worldRow: number): string | null {
    const chunkIndex = Math.floor(worldRow / CHUNK_HEIGHT_TILES);
    const localRow = worldRow - chunkIndex * CHUNK_HEIGHT_TILES;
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
          textureKey,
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
      case TileType.Dirt: return "dirt";
      case TileType.Rock: return "rock";
      case TileType.Lava: return "lava";
      case TileType.Mineral: return `mineral_${tile.mineralId}`;
      case TileType.Empty:
      default: return "empty";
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
```

- [ ] **Step 2: Commit**

```bash
git add -A
git commit -m "feat: add ChunkManager with load/unload/dig/blast support"
```

---

## Task 8: Player Entity & Controller

**Files:**
- Create: `src/entities/Player.ts`
- Create: `src/systems/PlayerController.ts`

- [ ] **Step 1: Create Player entity — stats, inventory, position**

```typescript
import {
  FUEL_MAX_BASE,
  HULL_MAX_BASE,
  CARGO_BASE_CAPACITY,
  STARTING_MONEY,
  UPGRADE_MAX_LEVEL,
} from "../config";

export interface PlayerStats {
  money: number;
  fuel: number;
  fuelMax: number;
  hull: number;
  hullMax: number;
  cargoCapacity: number;
  cargo: string[];
  totalMoneyEarned: number;
  maxDepthReached: number;

  upgradeLevels: Record<string, number>;

  consumables: Record<string, number>;
}

export function createInitialStats(): PlayerStats {
  return {
    money: STARTING_MONEY,
    fuel: FUEL_MAX_BASE,
    fuelMax: FUEL_MAX_BASE,
    hull: HULL_MAX_BASE,
    hullMax: HULL_MAX_BASE,
    cargoCapacity: CARGO_BASE_CAPACITY,
    cargo: [],
    totalMoneyEarned: 0,
    maxDepthReached: 0,
    upgradeLevels: {
      drill: 0,
      engine: 0,
      hull: 0,
      fuelTank: 0,
      cargoBay: 0,
      radiator: 0,
    },
    consumables: {
      dynamite: 0,
      c4: 0,
      teleporter: 0,
      nanobots: 0,
    },
  };
}
```

- [ ] **Step 2: Create PlayerController — input, grid movement, drilling, gravity**

```typescript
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
  DRILL_BASE_TIME_MS,
  FUEL_COST_MOVE,
  FUEL_COST_DRILL,
  FUEL_COST_THRUST,
  FALL_DAMAGE_PER_TILE,
  LAVA_DAMAGE_PER_TICK,
} from "../config";
import { UPGRADES } from "../data/upgrades";

export class PlayerController {
  sprite: Phaser.GameObjects.Sprite;
  stats: PlayerStats;

  private scene: Phaser.Scene;
  private chunkManager: ChunkManager;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;

  private gridCol: number = 0;
  private gridRow: number = -1;
  private isDrilling: boolean = false;
  private drillTimer: number = 0;
  private drillTarget: { col: number; row: number } | null = null;

  private velocityY: number = 0;
  private isGrounded: boolean = false;
  private isBelowSurface: boolean = false;
  private fallDistance: number = 0;

  constructor(
    scene: Phaser.Scene,
    stats: PlayerStats,
    chunkManager: ChunkManager,
  ) {
    this.scene = scene;
    this.stats = stats;
    this.chunkManager = chunkManager;

    this.gridCol = Math.floor(WORLD_WIDTH_TILES / 2);
    this.gridRow = -1;

    this.sprite = scene.add.sprite(
      this.gridCol * TILE_SIZE + TILE_SIZE / 2,
      this.gridRow * TILE_SIZE + TILE_SIZE / 2,
      "player",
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

  getGridCol(): number { return this.gridCol; }
  getGridRow(): number { return this.gridRow; }

  teleportToSurface(): void {
    this.gridRow = -1;
    this.gridCol = Math.floor(WORLD_WIDTH_TILES / 2);
    this.velocityY = 0;
    this.fallDistance = 0;
  }

  update(delta: number): void {
    if (this.isDrilling) {
      this.updateDrilling(delta);
      return;
    }

    this.handleMovement(delta);
    this.applyGravity(delta);
    this.checkLava();
    this.updateSpritePosition();
    this.updateDepthRecord();
  }

  private handleMovement(delta: number): void {
    if (this.stats.fuel <= 0 && this.gridRow < 0) return;

    const engineLevel = this.stats.upgradeLevels["engine"] ?? 0;
    const engineEffect = UPGRADES.find((u) => u.id === "engine")!.effectAtLevel(engineLevel);

    const leftPressed = this.cursors.left.isDown || this.wasd.left.isDown;
    const rightPressed = this.cursors.right.isDown || this.wasd.right.isDown;
    const upPressed = this.cursors.up.isDown || this.wasd.up.isDown;
    const downPressed = this.cursors.down.isDown || this.wasd.down.isDown;

    if (leftPressed && this.stats.fuel > 0) {
      const targetCol = this.gridCol - 1;
      if (targetCol >= 0 && this.canMoveTo(targetCol, this.gridRow)) {
        this.gridCol = targetCol;
        this.stats.fuel -= FUEL_COST_MOVE;
      }
    } else if (rightPressed && this.stats.fuel > 0) {
      const targetCol = this.gridCol + 1;
      if (targetCol < WORLD_WIDTH_TILES && this.canMoveTo(targetCol, this.gridRow)) {
        this.gridCol = targetCol;
        this.stats.fuel -= FUEL_COST_MOVE;
      }
    }

    if (upPressed && this.stats.fuel > 0) {
      this.velocityY = -MOVE_SPEED * engineEffect;
      this.stats.fuel -= FUEL_COST_THRUST;
      this.fallDistance = 0;
    }

    if (downPressed) {
      const targetRow = this.gridRow + 1;
      if (targetRow >= 0) {
        const tileType = this.chunkManager.getTileAt(this.gridCol, targetRow);
        if (tileType !== null && tileType !== TileType.Empty) {
          this.startDrilling(this.gridCol, targetRow);
        }
      }
    }
  }

  private applyGravity(delta: number): void {
    const tileBelow = this.chunkManager.getTileAt(this.gridCol, this.gridRow + 1);
    const groundBelow = tileBelow !== null && tileBelow !== TileType.Empty;

    if (this.gridRow < -1) {
      this.velocityY += GRAVITY * (delta / 1000);
      this.gridRow += this.velocityY * (delta / 1000) / TILE_SIZE;

      if (this.gridRow >= -1 && groundBelow) {
        this.gridRow = -1;
        this.land();
      }
    } else if (!groundBelow) {
      this.velocityY += GRAVITY * (delta / 1000);
      const rowDelta = this.velocityY * (delta / 1000) / TILE_SIZE;
      this.gridRow += rowDelta;
      this.fallDistance += Math.abs(rowDelta);
      this.isGrounded = false;
    } else if (this.velocityY > 0) {
      this.land();
    } else {
      this.isGrounded = true;
      this.velocityY = 0;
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
    this.stats.fuel -= FUEL_COST_DRILL;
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
  }

  private canMoveTo(col: number, row: number): boolean {
    if (row < 0) return true;
    const tile = this.chunkManager.getTileAt(col, row);
    return tile === TileType.Empty || tile === null;
  }

  private checkLava(): void {
    if (this.gridRow < 0) return;
    const tile = this.chunkManager.getTileAt(this.gridCol, Math.floor(this.gridRow));
    if (tile === TileType.Lava) {
      const radiatorLevel = this.stats.upgradeLevels["radiator"] ?? 0;
      const radiatorEffect = UPGRADES.find((u) => u.id === "radiator")!.effectAtLevel(radiatorLevel);
      this.stats.hull -= LAVA_DAMAGE_PER_TICK * radiatorEffect;
    }
  }

  private updateSpritePosition(): void {
    this.sprite.x = this.gridCol * TILE_SIZE + TILE_SIZE / 2;
    this.sprite.y = this.gridRow * TILE_SIZE + TILE_SIZE / 2;
  }

  private updateDepthRecord(): void {
    if (this.currentDepth > this.stats.maxDepthReached) {
      this.stats.maxDepthReached = this.currentDepth;
    }
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add Player entity and PlayerController with movement, drilling, gravity"
```

---

## Task 9: Economy & Consumable Managers

**Files:**
- Create: `src/systems/EconomyManager.ts`
- Create: `src/systems/ConsumableManager.ts`
- Create: `src/entities/Explosion.ts`

- [ ] **Step 1: Create EconomyManager**

```typescript
import { PlayerStats } from "../entities/Player";
import { MINERALS, getMineralsAtDepth } from "../data/minerals";
import { UPGRADES } from "../data/upgrades";
import { CONSUMABLES } from "../data/consumables";
import { FUEL_PRICE_PER_UNIT, HULL_REPAIR_PRICE_PER_UNIT } from "../config";

export class EconomyManager {
  private stats: PlayerStats;
  private mineralValueCache: Map<string, number> = new Map();

  constructor(stats: PlayerStats) {
    this.stats = stats;
    for (const m of MINERALS) {
      this.mineralValueCache.set(m.id, m.value);
    }
  }

  updateMineralPrices(depth: number): void {
    for (const m of getMineralsAtDepth(depth)) {
      if (!this.mineralValueCache.has(m.id)) {
        this.mineralValueCache.set(m.id, m.value);
      }
    }
  }

  sellAllMinerals(): number {
    let total = 0;
    for (const mineralId of this.stats.cargo) {
      const value = this.mineralValueCache.get(mineralId) ?? 0;
      total += value;
    }
    this.stats.money += total;
    this.stats.totalMoneyEarned += total;
    this.stats.cargo = [];
    return total;
  }

  refuel(): number {
    const missing = this.stats.fuelMax - this.stats.fuel;
    const cost = Math.ceil(missing * FUEL_PRICE_PER_UNIT);
    if (cost <= 0) return 0;
    const affordable = Math.min(cost, this.stats.money);
    const fuelGained = affordable / FUEL_PRICE_PER_UNIT;
    this.stats.fuel += fuelGained;
    this.stats.money -= affordable;
    return affordable;
  }

  repairHull(): number {
    const missing = this.stats.hullMax - this.stats.hull;
    const cost = Math.ceil(missing * HULL_REPAIR_PRICE_PER_UNIT);
    if (cost <= 0) return 0;
    const affordable = Math.min(cost, this.stats.money);
    const hullGained = affordable / HULL_REPAIR_PRICE_PER_UNIT;
    this.stats.hull += hullGained;
    this.stats.money -= affordable;
    return affordable;
  }

  canBuyUpgrade(upgradeId: string): boolean {
    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return false;
    const currentLevel = this.stats.upgradeLevels[upgradeId] ?? 0;
    if (currentLevel >= def.maxLevel) return false;
    return this.stats.money >= def.costAtLevel(currentLevel);
  }

  buyUpgrade(upgradeId: string): boolean {
    if (!this.canBuyUpgrade(upgradeId)) return false;
    const def = UPGRADES.find((u) => u.id === upgradeId)!;
    const currentLevel = this.stats.upgradeLevels[upgradeId];
    const cost = def.costAtLevel(currentLevel);

    this.stats.money -= cost;
    this.stats.upgradeLevels[upgradeId] = currentLevel + 1;

    this.recalculateDerivedStats();
    return true;
  }

  canBuyConsumable(consumableId: string): boolean {
    const def = CONSUMABLES.find((c) => c.id === consumableId);
    if (!def) return false;
    const current = this.stats.consumables[consumableId] ?? 0;
    if (current >= def.maxCarry) return false;
    return this.stats.money >= def.price;
  }

  buyConsumable(consumableId: string): boolean {
    if (!this.canBuyConsumable(consumableId)) return false;
    const def = CONSUMABLES.find((c) => c.id === consumableId)!;
    this.stats.money -= def.price;
    this.stats.consumables[consumableId] = (this.stats.consumables[consumableId] ?? 0) + 1;
    return true;
  }

  private recalculateDerivedStats(): void {
    const fuelTankDef = UPGRADES.find((u) => u.id === "fuelTank")!;
    const hullDef = UPGRADES.find((u) => u.id === "hull")!;
    const cargoDef = UPGRADES.find((u) => u.id === "cargoBay")!;

    const fuelEffect = fuelTankDef.effectAtLevel(this.stats.upgradeLevels["fuelTank"]);
    const hullEffect = hullDef.effectAtLevel(this.stats.upgradeLevels["hull"]);

    this.stats.fuelMax = Math.floor(100 * fuelEffect);
    this.stats.hullMax = Math.floor(100 * hullEffect);
    this.stats.cargoCapacity = cargoDef.effectAtLevel(this.stats.upgradeLevels["cargoBay"]);
  }
}
```

- [ ] **Step 2: Create ConsumableManager**

```typescript
import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";
import { PlayerController } from "./PlayerController";
import { ChunkManager } from "./ChunkManager";
import { Explosion } from "../entities/Explosion";

export class ConsumableManager {
  private scene: Phaser.Scene;
  private stats: PlayerStats;
  private playerController: PlayerController;
  private chunkManager: ChunkManager;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;

  constructor(
    scene: Phaser.Scene,
    stats: PlayerStats,
    playerController: PlayerController,
    chunkManager: ChunkManager,
  ) {
    this.scene = scene;
    this.stats = stats;
    this.playerController = playerController;
    this.chunkManager = chunkManager;

    this.keys = {
      "1": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
      "2": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
      "3": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
      "4": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
    };
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys["1"])) this.useDynamite();
    if (Phaser.Input.Keyboard.JustDown(this.keys["2"])) this.useC4();
    if (Phaser.Input.Keyboard.JustDown(this.keys["3"])) this.useTeleporter();
    if (Phaser.Input.Keyboard.JustDown(this.keys["4"])) this.useNanobots();
  }

  private useDynamite(): void {
    if ((this.stats.consumables["dynamite"] ?? 0) <= 0) return;
    this.stats.consumables["dynamite"]--;
    const col = this.playerController.getGridCol();
    const row = Math.floor(this.playerController.getGridRow());
    const minerals = this.chunkManager.destroyTilesInRadius(col, row, 1);
    this.collectMinerals(minerals);
    Explosion.create(this.scene, col, row, 1);
  }

  private useC4(): void {
    if ((this.stats.consumables["c4"] ?? 0) <= 0) return;
    this.stats.consumables["c4"]--;
    const col = this.playerController.getGridCol();
    const row = Math.floor(this.playerController.getGridRow());
    const minerals = this.chunkManager.destroyTilesInRadius(col, row, 2);
    this.collectMinerals(minerals);
    Explosion.create(this.scene, col, row, 2);
  }

  private useTeleporter(): void {
    if ((this.stats.consumables["teleporter"] ?? 0) <= 0) return;
    this.stats.consumables["teleporter"]--;
    this.playerController.teleportToSurface();
  }

  private useNanobots(): void {
    if ((this.stats.consumables["nanobots"] ?? 0) <= 0) return;
    this.stats.consumables["nanobots"]--;
    this.stats.hull = Math.min(this.stats.hullMax, this.stats.hull + this.stats.hullMax * 0.5);
  }

  private collectMinerals(minerals: string[]): void {
    for (const id of minerals) {
      if (this.stats.cargo.length < this.stats.cargoCapacity) {
        this.stats.cargo.push(id);
      }
    }
  }
}
```

- [ ] **Step 3: Create Explosion entity (simple visual effect)**

```typescript
import Phaser from "phaser";
import { TILE_SIZE } from "../config";

export class Explosion {
  static create(scene: Phaser.Scene, col: number, row: number, radius: number): void {
    const x = col * TILE_SIZE + TILE_SIZE / 2;
    const y = row * TILE_SIZE + TILE_SIZE / 2;
    const size = (radius * 2 + 1) * TILE_SIZE;

    const circle = scene.add.circle(x, y, size / 2, 0xff8800, 0.8);
    circle.setDepth(20);

    scene.tweens.add({
      targets: circle,
      alpha: 0,
      scaleX: 1.3,
      scaleY: 1.3,
      duration: 400,
      ease: "Power2",
      onComplete: () => circle.destroy(),
    });
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add EconomyManager, ConsumableManager, and Explosion effect"
```

---

## Task 10: GameScene — Wire Everything Together

**Files:**
- Create: `src/scenes/GameScene.ts`

- [ ] **Step 1: Create GameScene — instantiate systems, surface rendering, update loop**

```typescript
import Phaser from "phaser";
import { ChunkManager } from "../systems/ChunkManager";
import { PlayerController } from "../systems/PlayerController";
import { EconomyManager } from "../systems/EconomyManager";
import { ConsumableManager } from "../systems/ConsumableManager";
import { createInitialStats, PlayerStats } from "../entities/Player";
import { TILE_SIZE, WORLD_WIDTH_TILES, CHUNK_HEIGHT_TILES } from "../config";

export class GameScene extends Phaser.Scene {
  private chunkManager!: ChunkManager;
  private playerController!: PlayerController;
  private economyManager!: EconomyManager;
  private consumableManager!: ConsumableManager;
  private stats!: PlayerStats;
  private isPaused: boolean = false;

  private fuelStation!: Phaser.GameObjects.Sprite;
  private mineralShop!: Phaser.GameObjects.Sprite;
  private upgradeShop!: Phaser.GameObjects.Sprite;

  constructor() {
    super({ key: "GameScene" });
  }

  create(): void {
    this.stats = createInitialStats();

    this.createSurface();

    this.chunkManager = new ChunkManager(this);
    this.playerController = new PlayerController(this, this.stats, this.chunkManager);
    this.economyManager = new EconomyManager(this.stats);
    this.consumableManager = new ConsumableManager(
      this, this.stats, this.playerController, this.chunkManager,
    );

    this.cameras.main.startFollow(this.playerController.sprite, true, 0.1, 0.1);

    this.chunkManager.update(0);

    this.scene.launch("UIScene", {
      stats: this.stats,
      economyManager: this.economyManager,
    });

    const uiScene = this.scene.get("UIScene");
    uiScene.events.on("request-resume", () => {
      this.isPaused = false;
      this.scene.resume();
      uiScene.events.emit("hide-pause");
    });

    this.input.keyboard!.on("keydown-ESC", () => {
      const shopVisible = (uiScene as any).shopOverlay?.getIsVisible?.();
      if (shopVisible) {
        uiScene.events.emit("hide-shop");
        this.scene.resume();
        this.nearShopLastFrame = false;
        return;
      }

      this.isPaused = !this.isPaused;
      if (this.isPaused) {
        this.scene.pause();
        uiScene.events.emit("show-pause");
      } else {
        this.scene.resume();
        uiScene.events.emit("hide-pause");
      }
    });
  }

  update(_time: number, delta: number): void {
    this.playerController.update(delta);
    this.chunkManager.update(this.playerController.chunkIndex);
    this.consumableManager.update();
    this.economyManager.updateMineralPrices(this.playerController.currentDepth);

    this.checkBuildingInteraction();
    this.checkGameOver();
  }

  getStats(): PlayerStats {
    return this.stats;
  }

  getEconomyManager(): EconomyManager {
    return this.economyManager;
  }

  private createSurface(): void {
    const surfaceY = -TILE_SIZE;

    for (let col = 0; col < WORLD_WIDTH_TILES; col++) {
      this.add.sprite(
        col * TILE_SIZE + TILE_SIZE / 2,
        surfaceY + TILE_SIZE / 2,
        "surface",
      );
    }

    for (let col = 0; col < WORLD_WIDTH_TILES; col++) {
      for (let skyRow = 1; skyRow <= 10; skyRow++) {
        this.add.sprite(
          col * TILE_SIZE + TILE_SIZE / 2,
          surfaceY - skyRow * TILE_SIZE + TILE_SIZE / 2,
          "sky",
        );
      }
    }

    const buildingY = surfaceY - TILE_SIZE;

    this.fuelStation = this.add.sprite(
      5 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_fuel",
    );
    this.mineralShop = this.add.sprite(
      15 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_mineral",
    );
    this.upgradeShop = this.add.sprite(
      25 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_shop",
    );
  }

  private nearShopLastFrame: boolean = false;

  private checkBuildingInteraction(): void {
    const px = this.playerController.sprite.x;
    const py = this.playerController.sprite.y;
    const interactDist = TILE_SIZE * 1.5;

    if (Phaser.Math.Distance.Between(px, py, this.fuelStation.x, this.fuelStation.y) < interactDist) {
      this.economyManager.refuel();
      this.economyManager.repairHull();
    }

    if (Phaser.Math.Distance.Between(px, py, this.mineralShop.x, this.mineralShop.y) < interactDist) {
      this.economyManager.sellAllMinerals();
    }

    const nearShop = Phaser.Math.Distance.Between(
      px, py, this.upgradeShop.x, this.upgradeShop.y,
    ) < interactDist;
    if (nearShop && !this.nearShopLastFrame) {
      this.scene.get("UIScene").events.emit("show-shop");
      this.scene.pause();
    } else if (!nearShop && this.nearShopLastFrame) {
      this.scene.get("UIScene").events.emit("hide-shop");
      this.scene.resume();
    }
    this.nearShopLastFrame = nearShop;
  }

  private checkGameOver(): void {
    const dead = this.stats.hull <= 0;
    const stranded =
      this.stats.fuel <= 0 &&
      this.playerController.getGridRow() >= 0 &&
      (this.stats.consumables["teleporter"] ?? 0) <= 0;

    if (dead || stranded) {
      this.scene.stop("UIScene");
      this.scene.start("GameOverScene", {
        depth: this.stats.maxDepthReached,
        money: this.stats.totalMoneyEarned,
      });
    }
  }
}
```

- [ ] **Step 2: Verify — run dev server, start game, player visible, can dig**

```bash
npm run dev
```

Expected: Title screen → press key → game starts. Player sprite visible at surface. Arrow keys move. Down drills into dirt. Chunks load as player descends. Camera follows.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add GameScene wiring all systems together"
```

---

## Task 11: UIScene — HUD Overlay

**Files:**
- Create: `src/scenes/UIScene.ts`
- Create: `src/ui/HUD.ts`
- Create: `src/ui/ConsumableBar.ts`

- [ ] **Step 1: Create HUD class — draws fuel, hull, depth, money, cargo**

```typescript
import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";

export class HUD {
  private scene: Phaser.Scene;
  private stats: PlayerStats;

  private depthText!: Phaser.GameObjects.Text;
  private moneyText!: Phaser.GameObjects.Text;
  private fuelBar!: Phaser.GameObjects.Graphics;
  private hullBar!: Phaser.GameObjects.Graphics;
  private cargoText!: Phaser.GameObjects.Text;
  private warningText!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, stats: PlayerStats) {
    this.scene = scene;
    this.stats = stats;

    const textStyle = { fontSize: "18px", color: "#ffffff", fontFamily: "monospace" };

    this.depthText = scene.add.text(16, 16, "", textStyle);
    this.moneyText = scene.add.text(0, 16, "", { ...textStyle, color: "#ffd700" });
    this.fuelBar = scene.add.graphics();
    this.hullBar = scene.add.graphics();
    this.cargoText = scene.add.text(16, 0, "", textStyle);
    this.warningText = scene.add.text(0, 0, "", {
      fontSize: "28px",
      color: "#ff0000",
      fontFamily: "monospace",
      fontStyle: "bold",
    }).setOrigin(0.5);
  }

  update(): void {
    const { width, height } = this.scene.scale;

    this.depthText.setText(`Depth: ${this.stats.maxDepthReached}m`);
    this.moneyText.setText(`$${this.stats.money}`);
    this.moneyText.setPosition(width - this.moneyText.width - 16, 16);

    this.drawBar(this.fuelBar, 16, 60, 20, 150, this.stats.fuel / this.stats.fuelMax, 0x3388ff);
    this.drawBar(this.hullBar, 44, 60, 20, 150, this.stats.hull / this.stats.hullMax, 0xff3333);

    this.cargoText.setText(`Cargo: ${this.stats.cargo.length}/${this.stats.cargoCapacity}`);
    this.cargoText.setPosition(16, height - 40);

    let warning = "";
    if (this.stats.fuel < this.stats.fuelMax * 0.15) warning = "LOW FUEL!";
    if (this.stats.hull < this.stats.hullMax * 0.2) warning = "HULL CRITICAL!";
    this.warningText.setText(warning);
    this.warningText.setPosition(width / 2, height - 80);
    this.warningText.setAlpha(warning ? 0.8 + Math.sin(Date.now() / 200) * 0.2 : 0);
  }

  private drawBar(
    g: Phaser.GameObjects.Graphics,
    x: number, y: number, w: number, h: number,
    pct: number, color: number,
  ): void {
    g.clear();
    g.fillStyle(0x333333);
    g.fillRect(x, y, w, h);
    g.fillStyle(color);
    g.fillRect(x, y + h * (1 - pct), w, h * pct);
    g.lineStyle(1, 0xffffff, 0.5);
    g.strokeRect(x, y, w, h);
  }
}
```

- [ ] **Step 2: Create ConsumableBar**

```typescript
import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";
import { CONSUMABLES } from "../data/consumables";

export class ConsumableBar {
  private scene: Phaser.Scene;
  private stats: PlayerStats;
  private texts: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene, stats: PlayerStats) {
    this.scene = scene;
    this.stats = stats;

    for (let i = 0; i < CONSUMABLES.length; i++) {
      const text = scene.add.text(0, 0, "", {
        fontSize: "14px",
        color: "#ffffff",
        fontFamily: "monospace",
        backgroundColor: "#333333",
        padding: { x: 6, y: 4 },
      });
      this.texts.push(text);
    }
  }

  update(): void {
    const { width, height } = this.scene.scale;
    const startX = width - 16;
    const y = height - 40;

    for (let i = CONSUMABLES.length - 1; i >= 0; i--) {
      const c = CONSUMABLES[i];
      const qty = this.stats.consumables[c.id] ?? 0;
      const text = this.texts[i];
      text.setText(`[${c.hotkey}] ${c.name.substring(0, 3)}: ${qty}`);
      text.setPosition(startX - text.width - (CONSUMABLES.length - 1 - i) * 120, y);
    }
  }
}
```

- [ ] **Step 3: Create UIScene**

```typescript
import Phaser from "phaser";
import { HUD } from "../ui/HUD";
import { ConsumableBar } from "../ui/ConsumableBar";
import { ShopOverlay } from "../ui/ShopOverlay";
import { PlayerStats } from "../entities/Player";
import { EconomyManager } from "../systems/EconomyManager";

export class UIScene extends Phaser.Scene {
  private hud!: HUD;
  private consumableBar!: ConsumableBar;
  private shopOverlay!: ShopOverlay;
  private pauseContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: "UIScene" });
  }

  create(data: { stats: PlayerStats; economyManager: EconomyManager }): void {
    this.hud = new HUD(this, data.stats);
    this.consumableBar = new ConsumableBar(this, data.stats);
    this.shopOverlay = new ShopOverlay(this, data.stats, data.economyManager);

    const { width, height } = this.scale;
    this.pauseContainer = this.add.container(0, 0);
    this.pauseContainer.setDepth(200);
    this.pauseContainer.setVisible(false);

    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6);
    this.pauseContainer.add(bg);

    const title = this.add.text(width / 2, height / 3, "PAUSED", {
      fontSize: "48px", color: "#ffffff", fontFamily: "monospace", fontStyle: "bold",
    }).setOrigin(0.5);
    this.pauseContainer.add(title);

    const resumeBtn = this.add.text(width / 2, height / 2, "Resume (ESC)", {
      fontSize: "24px", color: "#ffffff", fontFamily: "monospace",
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    resumeBtn.on("pointerdown", () => this.events.emit("request-resume"));
    this.pauseContainer.add(resumeBtn);

    const restartBtn = this.add.text(width / 2, height / 2 + 50, "Restart", {
      fontSize: "24px", color: "#ffaa00", fontFamily: "monospace",
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    restartBtn.on("pointerdown", () => {
      this.scene.stop("UIScene");
      this.scene.get("GameScene").scene.restart();
    });
    this.pauseContainer.add(restartBtn);

    const quitBtn = this.add.text(width / 2, height / 2 + 100, "Quit to Title", {
      fontSize: "24px", color: "#ff4444", fontFamily: "monospace",
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    quitBtn.on("pointerdown", () => {
      this.scene.stop("UIScene");
      this.scene.get("GameScene").scene.start("TitleScene");
    });
    this.pauseContainer.add(quitBtn);

    this.events.on("show-pause", () => this.pauseContainer.setVisible(true));
    this.events.on("hide-pause", () => this.pauseContainer.setVisible(false));
    this.events.on("show-shop", () => {
      this.shopOverlay.show();
    });
    this.events.on("hide-shop", () => {
      this.shopOverlay.hide();
    });
  }

  update(): void {
    this.hud.update();
    this.consumableBar.update();
  }
}
```

- [ ] **Step 4: Verify — run dev server, HUD elements visible, fuel/hull bars drain, depth updates**

```bash
npm run dev
```

Expected: HUD visible on screen. Fuel bar decreases as player moves. Depth counter increases. Money shown in top-right. Cargo count updates when minerals collected.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add UIScene with HUD, fuel/hull bars, and consumable hotbar"
```

---

## Task 12: Shop Overlay

**Files:**
- Create: `src/ui/ShopOverlay.ts`
- Modify: `src/scenes/GameScene.ts` — open shop on building interaction
- Modify: `src/scenes/UIScene.ts` — render shop overlay

- [ ] **Step 1: Create ShopOverlay**

```typescript
import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";
import { EconomyManager } from "../systems/EconomyManager";
import { UPGRADES } from "../data/upgrades";
import { CONSUMABLES } from "../data/consumables";

export class ShopOverlay {
  private scene: Phaser.Scene;
  private stats: PlayerStats;
  private economy: EconomyManager;
  private container: Phaser.GameObjects.Container;
  private isVisible: boolean = false;

  constructor(scene: Phaser.Scene, stats: PlayerStats, economy: EconomyManager) {
    this.scene = scene;
    this.stats = stats;
    this.economy = economy;
    this.container = scene.add.container(0, 0);
    this.container.setVisible(false);
    this.container.setDepth(100);
  }

  show(): void {
    if (this.isVisible) return;
    this.isVisible = true;
    this.rebuild();
    this.container.setVisible(true);
  }

  hide(): void {
    this.isVisible = false;
    this.container.setVisible(false);
    this.container.removeAll(true);
  }

  getIsVisible(): boolean {
    return this.isVisible;
  }

  private rebuild(): void {
    this.container.removeAll(true);
    const { width, height } = this.scene.scale;

    const bg = this.scene.add.rectangle(width / 2, height / 2, width * 0.7, height * 0.8, 0x000000, 0.85);
    bg.setStrokeStyle(2, 0xffd700);
    this.container.add(bg);

    const title = this.scene.add.text(width / 2, height * 0.15, "UPGRADE SHOP", {
      fontSize: "32px", color: "#ffd700", fontFamily: "monospace", fontStyle: "bold",
    }).setOrigin(0.5);
    this.container.add(title);

    let y = height * 0.22;

    for (const upgrade of UPGRADES) {
      const level = this.stats.upgradeLevels[upgrade.id] ?? 0;
      const maxed = level >= upgrade.maxLevel;
      const cost = maxed ? "MAX" : `$${upgrade.costAtLevel(level)}`;
      const canBuy = !maxed && this.economy.canBuyUpgrade(upgrade.id);

      const label = this.scene.add.text(
        width * 0.22, y,
        `${upgrade.name} [Lv ${level}/${upgrade.maxLevel}]  ${cost}`,
        {
          fontSize: "16px",
          color: canBuy ? "#ffffff" : "#666666",
          fontFamily: "monospace",
        },
      );
      label.setInteractive({ useHandCursor: true });
      label.on("pointerdown", () => {
        if (this.economy.buyUpgrade(upgrade.id)) this.rebuild();
      });
      this.container.add(label);
      y += 30;
    }

    y += 20;
    const consumableTitle = this.scene.add.text(width / 2, y, "CONSUMABLES", {
      fontSize: "24px", color: "#ffd700", fontFamily: "monospace",
    }).setOrigin(0.5);
    this.container.add(consumableTitle);
    y += 30;

    for (const c of CONSUMABLES) {
      const qty = this.stats.consumables[c.id] ?? 0;
      const canBuy = this.economy.canBuyConsumable(c.id);

      const label = this.scene.add.text(
        width * 0.22, y,
        `${c.name} (${qty}/${c.maxCarry})  $${c.price}`,
        {
          fontSize: "16px",
          color: canBuy ? "#ffffff" : "#666666",
          fontFamily: "monospace",
        },
      );
      label.setInteractive({ useHandCursor: true });
      label.on("pointerdown", () => {
        if (this.economy.buyConsumable(c.id)) this.rebuild();
      });
      this.container.add(label);
      y += 30;
    }

    const closeBtn = this.scene.add.text(width / 2, height * 0.85, "[ESC] Close", {
      fontSize: "20px", color: "#aaaaaa", fontFamily: "monospace",
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    closeBtn.on("pointerdown", () => this.hide());
    this.container.add(closeBtn);
  }
}
```

- [ ] **Step 2: Integrate ShopOverlay into UIScene and GameScene**

The shop integration is already included in the UIScene and GameScene code above (Task 10 and Task 11). The UIScene creates `ShopOverlay` in `create()` and listens for `show-shop`/`hide-shop` events. GameScene emits `show-shop` when the player enters proximity of the upgrade shop building (see `checkBuildingInteraction`). ESC is routed: if the shop is visible, ESC closes the shop; otherwise ESC toggles pause. No additional wiring needed — verify the full flow works.

- [ ] **Step 4: Verify — walk to shop building, overlay appears, can buy upgrades**

```bash
npm run dev
```

Expected: Walking near the upgrade shop building opens the overlay. Clicking an affordable upgrade buys it. Money decreases. ESC closes the overlay.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add ShopOverlay with upgrade and consumable purchasing"
```

---

## Task 13: Polish & Playtest Pass

**Files:**
- Modify: `src/scenes/GameScene.ts`
- Modify: `src/systems/PlayerController.ts`
- Modify: `src/scenes/UIScene.ts`

- [ ] **Step 1: Add building labels above surface buildings**

Add text labels ("FUEL", "SELL", "SHOP") above each building sprite in `GameScene.createSurface()`.

- [ ] **Step 2: Add smooth camera dead zone so small movements don't jerk the camera**

```typescript
this.cameras.main.setDeadzone(100, 50);
```

- [ ] **Step 3: Add visual feedback for drilling (flash the target tile)**

In `PlayerController.startDrilling`, add a tween on the target tile's sprite to flash white briefly.

- [ ] **Step 4: Add auto-refuel/repair/sell indicators — show text feedback when transactions happen**

When the player is near a building and a transaction occurs, show floating text ("+50 fuel", "Sold $340", etc.) that fades upward.

- [ ] **Step 5: Run full playtest — title → dig → surface → sell → upgrade → dig deeper → game over → restart**

```bash
npm run dev
```

Expected full loop: Start game → dig underground → collect minerals → return to surface → auto-sell at mineral shop → auto-refuel at fuel station → visit upgrade shop → buy drill upgrade → dig deeper → hull depletes → game over screen → restart.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: polish pass — building labels, camera, drill feedback, transaction text"
```

---

## Task 14: Final Cleanup & README

**Files:**
- Create: `README.md`
- Modify: `package.json` (verify scripts)

- [ ] **Step 1: Create README.md**

```markdown
# Motherload Remake

A browser-based remake of the classic Flash game Motherload. Infinite depth, no boss fight — just dig, sell, upgrade, repeat.

## Quick Start

```bash
npm install
npm run dev
```

Open the URL shown in terminal (usually http://localhost:5173).

## Controls

| Key | Action |
|-----|--------|
| Arrow keys / WASD | Move |
| Down / S | Drill |
| Up / W | Thrust (uses fuel) |
| 1 | Dynamite |
| 2 | C4 |
| 3 | Quantum Teleporter |
| 4 | Repair Nanobots |
| ESC | Pause |

## Tech Stack

- Phaser 3 (WebGL)
- TypeScript
- Vite
```

- [ ] **Step 2: Verify build works**

```bash
npm run build
```

Expected: No TypeScript errors. Build output in `dist/`.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "docs: add README with setup instructions and controls"
```
