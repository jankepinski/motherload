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
