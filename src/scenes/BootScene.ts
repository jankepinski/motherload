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
