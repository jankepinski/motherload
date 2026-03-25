import {
  FUEL_MAX_BASE,
  HULL_MAX_BASE,
  CARGO_BASE_CAPACITY,
  STARTING_MONEY,
} from "../config";

export interface PlayerStats {
  money: number;
  fuel: number;
  fuelMax: number;
  hull: number;
  hullMax: number;
  cargoCapacity: number;
  cargo: string[];
  totalMoneyEarned: number;
  /** Current depth in metres (tile rows below surface). */
  depthMeters: number;
  maxDepthReached: number;

  upgradeLevels: Record<string, number>;

  consumables: Record<string, number>;
}

export function createInitialStats(): PlayerStats {
  return {
    money: STARTING_MONEY,
    fuel: FUEL_MAX_BASE,
    fuelMax: FUEL_MAX_BASE,
    hull: HULL_MAX_BASE,
    hullMax: HULL_MAX_BASE,
    cargoCapacity: CARGO_BASE_CAPACITY,
    cargo: [],
    totalMoneyEarned: 0,
    depthMeters: 0,
    maxDepthReached: 0,
    upgradeLevels: {
      drill: 0,
      engine: 0,
      hull: 0,
      fuelTank: 0,
      cargoBay: 0,
      radiator: 0,
    },
    consumables: {
      dynamite: 0,
      c4: 0,
      teleporter: 0,
      nanobots: 0,
    },
  };
}
