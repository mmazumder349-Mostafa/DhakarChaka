export type VehicleState = {
  speedKmh: number;
  steering: number;
  lateralPosition: number;
  engineRpm: number;
  gear: number;
  damage: number;
};

export type DriverInput = {
  throttle: boolean;
  brake: boolean;
  steer: number;
};

export type PhysicsResult = VehicleState & { collided: boolean };

// Lightweight arcade-simulation physics: tuned for keyboard play, not a substitute
// for a full tyre/suspension simulation.
export function stepBusPhysics(state: VehicleState, input: DriverInput, dt: number): PhysicsResult {
  const mass = 11800;
  const maxEngineForce = 18500;
  const serviceBrakeForce = 39000;
  const rollingResistance = 850;
  const aeroDrag = 0.72 * state.speedKmh * state.speedKmh;
  const speedMs = state.speedKmh / 3.6;
  const engineForce = input.throttle && state.speedKmh < 105 ? maxEngineForce * Math.max(0.25, 1 - state.speedKmh / 145) : 0;
  const brakeForce = input.brake ? serviceBrakeForce : 0;
  const resistance = rollingResistance + aeroDrag;
  const acceleration = (engineForce - brakeForce - resistance) / mass;
  const nextSpeed = Math.max(0, Math.min(105, speedMs + acceleration * dt)) * 3.6;

  // Steering becomes less sensitive at highway speed; body inertia smooths input.
  const speedFactor = 1 - Math.min(state.speedKmh / 150, 0.68);
  const targetSteer = input.steer * speedFactor;
  const steering = state.steering + (targetSteer - state.steering) * Math.min(1, dt * 3.4);
  const turnRate = steering * (0.95 + nextSpeed / 100) * dt;
  const lateralPosition = Math.max(-5.25, Math.min(5.25, state.lateralPosition + turnRate * (0.85 + nextSpeed / 45)));

  const gear = nextSpeed < 1 ? 0 : nextSpeed < 18 ? 1 : nextSpeed < 34 ? 2 : nextSpeed < 52 ? 3 : nextSpeed < 72 ? 4 : 5;
  const rpm = nextSpeed < 1 ? 650 : Math.min(2400, 850 + (nextSpeed % 18) * 48 + gear * 120);
  const offRoad = Math.abs(lateralPosition) > 4.65;
  return {
    speedKmh: nextSpeed,
    steering,
    lateralPosition,
    engineRpm: rpm,
    gear,
    damage: Math.min(100, state.damage + (offRoad ? dt * Math.max(0, nextSpeed - 12) * 0.018 : 0)),
    collided: offRoad
  };
}
