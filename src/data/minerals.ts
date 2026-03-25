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
/** Shared with BootScene for `mineral_proc_*` texture keys. */
export const PROCEDURAL_MINERAL_COLORS = [
  0x4b0082, 0x9400d3, 0xff1493, 0x00ff7f, 0xffa500,
  0x1e90ff, 0xdc143c, 0x7cfc00, 0xf0e68c, 0xe6e6fa,
] as const;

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
          color: PROCEDURAL_MINERAL_COLORS[i],
          rarityWeight: Math.max(1, 3 - i * 0.2),
        });
      }
    }
  }
  return base;
}
