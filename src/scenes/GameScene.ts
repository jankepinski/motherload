import Phaser from "phaser";
import { ChunkManager } from "../systems/ChunkManager";
import { PlayerController } from "../systems/PlayerController";
import { EconomyManager } from "../systems/EconomyManager";
import { ConsumableManager } from "../systems/ConsumableManager";
import { createInitialStats, PlayerStats } from "../entities/Player";
import { TILE_SIZE, WORLD_WIDTH_TILES, STRANDED_HULL_DPS } from "../config";
import type { UIScene } from "./UIScene";

export class GameScene extends Phaser.Scene {
  private chunkManager!: ChunkManager;
  private playerController!: PlayerController;
  private economyManager!: EconomyManager;
  private consumableManager!: ConsumableManager;
  private stats!: PlayerStats;
  private isPaused = false;

  private fuelStation!: Phaser.GameObjects.Sprite;
  private mineralShop!: Phaser.GameObjects.Sprite;
  private upgradeShop!: Phaser.GameObjects.Sprite;

  private fuelPrompt!: Phaser.GameObjects.Text;
  private sellPrompt!: Phaser.GameObjects.Text;
  private shopPrompt!: Phaser.GameObjects.Text;

  private interactKey!: Phaser.Input.Keyboard.Key;
  private shopOpen = false;

  constructor() {
    super({ key: "GameScene" });
  }

