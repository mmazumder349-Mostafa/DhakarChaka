export type Weather = "CLEAR" | "RAIN" | "FOG";
export type TimeOfDay = "DAY" | "SUNSET" | "NIGHT";

export type EnvironmentPalette = {
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  ambient: number;
  sun: number;
  road: number;
  roadRoughness: number;
  roadMetalness: number;
};

const TIME_PALETTES: Record<TimeOfDay, Omit<EnvironmentPalette, "fogNear" | "fogFar" | "road" | "roadRoughness" | "roadMetalness">> = {
  DAY: { sky: 0x9ac8df, fog: 0x9ac8df, ambient: 1.8, sun: 1.8 },
  SUNSET: { sky: 0xc98262, fog: 0xc98262, ambient: 1.2, sun: 1.35 },
  NIGHT: { sky: 0x101c31, fog: 0x101c31, ambient: 0.62, sun: 0.22 }
};

export function environmentPalette(time: TimeOfDay, weather: Weather): EnvironmentPalette {
  const base = TIME_PALETTES[time];
  const fog = weather === "FOG" ? (time === "NIGHT" ? 0x344052 : 0xb7c2c5) : base.fog;
  const ranges = weather === "FOG"
    ? { fogNear: 12, fogFar: 82 }
    : weather === "RAIN"
      ? { fogNear: 35, fogFar: 145 }
      : { fogNear: 75, fogFar: 260 };

  return {
    ...base,
    ...ranges,
    fog,
    road: weather === "RAIN" ? 0x26343a : 0x343b40,
    roadRoughness: weather === "RAIN" ? 0.28 : 0.94,
    roadMetalness: weather === "RAIN" ? 0.18 : 0.02
  };
}