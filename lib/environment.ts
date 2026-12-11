export type Weather = "CLEAR" | "RAIN" | "FOG";
export type TimeOfDay = "DAY" | "SUNSET" | "NIGHT";
export function environmentPalette(time: TimeOfDay, weather: Weather) {
  const palettes = {
    DAY: { sky: 0x9ac8df, fog: 0x9ac8df, ambient: 2.0, sun: 2.2 },
    SUNSET: { sky: 0xc98262, fog: 0xc98262, ambient: 1.25, sun: 1.5 },
    NIGHT: { sky: 0x101c31, fog: 0x101c31, ambient: 0.48, sun: 0.25 }
  };
  const base = palettes[time];
  return weather === "FOG" ? { ...base, fog: time === "NIGHT" ? 0x344052 : 0xb7c2c5, fogNear: 18, fogFar: 105 }
    : weather === "RAIN" ? { ...base, fogNear: 45, fogFar: 180 } : { ...base, fogNear: 75, fogFar: 260 };
}
