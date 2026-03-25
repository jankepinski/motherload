# Motherload Remake — Design Spec

## Overview

A faithful browser-based remake of the classic Flash game Motherload with one key change: infinite depth, no boss fight. The game is an endless mining loop — dig, sell minerals, upgrade, dig deeper.

**Tech stack:** Phaser 3 (WebGL), TypeScript, Vite  
**Art style:** Placeholder/minimalist (mechanics first, polish later)  
**Architecture:** Monolithic single-scene with UI overlay scene

---

## 1. World Structure & Chunk System

The world is a 2D grid of 32x32px tiles. The surface sits at y=0. Below is infinite mineable terrain.

### Dimensions

- **Tile size:** 32x32 pixels.
- **Canvas:** Fullscreen, using Phaser's `Scale.RESIZE` mode. Adapts dynamically to viewport changes.
- **World width:** Fixed at 60 tiles. Camera follows the player horizontally. Visible area depends on screen size.
- **Chunks:** Each chunk is 60 tiles wide x 16 tiles tall. Generated procedurally as the player approaches.

### Active Window

Keep ~5 chunks loaded (current, 2 above, 2 below). Unload chunks beyond that range. Persist player modifications (dug tiles, collected minerals) in a sparse map keyed by chunk index so restored chunks reflect prior digging.

### Surface Chunk

Special, always loaded. Contains:
- Landing pad
- Fuel station
- Mineral shop
- Upgrade shop
- Sky background

Not procedurally generated.

### Tile Types

| Type | Behavior |
|------|----------|
| **Dirt** | Diggable, no reward. Most common tile. |
| **Mineral** | Diggable, yields a mineral. Type depends on depth. |
| **Rock** | Harder to drill, takes more time. More common at depth. |
| **Lava** | Damages hull on contact. Appears at depth 500+. Radiator mitigates. |
| **Empty/Air** | Already dug out, or natural cavity. Player falls through. |

### Depth Scaling (Continuous)

- Mineral spawn probability: rarer minerals phase in at depth thresholds (see Economy section).
- Rock hardness: increases linearly with depth.
- Lava frequency: starts at depth 500, increases gradually.
- No distinct biomes or zones — one continuous escalation curve.

---

## 2. Player & Movement

The player is a mining pod controlled with arrow keys or WASD.

### Controls

| Input | Action |
|-------|--------|
| Left/Right | Move horizontally |
| Up | Fire thrusters (costs fuel, fights gravity) |
| Down | Drill into tile below |
| 1-4 | Use consumables |
| Escape | Pause |

### Physics

- **Gravity:** Constant downward pull. Player falls through empty tiles.
- **Grid-aligned digging:** Drilling moves the player into the target tile over a short animation. Drill time = tile hardness / drill level.
- **Free movement above ground:** Above the surface, movement is not grid-locked. Player can fly to land on buildings.
- **Collision:** Undug tiles are solid. Player cannot pass through without drilling.

### Fuel

- Depletes on every action: moving, drilling, thrusting.
- Thrusting upward costs the most fuel.
- Fuel reaches zero → player is stranded, can only fall with gravity. Game over if they can't reach surface (unless they have a teleporter).
- Refuel at the surface fuel station.

### Damage & Death

- Falling from height damages hull (proportional to fall distance).
- Lava tiles damage hull on contact (reduced by radiator upgrade).
- Hull reaches zero → game over.
- Repair at the fuel station or use repair nanobots consumable.

---

## 3. Economy & Shops

Three buildings on the surface, interacted with by landing on them.

### Fuel Station

- Refuels the player. Costs money per unit of fuel.
- Also repairs hull. Costs money per unit of hull restored.
- Flat fuel and repair prices (do not scale with depth or progression).

### Mineral Shop

- Sells all minerals in cargo bay at once.
- Each mineral type has a fixed base value.

**Mineral table:**

| Mineral | Value | Min Depth |
|---------|-------|-----------|
| Ironium | $30 | 0 |
| Bronzium | $60 | 50 |
| Silverium | $100 | 100 |
| Goldium | $250 | 200 |
| Platinium | $500 | 350 |
| Einsteinium | $800 | 500 |
| Emerald | $1,500 | 700 |
| Ruby | $3,000 | 1,000 |
| Diamond | $5,000 | 1,500 |
| Amazonite | $10,000 | 2,000 |

Beyond depth 2,000: new procedurally-named mineral tiers appear every ~500 depth with exponentially increasing values.

### Upgrade Shop

Tiered upgrades, each level more expensive than the last. Exponential cost curve.

| Upgrade | Effect | Levels |
|---------|--------|--------|
| **Drill** | Faster digging, breaks harder rock | 10 |
| **Engine** | Faster movement and thrust | 10 |
| **Hull** | More hit points | 10 |
| **Fuel Tank** | Larger fuel capacity | 10 |
| **Cargo Bay** | More mineral slots | 10 |
| **Radiator** | Reduces lava damage | 10 |

