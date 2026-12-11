export type GarageBus = { id: string; name: string; topSpeed: number; color: number; price: number };
export const GARAGE_BUSES: GarageBus[] = [
 { id:"classic", name:"City Classic", topSpeed:82, color:0x0b6790, price:0 },
 { id:"express", name:"Highway Express", topSpeed:105, color:0x16764e, price:1200 },
 { id:"deluxe", name:"Bangla Deluxe", topSpeed:115, color:0x9b342d, price:2800 }
];
export type DriverProgress = { coins:number; trips:number; xp:number; selectedBus:string };
export const DEFAULT_PROGRESS: DriverProgress = { coins:0, trips:0, xp:0, selectedBus:"classic" };
export function loadProgress(): DriverProgress {
  if (typeof localStorage === "undefined") return DEFAULT_PROGRESS;
  try { return { ...DEFAULT_PROGRESS, ...JSON.parse(localStorage.getItem("dc-progress") || "{}") }; }
  catch { return DEFAULT_PROGRESS; }
}
export function saveProgress(value: DriverProgress) {
  if (typeof localStorage !== "undefined") localStorage.setItem("dc-progress", JSON.stringify(value));
}
