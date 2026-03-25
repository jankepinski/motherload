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
  private isVisible = false;
  private readonly onRequestClose?: () => void;

  constructor(
    scene: Phaser.Scene,
    stats: PlayerStats,
    economy: EconomyManager,
    onRequestClose?: () => void
  ) {
    this.scene = scene;
    this.stats = stats;
    this.economy = economy;
    this.onRequestClose = onRequestClose;
    this.container = scene.add.container(0, 0);
    this.container.setVisible(false);
    this.container.setDepth(100);
    this.container.setScrollFactor(0);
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
    bg.setScrollFactor(0);
    bg.setStrokeStyle(2, 0xffd700);
    this.container.add(bg);

    const title = this.scene.add
      .text(width / 2, height * 0.15, "UPGRADE SHOP", {
        fontSize: "32px",
        color: "#ffd700",
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    title.setScrollFactor(0);
    this.container.add(title);

    let y = height * 0.22;

    for (const upgrade of UPGRADES) {
      const level = this.stats.upgradeLevels[upgrade.id] ?? 0;
      const maxed = level >= upgrade.maxLevel;
      const cost = maxed ? "MAX" : `$${upgrade.costAtLevel(level)}`;
      const canBuy = !maxed && this.economy.canBuyUpgrade(upgrade.id);

      const label = this.scene.add
        .text(width * 0.22, y, `${upgrade.name} [Lv ${level}/${upgrade.maxLevel}]  ${cost}`, {
          fontSize: "16px",
          color: canBuy ? "#ffffff" : "#666666",
          fontFamily: "monospace",
        })
        .setScrollFactor(0);
      label.setInteractive({ useHandCursor: true });
      label.on("pointerdown", () => {
        if (this.economy.buyUpgrade(upgrade.id)) this.rebuild();
      });
      this.container.add(label);
      y += 30;
    }

    y += 20;
    const consumableTitle = this.scene.add
      .text(width / 2, y, "CONSUMABLES", {
        fontSize: "24px",
        color: "#ffd700",
        fontFamily: "monospace",
      })
      .setOrigin(0.5);
    consumableTitle.setScrollFactor(0);
    this.container.add(consumableTitle);
    y += 30;

    for (const c of CONSUMABLES) {
      const qty = this.stats.consumables[c.id] ?? 0;
      const canBuy = this.economy.canBuyConsumable(c.id);

      const label = this.scene.add
        .text(width * 0.22, y, `${c.name} (${qty}/${c.maxCarry})  $${c.price}`, {
          fontSize: "16px",
          color: canBuy ? "#ffffff" : "#666666",
          fontFamily: "monospace",
        })
        .setScrollFactor(0);
      label.setInteractive({ useHandCursor: true });
      label.on("pointerdown", () => {
        if (this.economy.buyConsumable(c.id)) this.rebuild();
      });
      this.container.add(label);
      y += 30;
    }

    const closeBtn = this.scene.add
      .text(width / 2, height * 0.85, "[ESC] Close", {
        fontSize: "20px",
        color: "#aaaaaa",
        fontFamily: "monospace",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    closeBtn.on("pointerdown", () => {
      if (this.onRequestClose) this.onRequestClose();
      else this.hide();
    });
    this.container.add(closeBtn);
  }
}
