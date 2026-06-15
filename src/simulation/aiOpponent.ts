import {
  SHUTTLE_PHYSICS,
  integrateShuttleFlight,
} from "./shuttlecock.ts";
import type { Vec3 } from "./shuttlecock.ts";
import { DEFAULT_STROKE_INTENT } from "./strokeGesture.ts";
import type { StrokeIntent } from "./strokeGesture.ts";
import {
  STROKE_PROFILES,
} from "./strokeProfiles.ts";
import type {
  StrokeSelection,
  StrokeType,
} from "./strokeProfiles.ts";
import { resolveReturnVelocity } from "./strokeShot.ts";

export type OpponentDifficulty = "Rookie" | "Pro" | "Elite";
export type OpponentPhase =
  | "home"
  | "reacting"
  | "tracking"
  | "swinging"
  | "recovering";

export type OpponentDifficultyProfile = {
  reactionSeconds: number;
  maxSpeedMps: number;
  accelerationMps2: number;
  predictionErrorM: number;
  timingErrorSeconds: number;
  shotError: number;
  qualityMultiplier: number;
};

export type OpponentIntercept = {
  position: Vec3;
  bodyTarget: Vec3;
  seconds: number;
  reachable: boolean;
};

export type OpponentShotDecision = {
  selection: StrokeSelection;
  intent: StrokeIntent;
  velocity: Vec3;
  targetX: number;
};

export const OPPONENT_DIFFICULTY: Record<
  OpponentDifficulty,
  OpponentDifficultyProfile
