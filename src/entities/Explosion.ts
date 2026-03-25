import Phaser from "phaser";
import { TILE_SIZE } from "../config";

export class Explosion {
  static create(scene: Phaser.Scene, col: number, row: number, radius: number): void {
    const x = col * TILE_SIZE + TILE_SIZE / 2;
    const y = row * TILE_SIZE + TILE_SIZE / 2;
    const size = (radius * 2 + 1) * TILE_SIZE;

    const circle = scene.add.circle(x, y, size / 2, 0xff8800, 0.8);
    circle.setDepth(20);

    scene.tweens.add({
      targets: circle,
      alpha: 0,
      scaleX: 1.3,
      scaleY: 1.3,
      duration: 400,
      ease: "Power2",
      onComplete: () => circle.destroy(),
    });
  }
}
