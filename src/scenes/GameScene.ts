import Phaser from "phaser";
import { ChunkManager } from "../systems/ChunkManager";
import { PlayerController } from "../systems/PlayerController";
import { EconomyManager } from "../systems/EconomyManager";
import { ConsumableManager } from "../systems/ConsumableManager";
import { createInitialStats, PlayerStats } from "../entities/Player";
import { TILE_SIZE, WORLD_WIDTH_TILES } from "../config";

export class GameScene extends Phaser.Scene {
  private chunkManager!: ChunkManager;
  private playerController!: PlayerController;
  private economyManager!: EconomyManager;
  private consumableManager!: ConsumableManager;
  private stats!: PlayerStats;
  private isPaused: boolean = false;
  private nearShopLastFrame: boolean = false;

  private fuelStation!: Phaser.GameObjects.Sprite;
  private mineralShop!: Phaser.GameObjects.Sprite;
  private upgradeShop!: Phaser.GameObjects.Sprite;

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
      this, this.stats, this.playerController, this.chunkManager,
    );

    this.cameras.main.startFollow(this.playerController.sprite, true, 0.1, 0.1);

    this.chunkManager.update(0);

    this.scene.launch("UIScene", {
      stats: this.stats,
      economyManager: this.economyManager,
    });

    const uiScene = this.scene.get("UIScene");
    uiScene.events.on("request-resume", () => {
      this.isPaused = false;
      this.scene.resume();
      uiScene.events.emit("hide-pause");
    });

    this.input.keyboard!.on("keydown-ESC", () => {
      const shopVisible = (uiScene as unknown as { shopOverlay?: { getIsVisible(): boolean } }).shopOverlay?.getIsVisible?.();
      if (shopVisible) {
        uiScene.events.emit("hide-shop");
        this.scene.resume();
        this.nearShopLastFrame = false;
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
      this.add.sprite(
        col * TILE_SIZE + TILE_SIZE / 2,
        surfaceY + TILE_SIZE / 2,
        "surface",
      );
    }

    for (let col = 0; col < WORLD_WIDTH_TILES; col++) {
      for (let skyRow = 1; skyRow <= 10; skyRow++) {
        this.add.sprite(
          col * TILE_SIZE + TILE_SIZE / 2,
          surfaceY - skyRow * TILE_SIZE + TILE_SIZE / 2,
          "sky",
        );
      }
    }

    const buildingY = surfaceY - TILE_SIZE;

    this.fuelStation = this.add.sprite(
      5 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_fuel",
    );
    this.mineralShop = this.add.sprite(
      15 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_mineral",
    );
    this.upgradeShop = this.add.sprite(
      25 * TILE_SIZE + TILE_SIZE / 2,
      buildingY + TILE_SIZE / 2,
      "building_shop",
    );
  }

  private checkBuildingInteraction(): void {
    const px = this.playerController.sprite.x;
    const py = this.playerController.sprite.y;
    const interactDist = TILE_SIZE * 1.5;

    if (Phaser.Math.Distance.Between(px, py, this.fuelStation.x, this.fuelStation.y) < interactDist) {
      this.economyManager.refuel();
      this.economyManager.repairHull();
    }

    if (Phaser.Math.Distance.Between(px, py, this.mineralShop.x, this.mineralShop.y) < interactDist) {
      this.economyManager.sellAllMinerals();
    }

    const nearShop = Phaser.Math.Distance.Between(
      px, py, this.upgradeShop.x, this.upgradeShop.y,
    ) < interactDist;
    if (nearShop && !this.nearShopLastFrame) {
      this.scene.get("UIScene").events.emit("show-shop");
      this.scene.pause();
    } else if (!nearShop && this.nearShopLastFrame) {
      this.scene.get("UIScene").events.emit("hide-shop");
      this.scene.resume();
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