> = {
  Rookie: {
    reactionSeconds: 0.34,
    maxSpeedMps: 4.05,
    accelerationMps2: 10.5,
    predictionErrorM: 0.3,
    timingErrorSeconds: 0.055,
    shotError: 0.2,
    qualityMultiplier: 0.84,
  },
  Pro: {
    reactionSeconds: 0.22,
    maxSpeedMps: 4.55,
    accelerationMps2: 14,
    predictionErrorM: 0.14,
    timingErrorSeconds: 0.025,
    shotError: 0.1,
    qualityMultiplier: 0.93,
  },
  Elite: {
    reactionSeconds: 0.13,
    maxSpeedMps: 5,
    accelerationMps2: 17.5,
    predictionErrorM: 0.055,
    timingErrorSeconds: 0.01,
    shotError: 0.035,
    qualityMultiplier: 0.985,
  },
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const hash01 = (seed: number) => {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
};

const signedHash = (seed: number) => hash01(seed) * 2 - 1;

function accelerationLimitedDistance(
  seconds: number,
  maxSpeedMps: number,
  accelerationMps2: number,
) {
  const accelerationSeconds = maxSpeedMps / accelerationMps2;
  if (seconds <= accelerationSeconds) {
    return 0.5 * accelerationMps2 * seconds * seconds;
  }
  const accelerationDistance =
    0.5 * accelerationMps2 * accelerationSeconds * accelerationSeconds;
  return (
    accelerationDistance +
    maxSpeedMps * (seconds - accelerationSeconds)
  );
}

export function predictOpponentIntercept({
  shuttlePosition,
  shuttleVelocity,
  shuttleSpin,
  opponentPosition,
  difficulty,
  sequence,
}: {
  shuttlePosition: Vec3;
  shuttleVelocity: Vec3;
  shuttleSpin: number;
  opponentPosition: Vec3;
  difficulty: OpponentDifficulty;
  sequence: number;
}): OpponentIntercept | null {
  if (shuttleVelocity.z >= 0) return null;

  const profile = OPPONENT_DIFFICULTY[difficulty];
  const position = { ...shuttlePosition };
  const velocity = { ...shuttleVelocity };
  const delta = 1 / 120;
  let spin = shuttleSpin;

  for (let elapsed = delta; elapsed <= 2.6; elapsed += delta) {
    integrateShuttleFlight(
      position,
      velocity,
      delta,
      SHUTTLE_PHYSICS.aerodynamicLengthM,
      spin,
    );
    spin *= Math.exp(-delta / 1.8);
    if (position.y <= 0.105 || position.z < -6.75) break;
    if (
      elapsed < profile.reactionSeconds ||
      position.z > -0.72 ||
      position.z < -6.25 ||
      position.y < 0.68 ||
      position.y > 2.92
    ) {
      continue;
    }

    const bodyTarget = {
      x: clamp(position.x, -2.28, 2.28),
      y: 0,
      z: clamp(position.z - 0.72, -6.08, -1.05),
    };
    const distance = Math.hypot(
      bodyTarget.x - opponentPosition.x,
      bodyTarget.z - opponentPosition.z,
    );
    const movementSeconds = Math.max(0, elapsed - profile.reactionSeconds);
    const movementReach =
      accelerationLimitedDistance(
        movementSeconds,
        profile.maxSpeedMps,
        profile.accelerationMps2,
      ) * 0.86;
    if (distance > movementReach) continue;

    const errorScale = profile.predictionErrorM;
    const contactPosition = {
      x: position.x + signedHash(sequence * 5 + 1) * errorScale,
      y:
        position.y +
        signedHash(sequence * 5 + 2) * errorScale * 0.42,
      z:
        position.z +
        signedHash(sequence * 5 + 3) * errorScale * 0.38,
    };
    return {
      position: contactPosition,
      bodyTarget,
      seconds:
        elapsed +
        signedHash(sequence * 5 + 4) * profile.timingErrorSeconds,
      reachable: true,
    };
  }

  return null;
}

export function stepOpponentMovement({
  position,
  velocity,
  target,
  difficulty,
  recoveryScale,
  delta,
}: {
  position: Vec3;
  velocity: Vec3;
  target: Vec3;
  difficulty: OpponentDifficulty;
  recoveryScale: number;
  delta: number;
}) {
  const profile = OPPONENT_DIFFICULTY[difficulty];
  const dx = target.x - position.x;
  const dz = target.z - position.z;
  const distance = Math.hypot(dx, dz);
  const maxSpeed = profile.maxSpeedMps * recoveryScale;
  const targetVelocityX = distance > 0.035 ? (dx / distance) * maxSpeed : 0;
  const targetVelocityZ = distance > 0.035 ? (dz / distance) * maxSpeed : 0;
  const blend =
    1 - Math.exp(-profile.accelerationMps2 * delta / Math.max(maxSpeed, 0.1));
  velocity.x += (targetVelocityX - velocity.x) * blend;
  velocity.z += (targetVelocityZ - velocity.z) * blend;
  position.x = clamp(position.x + velocity.x * delta, -2.38, 2.38);
  position.z = clamp(position.z + velocity.z * delta, -6.18, -0.92);
}

function selectShotType(
  contactHeight: number,
  playerPosition: Vec3,
  sequence: number,
): StrokeType {
  const tacticalRoll = hash01(sequence * 7 + 11);
  if (contactHeight < 1.14) return "lift";
  if (contactHeight > 2.08 && tacticalRoll > 0.64) return "smash";
  if (playerPosition.z > 4.55 && tacticalRoll > 0.36) return "drop";
  if (contactHeight > 1.92 && tacticalRoll < 0.34) return "clear";
  return tacticalRoll > 0.76 ? "drop" : "drive";
}

export function chooseOpponentShot({
  difficulty,
  contactPosition,
  opponentPosition,
  playerPosition,
  sequence,
}: {
  difficulty: OpponentDifficulty;
  contactPosition: Vec3;
  opponentPosition: Vec3;
  playerPosition: Vec3;
  sequence: number;
}): OpponentShotDecision {
  const profile = OPPONENT_DIFFICULTY[difficulty];
  const type = selectShotType(contactPosition.y, playerPosition, sequence);
  const localContactLateral = opponentPosition.x - contactPosition.x;
  const side = localContactLateral < -0.14 ? "backhand" : "forehand";
  const selection: StrokeSelection = {
    type,
    side,
    profile: STROKE_PROFILES[type],
  };
  const targetBase = playerPosition.x >= 0 ? -1.72 : 1.72;
  const targetError =
    signedHash(sequence * 7 + 17) * profile.shotError * 2.4;
  const targetX = clamp(targetBase + targetError, -2.35, 2.35);
  const lateral = clamp(
    -(targetX - contactPosition.x) / 3.2,
    -0.92,
    0.92,
  );
  const vertical =
    type === "clear" || type === "lift"
      ? 0.64
      : type === "smash"
        ? -0.58
        : type === "drop"
          ? clamp((Math.abs(contactPosition.z) - 2) * 0.56, -0.18, 1)
          : 0;
  const powerBase =
    type === "drop"
      ? 0.48
      : type === "smash"
        ? 0.92
        : type === "clear"
          ? 0.84
          : type === "lift"
            ? 0.42 +
              clamp((Math.abs(contactPosition.z) - 1.5) / 4, 0, 1) * 0.3
          : 0.74;
  const intent: StrokeIntent = {
    ...DEFAULT_STROKE_INTENT,
    power: clamp(
      powerBase + signedHash(sequence * 7 + 19) * profile.shotError * 0.3,
      0.35,
      0.96,
    ),
    lateral,
    vertical,
    spin: lateral * 0.45,
    accuracy: 0.82,
    dragDistance: 82,
    holdSeconds: 0.42,
  };
  const velocity = resolveReturnVelocity({
    forward: { x: 0, y: 0, z: 1 },
    right: { x: -1, y: 0, z: 0 },
    intent,
    qualityMultiplier: profile.qualityMultiplier,
    selection,
  });
  return {
    selection,
    intent,
    velocity,
    targetX,
  };
}
