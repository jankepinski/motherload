import Phaser from "phaser";
import { PlayerStats } from "../entities/Player";
import { PlayerController } from "./PlayerController";
import { ChunkManager } from "./ChunkManager";
import { Explosion } from "../entities/Explosion";
import { TileType } from "./WorldGenerator";

export class ConsumableManager {
  private scene: Phaser.Scene;
  private stats: PlayerStats;
  private playerController: PlayerController;
  private chunkManager: ChunkManager;
  private keys: Record<string, Phaser.Input.Keyboard.Key>;

  constructor(
    scene: Phaser.Scene,
    stats: PlayerStats,
    playerController: PlayerController,
    chunkManager: ChunkManager,
  ) {
    this.scene = scene;
    this.stats = stats;
    this.playerController = playerController;
    this.chunkManager = chunkManager;

    this.keys = {
      "1": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
      "2": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
      "3": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
      "4": scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
    };
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys["1"])) this.useDynamite();
    if (Phaser.Input.Keyboard.JustDown(this.keys["2"])) this.useC4();
    if (Phaser.Input.Keyboard.JustDown(this.keys["3"])) this.useTeleporter();
    if (Phaser.Input.Keyboard.JustDown(this.keys["4"])) this.useNanobots();
  }

  private countMineralsInBlast(centerCol: number, centerRow: number, radius: number): number {
    let n = 0;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const d = this.chunkManager.getTileDataAt(centerCol + dc, centerRow + dr);
        if (d?.type === TileType.Mineral) n++;
      }
    }
    return n;
  }

  private useDynamite(): void {
    if ((this.stats.consumables["dynamite"] ?? 0) <= 0) return;
    const col = this.playerController.getGridCol();
    const row = Math.floor(this.playerController.getGridRow());
    const free = this.stats.cargoCapacity - this.stats.cargo.length;
    const mineralsInBlast = this.countMineralsInBlast(col, row, 1);
    if (mineralsInBlast > free) return;
    this.stats.consumables["dynamite"]--;
    const minerals = this.chunkManager.destroyTilesInRadius(col, row, 1);
    this.collectMinerals(minerals);
    Explosion.create(this.scene, col, row, 1);
  }

  private useC4(): void {
    if ((this.stats.consumables["c4"] ?? 0) <= 0) return;
    const col = this.playerController.getGridCol();
    const row = Math.floor(this.playerController.getGridRow());
    const free = this.stats.cargoCapacity - this.stats.cargo.length;
    const mineralsInBlast = this.countMineralsInBlast(col, row, 2);
    if (mineralsInBlast > free) return;
    this.stats.consumables["c4"]--;
    const minerals = this.chunkManager.destroyTilesInRadius(col, row, 2);
    this.collectMinerals(minerals);
    Explosion.create(this.scene, col, row, 2);
  }

  private useTeleporter(): void {
    if ((this.stats.consumables["teleporter"] ?? 0) <= 0) return;
    this.stats.consumables["teleporter"]--;
    this.playerController.teleportToSurface();
  }

  private useNanobots(): void {
    if ((this.stats.consumables["nanobots"] ?? 0) <= 0) return;
    this.stats.consumables["nanobots"]--;
    this.stats.hull = Math.min(this.stats.hullMax, this.stats.hull + this.stats.hullMax * 0.5);
  }

  private collectMinerals(minerals: string[]): void {
    for (const id of minerals) {
      if (this.stats.cargo.length < this.stats.cargoCapacity) {
        this.stats.cargo.push(id);
      }
    }
  }
}
