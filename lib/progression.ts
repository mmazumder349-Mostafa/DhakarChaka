export type GarageBus = { id: string; name: string; topSpeed: number; color: number; price: number; description: string };

export const GARAGE_BUSES: GarageBus[] = [
  { id: "classic", name: "City Classic", topSpeed: 205, color: 0x0b6790, price: 0, description: "Reliable city bus · 2.5x arcade performance" },
  { id: "express", name: "Highway Express", topSpeed: 263, color: 0x16764e, price: 1200, description: "High-speed coach · 2.5x arcade performance" },
  { id: "deluxe", name: "Bangla Deluxe", topSpeed: 288, color: 0x9b342d, price: 2800, description: "Premium coach · highest top speed" }
];

export type DriverProgress = {
  coins: number;
  trips: number;
  xp: number;
  selectedBus: string;
  ownedBusIds: string[];
};

export const DEFAULT_PROGRESS: DriverProgress = {
  coins: 0,
  trips: 0,
  xp: 0,
  selectedBus: "classic",
  ownedBusIds: ["classic"]
};

export function loadProgress(): DriverProgress {
  if (typeof localStorage === "undefined") return DEFAULT_PROGRESS;
  try {
    const raw = JSON.parse(localStorage.getItem("dc-progress") || "{}") as Partial<DriverProgress>;
    const owned = Array.isArray(raw.ownedBusIds)
      ? raw.ownedBusIds.filter((id): id is string => GARAGE_BUSES.some((bus) => bus.id === id))
      : ["classic"];
    const selectedBus = GARAGE_BUSES.some((bus) => bus.id === raw.selectedBus) && owned.includes(raw.selectedBus as string)
      ? raw.selectedBus as string
      : "classic";
    return {
      coins: Math.max(0, Number(raw.coins) || 0),
      trips: Math.max(0, Number(raw.trips) || 0),
      xp: Math.max(0, Number(raw.xp) || 0),
      selectedBus,
      ownedBusIds: Array.from(new Set(["classic", ...owned]))
    };
  } catch {
    return { ...DEFAULT_PROGRESS, ownedBusIds: [...DEFAULT_PROGRESS.ownedBusIds] };
  }
}

export function saveProgress(value: DriverProgress) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem("dc-progress", JSON.stringify(value));
  } catch {
    // Progress remains in memory when browser storage is disabled or full.
  }
}

export function rewardForTrip(fare: number, distanceKm: number) {
  const coins = Math.max(10, Math.floor(fare + distanceKm * 3));
  const xp = Math.max(10, Math.floor(distanceKm * 12));
  return { coins, xp };
}