  create(): void {
    this.stats = createInitialStats();
    this.isPaused = false;
    this.shopOpen = false;

    this.createSurface();

    this.chunkManager = new ChunkManager(this);
    this.playerController = new PlayerController(this, this.stats, this.chunkManager);
    this.economyManager = new EconomyManager(this.stats);
    this.consumableManager = new ConsumableManager(
      this,
      this.stats,
      this.playerController,
      this.chunkManager
    );

    this.cameras.main.startFollow(this.playerController.sprite, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(100, 50);

    this.chunkManager.update(0);

    this.interactKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E);

    this.scene.launch("UIScene", {
      stats: this.stats,
      economyManager: this.economyManager,
    });

    const uiScene = this.scene.get("UIScene") as UIScene;

    const onRequestResume = () => {
      this.isPaused = false;
      this.scene.resume();
      uiScene.events.emit("hide-pause");
    };
    const onHideShop = () => {
      this.shopOpen = false;
      if (this.scene.isPaused() && !this.isPaused) {
        this.scene.resume();
      }
    };

    uiScene.events.on("request-resume", onRequestResume);
    uiScene.events.on("hide-shop", onHideShop);

    this.events.once("shutdown", () => {
      uiScene.events.off("request-resume", onRequestResume);
      uiScene.events.off("hide-shop", onHideShop);
    });

    this.input.keyboard!.on("keydown-ESC", () => {
      if (this.shopOpen) {
        uiScene.events.emit("hide-shop");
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

    this.updateBuildingPrompts();
    this.handleBuildingInteraction();
    this.checkStrandedDrain(delta);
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
      this.add.sprite(col * TILE_SIZE + TILE_SIZE / 2, surfaceY + TILE_SIZE / 2, "surface");
    }

    for (let col = 0; col < WORLD_WIDTH_TILES; col++) {
      for (let skyRow = 1; skyRow <= 10; skyRow++) {
        this.add.sprite(
          col * TILE_SIZE + TILE_SIZE / 2,
          surfaceY - skyRow * TILE_SIZE + TILE_SIZE / 2,
          "sky"
        );
      }
    }

    const buildingY = surfaceY - TILE_SIZE;
    const labelStyle = {
      fontSize: "14px",
      color: "#ffffff",
      fontFamily: "monospace",
      fontStyle: "bold",
      backgroundColor: "#00000088",
      padding: { x: 4, y: 2 },
    };

    this.fuelStation = this.add.sprite(
      5 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_fuel"
    );
    this.add
      .text(this.fuelStation.x, this.fuelStation.y - TILE_SIZE, "FUEL & REPAIR", labelStyle)
      .setOrigin(0.5)
      .setDepth(5);

    this.mineralShop = this.add.sprite(
      15 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_mineral"
    );
    this.add
      .text(this.mineralShop.x, this.mineralShop.y - TILE_SIZE, "SELL MINERALS", labelStyle)
      .setOrigin(0.5)
      .setDepth(5);

    this.upgradeShop = this.add.sprite(
      25 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_shop"
    );
    this.add
      .text(this.upgradeShop.x, this.upgradeShop.y - TILE_SIZE, "UPGRADE SHOP", labelStyle)
      .setOrigin(0.5)
      .setDepth(5);

    const promptStyle = {
      fontSize: "16px",
      color: "#ffff00",
      fontFamily: "monospace",
      fontStyle: "bold",
      backgroundColor: "#000000aa",
      padding: { x: 6, y: 3 },
    };

    this.fuelPrompt = this.add
      .text(this.fuelStation.x, this.fuelStation.y + TILE_SIZE, "[E] Refuel & Repair", promptStyle)
      .setOrigin(0.5)
      .setDepth(15)
      .setVisible(false);

    this.sellPrompt = this.add
      .text(this.mineralShop.x, this.mineralShop.y + TILE_SIZE, "[E] Sell Minerals", promptStyle)
      .setOrigin(0.5)
      .setDepth(15)
      .setVisible(false);

    this.shopPrompt = this.add
      .text(this.upgradeShop.x, this.upgradeShop.y + TILE_SIZE, "[E] Open Shop", promptStyle)
      .setOrigin(0.5)
      .setDepth(15)
      .setVisible(false);
  }

  private nearBuilding(building: Phaser.GameObjects.Sprite): boolean {
    const px = this.playerController.sprite.x;
    const py = this.playerController.sprite.y;
    return Phaser.Math.Distance.Between(px, py, building.x, building.y) < TILE_SIZE * 2;
  }

  private updateBuildingPrompts(): void {
    this.fuelPrompt.setVisible(this.nearBuilding(this.fuelStation));
    this.sellPrompt.setVisible(
      this.nearBuilding(this.mineralShop) && this.stats.cargo.length > 0
    );
    this.shopPrompt.setVisible(this.nearBuilding(this.upgradeShop) && !this.shopOpen);
  }

  private spawnFloater(worldX: number, worldY: number, message: string, color: string): void {
    const t = this.add
      .text(worldX, worldY - TILE_SIZE * 0.6, message, {
        fontSize: "14px",
        color,
        fontFamily: "monospace",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(25);
    this.tweens.add({
      targets: t,
      y: worldY - TILE_SIZE * 2,
      alpha: 0,
      duration: 1200,
      ease: "Cubic.easeOut",
      onComplete: () => t.destroy(),
    });
  }

  private handleBuildingInteraction(): void {
    if (!Phaser.Input.Keyboard.JustDown(this.interactKey)) return;

    if (this.nearBuilding(this.fuelStation)) {
      const fuelBefore = this.stats.fuel;
      const hullBefore = this.stats.hull;
      this.economyManager.refuel();
      this.economyManager.repairHull();
      const fuelDelta = this.stats.fuel - fuelBefore;
      const hullDelta = this.stats.hull - hullBefore;
      if (fuelDelta > 0.5) {
        this.spawnFloater(this.fuelStation.x, this.fuelStation.y, `+${fuelDelta.toFixed(0)} fuel`, "#66aaff");
      }
      if (hullDelta > 0.5) {
        this.spawnFloater(this.fuelStation.x + 40, this.fuelStation.y, `+${hullDelta.toFixed(0)} hull`, "#ff8888");
      }
      if (fuelDelta < 0.5 && hullDelta < 0.5) {
        this.spawnFloater(this.fuelStation.x, this.fuelStation.y, "Already full!", "#aaaaaa");
      }
    }

    if (this.nearBuilding(this.mineralShop)) {
      const earned = this.economyManager.sellAllMinerals();
      if (earned > 0) {
        this.spawnFloater(this.mineralShop.x, this.mineralShop.y, `Sold $${earned}`, "#ffd700");
      } else {
        this.spawnFloater(this.mineralShop.x, this.mineralShop.y, "Cargo empty", "#aaaaaa");
      }
    }

    if (this.nearBuilding(this.upgradeShop) && !this.shopOpen) {
      this.shopOpen = true;
      this.scene.get("UIScene").events.emit("show-shop");
      this.scene.pause();
    }
  }

  private checkStrandedDrain(delta: number): void {
    if (
      this.stats.fuel <= 0 &&
      this.playerController.getGridRow() >= 0 &&
      (this.stats.consumables["teleporter"] ?? 0) <= 0
    ) {
      this.stats.hull -= STRANDED_HULL_DPS * (delta / 1000);
    }
  }

  private checkGameOver(): void {
    if (this.stats.hull <= 0) {
      this.scene.stop("UIScene");
      this.scene.start("GameOverScene", {
        depth: this.stats.maxDepthReached,
        money: this.stats.totalMoneyEarned,
      });
    }
  }
}
