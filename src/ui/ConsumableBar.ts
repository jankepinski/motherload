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
      text.setScrollFactor(0);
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
