export type Vec3 = {
  x: number;
  y: number;
  z: number;
};

export type ShuttlePhase = "held" | "flight" | "landed" | "net";
export type ShuttleOutcome = "ready" | "in" | "out" | "net" | "in-play";
export type ContactQuality = "ideal" | "good" | "off-center";

export type ShuttleState = {
  position: Vec3;
  previousPosition: Vec3;
  velocity: Vec3;
  phase: ShuttlePhase;
  outcome: ShuttleOutcome;
  flightTime: number;
  contactCooldown: number;
  rallyId: number;
  lastContactQuality: ContactQuality | null;
  lastContactSpeedMps: number;
  spinRadPerSecond: number;
};

export type ShuttleEnvironment = {
  floorY: number;
  singlesHalfWidth: number;
  halfLength: number;
  netHeight: number;
  netBottom: number;
  netHalfWidth: number;
};

export type ShuttleEvent =
  | { type: "landed"; inBounds: boolean; position: Vec3 }
  | { type: "net"; position: Vec3 };

export const SHUTTLE_PHYSICS = {
  massKg: 0.005,
  frontalAreaM2: 0.003,
  aerodynamicLengthM: 6.5,
  gravityMps2: 9.80665,
  collisionRadiusM: 0.04,
  terminalSpeedMps: Math.sqrt(9.80665 * 6.5),
} as const;

export const STANDARD_SINGLES_ENVIRONMENT: ShuttleEnvironment = {
  floorY: 0.105,
  singlesHalfWidth: 5.18 / 2,
  halfLength: 13.4 / 2,
  netHeight: 1.524,
  netBottom: 0.76,
  netHalfWidth: 6.1 / 2,
};

function copy(target: Vec3, source: Vec3) {
  target.x = source.x;
  target.y = source.y;
  target.z = source.z;
}

function set(target: Vec3, x: number, y: number, z: number) {
  target.x = x;
  target.y = y;
  target.z = z;
}

export function createShuttleState(position: Vec3): ShuttleState {
  return {
    position: { ...position },
    previousPosition: { ...position },
    velocity: { x: 0, y: 0, z: 0 },
    phase: "held",
    outcome: "ready",
    flightTime: 0,
    contactCooldown: 0,
    rallyId: 0,
    lastContactQuality: null,
    lastContactSpeedMps: 0,
    spinRadPerSecond: 0,
  };
}

export function resetShuttle(state: ShuttleState, position: Vec3) {
  copy(state.position, position);
  copy(state.previousPosition, position);
  set(state.velocity, 0, 0, 0);
  state.phase = "held";
  state.outcome = "ready";
  state.flightTime = 0;
  state.contactCooldown = 0;
  state.rallyId += 1;
  state.lastContactQuality = null;
  state.lastContactSpeedMps = 0;
  state.spinRadPerSecond = 0;
}

export function holdShuttle(state: ShuttleState, position: Vec3) {
  copy(state.position, position);
  copy(state.previousPosition, position);
  set(state.velocity, 0, 0, 0);
}

export function launchShuttle(
  state: ShuttleState,
  position: Vec3,
  velocity: Vec3,
  quality: ContactQuality | null = null,
  spinRadPerSecond = 0,
) {
  copy(state.position, position);
  copy(state.previousPosition, position);
  copy(state.velocity, velocity);
  state.phase = "flight";
  state.outcome = "in-play";
  state.flightTime = 0;
  state.contactCooldown = 0.12;
  state.lastContactQuality = quality;
  state.lastContactSpeedMps = quality
    ? Math.hypot(velocity.x, velocity.y, velocity.z)
    : 0;
  state.spinRadPerSecond = spinRadPerSecond;
}

export function shuttleSpeed(state: ShuttleState) {
  return Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);
}

