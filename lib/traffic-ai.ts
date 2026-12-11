export type TrafficVehicle = { x: number; z: number; speed: number; lane: -1 | 1; changing: number };

// Small deterministic traffic brain: follow slower traffic, attempt a lane change,
// then return to its cruising lane. Collision checks are kept deliberately cheap.
export function updateTraffic(vehicle: TrafficVehicle, dt: number, playerSpeed: number): TrafficVehicle {
  const targetCruise = 24 + (Math.abs(vehicle.z) % 19);
  const closing = vehicle.z > -24 && vehicle.z < 5 && Math.abs(vehicle.x) < 2.6;
  let changing = vehicle.changing;
  let lane = vehicle.lane;
  if (closing && changing === 0) changing = vehicle.lane === -1 ? 1 : -1;
  if (changing !== 0) {
    const targetX = changing * 5.1;
    vehicle.x += (targetX - vehicle.x) * Math.min(1, dt * 1.5);
    if (Math.abs(vehicle.x - targetX) < 0.2) { lane = changing as -1 | 1; changing = 0; }
  } else {
    vehicle.x += (lane * 5.1 - vehicle.x) * Math.min(1, dt * 0.45);
  }
  const speed = Math.max(10, Math.min(targetCruise, vehicle.speed + (targetCruise - vehicle.speed) * dt * 0.35));
  return { ...vehicle, speed, lane, changing, z: vehicle.z + (playerSpeed - speed) * dt * 0.19 };
}

export function hasPlayerCollision(playerX: number, vehicle: TrafficVehicle): boolean {
  return Math.abs(playerX - vehicle.x) < 2.05 && vehicle.z > 1.2 && vehicle.z < 8.2;
}
