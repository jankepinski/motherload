import Phaser from "phaser";
import { HUD } from "../ui/HUD";
import { ConsumableBar } from "../ui/ConsumableBar";
import { ShopOverlay } from "../ui/ShopOverlay";
import { PlayerStats } from "../entities/Player";
import { EconomyManager } from "../systems/EconomyManager";

export class UIScene extends Phaser.Scene {
  hud!: HUD;
  consumableBar!: ConsumableBar;
  shopOverlay!: ShopOverlay;
  private pauseContainer!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: "UIScene" });
  }

  create(data: { stats: PlayerStats; economyManager: EconomyManager }): void {
    this.cameras.main.setScroll(0, 0);

    this.hud = new HUD(this, data.stats);
    this.consumableBar = new ConsumableBar(this, data.stats);
    this.shopOverlay = new ShopOverlay(this, data.stats, data.economyManager, () => {
      this.events.emit("hide-shop");
    });

    const { width, height } = this.scale;
    this.pauseContainer = this.add.container(0, 0);
    this.pauseContainer.setDepth(200);
    this.pauseContainer.setVisible(false);
    this.pauseContainer.setScrollFactor(0);

    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6);
    bg.setScrollFactor(0);
    this.pauseContainer.add(bg);

    const title = this.add
      .text(width / 2, height / 3, "PAUSED", {
        fontSize: "48px",
        color: "#ffffff",
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    title.setScrollFactor(0);
    this.pauseContainer.add(title);

    const resumeBtn = this.add
      .text(width / 2, height / 2, "Resume (ESC)", {
        fontSize: "24px",
        color: "#ffffff",
        fontFamily: "monospace",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    resumeBtn.on("pointerdown", () => this.events.emit("request-resume"));
    this.pauseContainer.add(resumeBtn);

    const restartBtn = this.add
      .text(width / 2, height / 2 + 50, "Restart", {
        fontSize: "24px",
        color: "#ffaa00",
        fontFamily: "monospace",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    restartBtn.on("pointerdown", () => {
      this.scene.stop("UIScene");
      this.scene.get("GameScene").scene.restart();
    });
    this.pauseContainer.add(restartBtn);

    const quitBtn = this.add
      .text(width / 2, height / 2 + 100, "Quit to Title", {
        fontSize: "24px",
        color: "#ff4444",
        fontFamily: "monospace",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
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