export function predictTimeToZ(
  position: Vec3,
  velocity: Vec3,
  planeZ: number,
  maxSeconds = 2.5,
  initialSpinRadPerSecond = 0,
) {
  const direction = Math.sign(planeZ - position.z);
  if (direction === 0 || Math.sign(velocity.z) !== direction) return null;

  const predictedPosition = { ...position };
  const predictedVelocity = { ...velocity };
  let predictedSpin = initialSpinRadPerSecond;
  const delta = 1 / 120;

  for (let elapsed = 0; elapsed <= maxSeconds; elapsed += delta) {
    const previousZ = predictedPosition.z;
    integrateShuttleFlight(
      predictedPosition,
      predictedVelocity,
      delta,
      SHUTTLE_PHYSICS.aerodynamicLengthM,
      predictedSpin,
    );
    predictedSpin *= Math.exp(-delta / 1.8);
    if (
      (direction > 0 && previousZ <= planeZ && predictedPosition.z >= planeZ) ||
      (direction < 0 && previousZ >= planeZ && predictedPosition.z <= planeZ)
    ) {
      const depth = predictedPosition.z - previousZ;
      const fraction = Math.abs(depth) < 1e-9 ? 1 : (planeZ - previousZ) / depth;
      return elapsed + delta * fraction;
    }
  }

  return null;
}

export function predictShuttlePosition(
  position: Vec3,
  velocity: Vec3,
  seconds: number,
  initialSpinRadPerSecond = 0,
) {
  const predictedPosition = { ...position };
  const predictedVelocity = { ...velocity };
  const fixedDelta = 1 / 120;
  let predictedSpin = initialSpinRadPerSecond;
  let remaining = Math.max(0, seconds);

  while (remaining > 1e-9) {
    const delta = Math.min(fixedDelta, remaining);
    integrateShuttleFlight(
      predictedPosition,
      predictedVelocity,
      delta,
      SHUTTLE_PHYSICS.aerodynamicLengthM,
      predictedSpin,
    );
    predictedSpin *= Math.exp(-delta / 1.8);
    remaining -= delta;
  }

  return predictedPosition;
}

export function isSinglesLandingInBounds(
  position: Vec3,
  environment: ShuttleEnvironment = STANDARD_SINGLES_ENVIRONMENT,
) {
  return (
    Math.abs(position.x) <= environment.singlesHalfWidth &&
    Math.abs(position.z) <= environment.halfLength
  );
}

export function integrateShuttleFlight(
  position: Vec3,
  velocity: Vec3,
  delta: number,
  aerodynamicLength = SHUTTLE_PHYSICS.aerodynamicLengthM,
  spinRadPerSecond = 0,
) {
  const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
  const drag = speed / aerodynamicLength;
  const spinCurve = spinRadPerSecond * 0.0055;
  const accelerationX = -drag * velocity.x - velocity.z * spinCurve;
  const accelerationY = -SHUTTLE_PHYSICS.gravityMps2 - drag * velocity.y;
  const accelerationZ = -drag * velocity.z + velocity.x * spinCurve;

  const midpointVelocityX = velocity.x + accelerationX * delta * 0.5;
  const midpointVelocityY = velocity.y + accelerationY * delta * 0.5;
  const midpointVelocityZ = velocity.z + accelerationZ * delta * 0.5;
  const midpointSpeed = Math.hypot(
    midpointVelocityX,
    midpointVelocityY,
    midpointVelocityZ,
  );
  const midpointDrag = midpointSpeed / aerodynamicLength;
  const midpointAccelerationX =
    -midpointDrag * midpointVelocityX - midpointVelocityZ * spinCurve;
  const midpointAccelerationZ =
    -midpointDrag * midpointVelocityZ + midpointVelocityX * spinCurve;

  position.x += midpointVelocityX * delta;
  position.y += midpointVelocityY * delta;
  position.z += midpointVelocityZ * delta;
  velocity.x += midpointAccelerationX * delta;
  velocity.y +=
    (-SHUTTLE_PHYSICS.gravityMps2 - midpointDrag * midpointVelocityY) * delta;
  velocity.z += midpointAccelerationZ * delta;
}

function segmentPlaneIntersection(previous: Vec3, current: Vec3, planeZ: number) {
  const depth = current.z - previous.z;
  if (Math.abs(depth) < 1e-9) return null;
  const t = (planeZ - previous.z) / depth;
  if (t < 0 || t > 1) return null;
  return {
    t,
    x: previous.x + (current.x - previous.x) * t,
    y: previous.y + (current.y - previous.y) * t,
    z: planeZ,
  };
}

