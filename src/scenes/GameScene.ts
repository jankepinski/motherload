import Phaser from "phaser";
import { ChunkManager } from "../systems/ChunkManager";
import { PlayerController } from "../systems/PlayerController";
import { EconomyManager } from "../systems/EconomyManager";
import { ConsumableManager } from "../systems/ConsumableManager";
import { createInitialStats, PlayerStats } from "../entities/Player";
import { TILE_SIZE, WORLD_WIDTH_TILES } from "../config";
import type { UIScene } from "./UIScene";

export class GameScene extends Phaser.Scene {
  private chunkManager!: ChunkManager;
  private playerController!: PlayerController;
  private economyManager!: EconomyManager;
  private consumableManager!: ConsumableManager;
  private stats!: PlayerStats;
  private isPaused = false;
  private nearShopLastFrame = false;

  private fuelStation!: Phaser.GameObjects.Sprite;
  private mineralShop!: Phaser.GameObjects.Sprite;
  private upgradeShop!: Phaser.GameObjects.Sprite;

  private lastFuelFloaterMs = 0;
  private lastHullFloaterMs = 0;
  private lastSellFloaterMs = 0;

  constructor() {
    super({ key: "GameScene" });
  }

  create(): void {
    this.stats = createInitialStats();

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

    this.scene.launch("UIScene", {
      stats: this.stats,
      economyManager: this.economyManager,
    });

    const uiScene = this.scene.get("UIScene") as UIScene;
    uiScene.events.on("request-resume", () => {
      this.isPaused = false;
      this.scene.resume();
      uiScene.events.emit("hide-pause");
    });

    uiScene.events.on("hide-shop", () => {
      if (this.scene.isPaused()) {
        this.scene.resume();
      }
      if (this.isNearUpgradeShop()) {
        this.nearShopLastFrame = true;
      }
    });

    this.input.keyboard!.on("keydown-ESC", () => {
      const shopVisible = uiScene.shopOverlay.getIsVisible();
      if (shopVisible) {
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

    this.checkBuildingInteraction();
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

    this.fuelStation = this.add.sprite(
      5 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_fuel"
    );
    this.mineralShop = this.add.sprite(
      15 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_mineral"
    );
    this.upgradeShop = this.add.sprite(
      25 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_shop"
    );

    const labelStyle = {
      fontSize: "12px",
      color: "#ffffff",
      fontFamily: "monospace",
    };
    this.add
      .text(this.fuelStation.x, this.fuelStation.y - TILE_SIZE * 0.9, "FUEL", labelStyle)
      .setOrigin(0.5)
      .setDepth(5);
    this.add
      .text(this.mineralShop.x, this.mineralShop.y - TILE_SIZE * 0.9, "SELL", labelStyle)
      .setOrigin(0.5)
      .setDepth(5);
    this.add
      .text(this.upgradeShop.x, this.upgradeShop.y - TILE_SIZE * 0.9, "SHOP", labelStyle)
      .setOrigin(0.5)
      .setDepth(5);
  }

  private isNearUpgradeShop(): boolean {
    const px = this.playerController.sprite.x;
    const py = this.playerController.sprite.y;
    return Phaser.Math.Distance.Between(px, py, this.upgradeShop.x, this.upgradeShop.y) < TILE_SIZE * 1.5;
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

  private checkBuildingInteraction(): void {
    const px = this.playerController.sprite.x;
    const py = this.playerController.sprite.y;
    const interactDist = TILE_SIZE * 1.5;

    if (Phaser.Math.Distance.Between(px, py, this.fuelStation.x, this.fuelStation.y) < interactDist) {
      const fuelBefore = this.stats.fuel;
      const hullBefore = this.stats.hull;
      this.economyManager.refuel();
      this.economyManager.repairHull();
      const fuelDelta = this.stats.fuel - fuelBefore;
      const hullDelta = this.stats.hull - hullBefore;
      const now = this.time.now;
      if (fuelDelta > 0.05 && now - this.lastFuelFloaterMs > 500) {
        this.lastFuelFloaterMs = now;
        this.spawnFloater(this.fuelStation.x, this.fuelStation.y, `+${fuelDelta.toFixed(0)} fuel`, "#66aaff");
      }
      if (hullDelta > 0.05 && now - this.lastHullFloaterMs > 500) {
        this.lastHullFloaterMs = now;
        this.spawnFloater(this.fuelStation.x, this.fuelStation.y - 8, `+${hullDelta.toFixed(0)} hull`, "#ff8888");
      }
    }

    if (Phaser.Math.Distance.Between(px, py, this.mineralShop.x, this.mineralShop.y) < interactDist) {
      const earned = this.economyManager.sellAllMinerals();
      const now = this.time.now;
      if (earned > 0 && now - this.lastSellFloaterMs > 400) {
        this.lastSellFloaterMs = now;
        this.spawnFloater(this.mineralShop.x, this.mineralShop.y, `Sold $${earned}`, "#ffd700");
      }
    }

    const nearShop = Phaser.Math.Distance.Between(px, py, this.upgradeShop.x, this.upgradeShop.y) < interactDist;
    if (nearShop && !this.nearShopLastFrame) {
      this.scene.get("UIScene").events.emit("show-shop");
      this.scene.pause();
    } else if (!nearShop && this.nearShopLastFrame) {
      this.scene.get("UIScene").events.emit("hide-shop");
      if (this.scene.isPaused() && !this.isPaused) {
        this.scene.resume();
      }
    }
    this.nearShopLastFrame = nearShop;
  }

  private checkGameOver(): void {
    const dead = this.stats.hull <= 0;
    const stranded =
      this.stats.fuel <= 0 &&
      this.playerController.getGridRow() >= 0 &&
      (this.stats.consumables["teleporter"] ?? 0) <= 0;

    if (dead || stranded) {
      this.scene.stop("UIScene");
      this.scene.start("GameOverScene", {
        depth: this.stats.maxDepthReached,
        money: this.stats.totalMoneyEarned,
      });
    }
  }
}
