// Shared by authored profiles and the simulation. Times are game months.
export const startingAge = 16 * 12;
export const lifeVariation = { sigma: 0.1, min: 0.75, max: 1.25 };
export const practiceMonths = { nextLevel: 12, customTarget: 36 };
export const xpScale = 10;
export const factor = (level: number) => 1 + 0.08 * (level - 1);
export const initialTown = { population: 8, capacity: 10 };
export const retainedWork = 0.5;
export const migration = { guaranteedArrival: 6, residentChance: 0.15, guaranteedResident: 24 };