function settle(state: ShuttleState, position: Vec3, phase: "landed" | "net") {
  copy(state.position, position);
  set(state.velocity, 0, 0, 0);
  state.phase = phase;
  state.contactCooldown = 0;
  state.spinRadPerSecond = 0;
}

export function stepShuttle(
  state: ShuttleState,
  delta: number,
  environment: ShuttleEnvironment = STANDARD_SINGLES_ENVIRONMENT,
): ShuttleEvent | null {
  state.contactCooldown = Math.max(0, state.contactCooldown - delta);
  if (state.phase !== "flight") return null;

  copy(state.previousPosition, state.position);
  integrateShuttleFlight(
    state.position,
    state.velocity,
    delta,
    SHUTTLE_PHYSICS.aerodynamicLengthM,
    state.spinRadPerSecond,
  );
  state.spinRadPerSecond *= Math.exp(-delta / 1.8);
  state.flightTime += delta;

  const netIntersection = segmentPlaneIntersection(
    state.previousPosition,
    state.position,
    0,
  );
  if (
    netIntersection &&
    Math.abs(netIntersection.x) <= environment.netHalfWidth &&
    netIntersection.y - SHUTTLE_PHYSICS.collisionRadiusM <= environment.netHeight &&
    netIntersection.y + SHUTTLE_PHYSICS.collisionRadiusM >= environment.netBottom
  ) {
    settle(state, netIntersection, "net");
    state.outcome = "net";
    return { type: "net", position: { ...netIntersection } };
  }

  if (
    state.previousPosition.y > environment.floorY &&
    state.position.y <= environment.floorY
  ) {
    const heightDelta = state.position.y - state.previousPosition.y;
    const t =
      Math.abs(heightDelta) < 1e-9
        ? 1
        : (environment.floorY - state.previousPosition.y) / heightDelta;
    const landing = {
      x: state.previousPosition.x + (state.position.x - state.previousPosition.x) * t,
      y: environment.floorY,
      z: state.previousPosition.z + (state.position.z - state.previousPosition.z) * t,
    };
    const inBounds = isSinglesLandingInBounds(landing, environment);
    settle(state, landing, "landed");
    state.outcome = inBounds ? "in" : "out";
    return { type: "landed", inBounds, position: { ...landing } };
  }

  return null;
}

export function sweptSphereContact(
  shuttlePrevious: Vec3,
  shuttleCurrent: Vec3,
  racketPrevious: Vec3,
  racketCurrent: Vec3,
  combinedRadius: number,
) {
  const relativeStartX = shuttlePrevious.x - racketPrevious.x;
  const relativeStartY = shuttlePrevious.y - racketPrevious.y;
  const relativeStartZ = shuttlePrevious.z - racketPrevious.z;
  const relativeDeltaX =
    shuttleCurrent.x - shuttlePrevious.x - (racketCurrent.x - racketPrevious.x);
  const relativeDeltaY =
    shuttleCurrent.y - shuttlePrevious.y - (racketCurrent.y - racketPrevious.y);
  const relativeDeltaZ =
    shuttleCurrent.z - shuttlePrevious.z - (racketCurrent.z - racketPrevious.z);
  const relativeLengthSquared =
    relativeDeltaX * relativeDeltaX +
    relativeDeltaY * relativeDeltaY +
    relativeDeltaZ * relativeDeltaZ;

  const closestT =
    relativeLengthSquared < 1e-12
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            -(
              relativeStartX * relativeDeltaX +
              relativeStartY * relativeDeltaY +
              relativeStartZ * relativeDeltaZ
            ) / relativeLengthSquared,
          ),
        );
  const closestX = relativeStartX + relativeDeltaX * closestT;
  const closestY = relativeStartY + relativeDeltaY * closestT;
  const closestZ = relativeStartZ + relativeDeltaZ * closestT;
  const distanceSquared =
    closestX * closestX + closestY * closestY + closestZ * closestZ;

  return {
    hit: distanceSquared <= combinedRadius * combinedRadius,
    time: closestT,
    distance: Math.sqrt(distanceSquared),
  };
}
