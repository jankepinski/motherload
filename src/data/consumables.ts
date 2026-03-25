export interface ConsumableDef {
  id: string;
  name: string;
  description: string;
  price: number;
  hotkey: string;
  maxCarry: number;
}

export const CONSUMABLES: ConsumableDef[] = [
  { id: "dynamite",   name: "Dynamite",            description: "Blasts 3x3 area",          price: 100,  hotkey: "1", maxCarry: 10 },
  { id: "c4",         name: "C4",                  description: "Blasts 5x5 area",          price: 300,  hotkey: "2", maxCarry: 5 },
  { id: "teleporter", name: "Quantum Teleporter",  description: "Instant return to surface", price: 500,  hotkey: "3", maxCarry: 3 },
  { id: "nanobots",   name: "Repair Nanobots",     description: "Restores 50% hull",         price: 250,  hotkey: "4", maxCarry: 5 },
];
