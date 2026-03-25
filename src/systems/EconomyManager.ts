import { PlayerStats } from "../entities/Player";
import { MINERALS, getMineralsAtDepth } from "../data/minerals";
import { UPGRADES } from "../data/upgrades";
import { CONSUMABLES } from "../data/consumables";
import {
  FUEL_PRICE_PER_UNIT,
  HULL_REPAIR_PRICE_PER_UNIT,
  FUEL_MAX_BASE,
  HULL_MAX_BASE,
} from "../config";

export class EconomyManager {
  private stats: PlayerStats;
  private mineralValueCache: Map<string, number> = new Map();

  constructor(stats: PlayerStats) {
    this.stats = stats;
    for (const m of MINERALS) {
      this.mineralValueCache.set(m.id, m.value);
    }
  }

  updateMineralPrices(depth: number): void {
    for (const m of getMineralsAtDepth(depth)) {
      if (!this.mineralValueCache.has(m.id)) {
        this.mineralValueCache.set(m.id, m.value);
      }
    }
  }

  sellAllMinerals(): number {
    let total = 0;
    for (const mineralId of this.stats.cargo) {
      const value = this.mineralValueCache.get(mineralId) ?? 0;
      total += value;
    }
    this.stats.money += total;
    this.stats.totalMoneyEarned += total;
    this.stats.cargo = [];
    return total;
  }

  refuel(): number {
    const missing = this.stats.fuelMax - this.stats.fuel;
    const cost = Math.ceil(missing * FUEL_PRICE_PER_UNIT);
    if (cost <= 0) return 0;
    const affordable = Math.min(cost, this.stats.money);
    const fuelGained = affordable / FUEL_PRICE_PER_UNIT;
    this.stats.fuel += fuelGained;
    this.stats.money -= affordable;
    return affordable;
  }

  repairHull(): number {
    const missing = this.stats.hullMax - this.stats.hull;
    const cost = Math.ceil(missing * HULL_REPAIR_PRICE_PER_UNIT);
    if (cost <= 0) return 0;
    const affordable = Math.min(cost, this.stats.money);
    const hullGained = affordable / HULL_REPAIR_PRICE_PER_UNIT;
    this.stats.hull += hullGained;
    this.stats.money -= affordable;
    return affordable;
  }

  canBuyUpgrade(upgradeId: string): boolean {
    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return false;
    const currentLevel = this.stats.upgradeLevels[upgradeId] ?? 0;
    if (currentLevel >= def.maxLevel) return false;
    return this.stats.money >= def.costAtLevel(currentLevel);
  }

  buyUpgrade(upgradeId: string): boolean {
    if (!this.canBuyUpgrade(upgradeId)) return false;
    const def = UPGRADES.find((u) => u.id === upgradeId)!;
    const currentLevel = this.stats.upgradeLevels[upgradeId] ?? 0;
    const cost = def.costAtLevel(currentLevel);

    this.stats.money -= cost;
    this.stats.upgradeLevels[upgradeId] = currentLevel + 1;

    this.recalculateDerivedStats();
    return true;
  }

  canBuyConsumable(consumableId: string): boolean {
    const def = CONSUMABLES.find((c) => c.id === consumableId);
    if (!def) return false;
    const current = this.stats.consumables[consumableId] ?? 0;
    if (current >= def.maxCarry) return false;
    return this.stats.money >= def.price;
  }

  buyConsumable(consumableId: string): boolean {
    if (!this.canBuyConsumable(consumableId)) return false;
    const def = CONSUMABLES.find((c) => c.id === consumableId)!;
    this.stats.money -= def.price;
    this.stats.consumables[consumableId] = (this.stats.consumables[consumableId] ?? 0) + 1;
    return true;
  }

  private recalculateDerivedStats(): void {
    const fuelTankDef = UPGRADES.find((u) => u.id === "fuelTank")!;
    const hullDef = UPGRADES.find((u) => u.id === "hull")!;
    const cargoDef = UPGRADES.find((u) => u.id === "cargoBay")!;

    const fuelEffect = fuelTankDef.effectAtLevel(this.stats.upgradeLevels["fuelTank"] ?? 0);
    const hullEffect = hullDef.effectAtLevel(this.stats.upgradeLevels["hull"] ?? 0);

    this.stats.fuelMax = Math.floor(FUEL_MAX_BASE * fuelEffect);
    this.stats.hullMax = Math.floor(HULL_MAX_BASE * hullEffect);
    this.stats.cargoCapacity = cargoDef.effectAtLevel(this.stats.upgradeLevels["cargoBay"] ?? 0);

    this.stats.fuel = Math.min(this.stats.fuel, this.stats.fuelMax);
    this.stats.hull = Math.min(this.stats.hull, this.stats.hullMax);
  }
}
