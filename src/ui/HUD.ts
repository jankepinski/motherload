import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";

export class HUD {
  private scene: Phaser.Scene;
  private stats: PlayerStats;

  private depthText!: Phaser.GameObjects.Text;
  private moneyText!: Phaser.GameObjects.Text;
  private fuelBar!: Phaser.GameObjects.Graphics;
  private fuelLabel!: Phaser.GameObjects.Text;
  private fuelPctText!: Phaser.GameObjects.Text;
  private hullBar!: Phaser.GameObjects.Graphics;
  private hullLabel!: Phaser.GameObjects.Text;
  private hullPctText!: Phaser.GameObjects.Text;
  private cargoText!: Phaser.GameObjects.Text;
  private warningText!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, stats: PlayerStats) {
    this.scene = scene;
    this.stats = stats;

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: "18px",
      color: "#ffffff",
      fontFamily: "monospace",
    };
    const smallStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: "12px",
      color: "#cccccc",
      fontFamily: "monospace",
    };

    this.depthText = scene.add.text(16, 16, "", textStyle).setScrollFactor(0);
    this.moneyText = scene.add
      .text(0, 16, "", { ...textStyle, color: "#ffd700" })
      .setScrollFactor(0);

    this.fuelLabel = scene.add
      .text(16, 46, "FUEL", { ...smallStyle, color: "#3388ff" })
      .setScrollFactor(0);
    this.fuelBar = scene.add.graphics().setScrollFactor(0);
    this.fuelPctText = scene.add.text(16, 218, "", smallStyle).setScrollFactor(0);

    this.hullLabel = scene.add
      .text(48, 46, "HULL", { ...smallStyle, color: "#ff5555" })
      .setScrollFactor(0);
    this.hullBar = scene.add.graphics().setScrollFactor(0);
    this.hullPctText = scene.add.text(48, 218, "", smallStyle).setScrollFactor(0);

    this.cargoText = scene.add.text(16, 0, "", textStyle).setScrollFactor(0);

    this.warningText = scene.add
      .text(0, 0, "", {
        fontSize: "28px",
        color: "#ff0000",
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setScrollFactor(0);
  }

  update(): void {
    const { width, height } = this.scene.scale;

    this.depthText.setText(
      `Depth: ${this.stats.depthMeters}m  (max ${Math.floor(this.stats.maxDepthReached)}m)`
    );
    this.moneyText.setText(`$${Math.floor(this.stats.money)}`);
    this.moneyText.setPosition(width - this.moneyText.width - 16, 16);

    const fuelPct = Math.max(0, this.stats.fuel / this.stats.fuelMax);
    const hullPct = Math.max(0, this.stats.hull / this.stats.hullMax);

    this.drawBar(this.fuelBar, 16, 62, 22, 150, fuelPct, 0x3388ff);
    this.drawBar(this.hullBar, 48, 62, 22, 150, hullPct, 0xff3333);

    this.fuelPctText.setText(`${Math.floor(fuelPct * 100)}%`);
    this.hullPctText.setText(`${Math.floor(hullPct * 100)}%`);

    this.cargoText.setText(`Cargo: ${this.stats.cargo.length}/${this.stats.cargoCapacity}`);
    this.cargoText.setPosition(16, height - 40);

    let warning = "";
    if (this.stats.fuel <= 0 && this.stats.depthMeters > 0) {
      warning = "OUT OF FUEL!";
    } else if (this.stats.fuel < this.stats.fuelMax * 0.15) {
      warning = "LOW FUEL!";
    }
    if (this.stats.hull < this.stats.hullMax * 0.2) {
      warning = "HULL CRITICAL!";
    }
    this.warningText.setText(warning);
    this.warningText.setPosition(width / 2, height - 80);
    this.warningText.setAlpha(warning ? 0.8 + Math.sin(Date.now() / 200) * 0.2 : 0);
  }

  private drawBar(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    pct: number,
    color: number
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