### Consumables (purchased at upgrade shop)

| Consumable | Effect | Key |
|------------|--------|-----|
| **Dynamite** | Blasts 3x3 area | 1 |
| **C4** | Blasts 5x5 area | 2 |
| **Quantum Teleporter** | Instant return to surface | 3 |
| **Repair Nanobots** | Restores hull mid-run | 4 |

Limited carry quantity. Flat prices per unit.

---

## 4. UI & HUD

Fullscreen game with non-intrusive, always-readable HUD.

### In-Game HUD (always visible)

| Position | Element |
|----------|---------|
| Top-left | Depth meter (tiles/meters) |
| Top-right | Money display |
| Left side | Vertical fuel gauge (blue) and hull gauge (red) |
| Bottom-left | Cargo bay indicator (e.g. "7/12") with mineral icons |
| Bottom-right | Consumable hotbar (icons + quantity, keys 1-4) |
| Center-bottom | Warning text ("LOW FUEL!", "HULL CRITICAL!") |

### Shop UI

- Semi-transparent overlay, game pauses underneath.
- Shows upgrade tiers with prices, current level highlighted.
- Click-to-buy interface.
- Close with Escape or close button.

### Other Screens

- **Title screen:** Game title, "Press any key to start."
- **Game over screen:** Final depth, total money earned, restart option.
- **Pause menu:** Resume / Restart / Quit.

---

## 5. Procedural Generation

### Seeding

Each chunk is seeded deterministically: `seed + chunkIndex`. Revisiting a depth always produces the same base layout. Seeded PRNG enables reproducible runs.

### Generation Algorithm (per chunk)

1. For each tile, roll a random value 0–1.
2. Compare against depth-scaled probability tables:
   - ~60–70% dirt (decreasing with depth)
   - ~10–20% rock (increasing with depth)
   - ~5–15% mineral (type from depth-weighted table)
   - ~0–5% lava (from depth 500+)
   - ~2–5% natural air cavities
3. Post-processing: cluster minerals into veins of 2–4 adjacent tiles of the same type.
4. Validation: ensure a top-to-bottom path exists through each chunk (vertically connected empty, dirt, or mineral tiles — no full rock/lava walls spanning the entire width). The player digs downward, so the path only needs to be 1 tile wide and can require drilling through dirt/mineral tiles.

### Chunk State Persistence

- On unload: save sparse map of player modifications (dug tiles, collected minerals) keyed by chunk index.
- On reload: regenerate from seed, apply modification overlay.
- Memory stays low — only store deltas, not full chunk data.

### Performance Target

- Chunk generation: <5ms.
- Pre-generate next chunk when player enters bottom half of current chunk.

---

## 6. Project Structure

```
motherload/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts                -- Phaser game config, entry point
│   ├── config.ts              -- game constants (tile size, world width, scaling params)
│   ├── scenes/
│   │   ├── BootScene.ts       -- asset loading
│   │   ├── TitleScene.ts      -- title screen
│   │   ├── GameScene.ts       -- main gameplay scene
│   │   ├── UIScene.ts         -- HUD overlay (parallel to GameScene)
│   │   └── GameOverScene.ts   -- game over screen
│   ├── systems/
│   │   ├── ChunkManager.ts    -- chunk loading, unloading, state persistence
│   │   ├── WorldGenerator.ts  -- procedural generation, seeded PRNG
│   │   ├── PlayerController.ts -- input, physics, drilling, fuel/hull
│   │   ├── EconomyManager.ts  -- money, mineral values, shop pricing, upgrades
│   │   └── ConsumableManager.ts -- explosives, teleporter, nanobots
│   ├── entities/
│   │   ├── Player.ts          -- player sprite, stats, inventory
│   │   └── Explosion.ts       -- blast effect and tile destruction
│   ├── ui/
│   │   ├── HUD.ts             -- fuel/hull bars, depth, money, cargo
│   │   ├── ShopOverlay.ts     -- upgrade shop UI
│   │   └── ConsumableBar.ts   -- consumable hotbar
│   ├── data/
│   │   ├── minerals.ts        -- mineral definitions
│   │   ├── upgrades.ts        -- upgrade tiers, costs, effects
│   │   └── consumables.ts     -- consumable definitions
│   └── utils/
│       ├── SeededRandom.ts    -- deterministic PRNG
│       └── math.ts            -- helper functions
└── public/
    └── assets/                -- placeholder sprites, sounds
```

### Dependencies

- `phaser` — game framework
- `vite` — dev server and bundler
- `typescript` — type safety

No other runtime dependencies.
