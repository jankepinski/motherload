import { UPGRADE_COST_BASE, UPGRADE_COST_EXPONENT, UPGRADE_MAX_LEVEL } from "../config";

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  maxLevel: number;
  costAtLevel: (level: number) => number;
  effectAtLevel: (level: number) => number;
}

function standardCost(level: number): number {
  return Math.floor(UPGRADE_COST_BASE * Math.pow(level + 1, UPGRADE_COST_EXPONENT));
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: "drill",
    name: "Drill",
    description: "Faster digging, breaks harder rock",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.3,
  },
  {
    id: "engine",
    name: "Engine",
    description: "Faster movement and thrust",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.2,
  },
  {
    id: "hull",
    name: "Hull",
    description: "More hit points",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.4,
  },
  {
    id: "fuelTank",
    name: "Fuel Tank",
    description: "Larger fuel capacity",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 + level * 0.3,
  },
  {
    id: "cargoBay",
    name: "Cargo Bay",
    description: "More mineral slots",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => Math.floor(6 + Math.pow(level, 2.5)),
  },
  {
    id: "radiator",
    name: "Radiator",
    description: "Reduces lava damage",
    maxLevel: UPGRADE_MAX_LEVEL,
    costAtLevel: standardCost,
    effectAtLevel: (level) => 1 - level * 0.08,
  },
];
