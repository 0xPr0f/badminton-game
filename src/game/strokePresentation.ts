import { STROKE_PROFILES } from "../simulation/strokeProfiles";
import type { StrokeSelection, StrokeType } from "../simulation/strokeProfiles";

export type StrokePose = {
  positionX: number;
  positionY: number;
  positionZ: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  contactSweep: number;
  contactLift: number;
};

const IDLE_STROKE_POSE: StrokePose = {
  positionX: 0,
  positionY: 0,
  positionZ: 0,
  rotationX: 0,
  rotationY: 0,
  rotationZ: 0,
  contactSweep: 0,
  contactLift: 0,
};

const lerp = (start: number, end: number, amount: number) =>
  start + (end - start) * amount;

type StrokePoseTarget = Pick<
  StrokePose,
  | "positionX"
  | "positionY"
  | "positionZ"
  | "rotationX"
  | "rotationY"
  | "rotationZ"
>;

const POSE_TARGETS: Record<StrokeType, StrokePoseTarget> = {
  clear: {
    positionX: -0.24,
    positionY: 0.32,
    positionZ: -0.27,
    rotationX: -1.02,
    rotationY: -0.58,
    rotationZ: 1.62,
  },
  drop: {
    positionX: -0.17,
    positionY: 0.25,
    positionZ: -0.19,
    rotationX: -0.68,
    rotationY: -0.4,
    rotationZ: 1.16,
  },
  drive: {
    positionX: -0.22,
    positionY: 0.06,
    positionZ: -0.32,
    rotationX: -0.72,
    rotationY: -0.68,
    rotationZ: 1.5,
  },
  lift: {
    positionX: -0.16,
    positionY: -0.08,
    positionZ: -0.24,
    rotationX: -0.54,
    rotationY: -0.42,
    rotationZ: 1.24,
  },
  smash: {
    positionX: -0.31,
    positionY: 0.38,
    positionZ: -0.4,
    rotationX: -1.22,
    rotationY: -0.72,
    rotationZ: 1.88,
  },
};

const DEFAULT_SELECTION: StrokeSelection = {
  type: "drive",
  side: "forehand",
  profile: STROKE_PROFILES.drive,
};

export function evaluateStrokePose(
  progress: number,
  active: boolean,
  selection: StrokeSelection = DEFAULT_SELECTION,
): StrokePose {
  if (!active) return IDLE_STROKE_POSE;

  const target = POSE_TARGETS[selection.type];
  const backhand = selection.side === "backhand";
  const targetX = backhand ? -0.84 - target.positionX * 0.18 : target.positionX;
  const targetRotationY = backhand ? -target.rotationY * 0.72 : target.rotationY;
  const targetRotationZ = backhand ? -target.rotationZ * 0.7 : target.rotationZ;
  const contactPoint = 0.52;
  if (progress <= contactPoint) {
    const normalized = progress / contactPoint;
    const accelerated = normalized * normalized * (3 - 2 * normalized);
    const lift = Math.sin(normalized * Math.PI * 0.82);
    return {
      positionX: targetX * accelerated,
      positionY: target.positionY * lift,
      positionZ: target.positionZ * lift,
      rotationX: target.rotationX * accelerated,
      rotationY: targetRotationY * lift,
      rotationZ: targetRotationZ * accelerated,
      contactSweep: accelerated,
      contactLift: lift,
    };
  }

  const recovery = (progress - contactPoint) / (1 - contactPoint);
  const easedRecovery = 1 - Math.pow(1 - recovery, 3);
  const followThrough = Math.sin(recovery * Math.PI);
  return {
    positionX:
      lerp(targetX, 0, easedRecovery) -
      followThrough * (backhand ? -0.05 : 0.07),
    positionY: lerp(target.positionY, 0, easedRecovery) + followThrough * 0.04,
    positionZ: lerp(target.positionZ, 0, easedRecovery),
    rotationX: lerp(target.rotationX, 0, easedRecovery) - followThrough * 0.2,
    rotationY: lerp(targetRotationY, 0, easedRecovery) -
      followThrough * (backhand ? -0.14 : 0.18),
    rotationZ: lerp(targetRotationZ, 0, easedRecovery) +
      followThrough * (backhand ? -0.22 : 0.28),
    contactSweep: lerp(1, 0.35, easedRecovery),
    contactLift: lerp(0.96, 0, easedRecovery),
  };
}
