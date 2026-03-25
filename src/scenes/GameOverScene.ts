import Phaser from "phaser";

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: "GameOverScene" });
  }

  create(data?: { depth?: number; money?: number }): void {
    const { width, height } = this.scale;
    const depth = data?.depth ?? 0;
    const money = data?.money ?? 0;

    this.add
      .text(width / 2, height / 4, "GAME OVER", {
        fontSize: "64px",
        color: "#ff0000",
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 - 30, `Depth reached: ${depth}m`, {
        fontSize: "28px",
        color: "#ffffff",
        fontFamily: "monospace",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 + 20, `Total money earned: $${money}`, {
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
