import type { AimAssistMode } from "../settings/playerSettings.ts";
import type { StrokeIntent } from "./strokeGesture.ts";
import type { StrokeSelection } from "./strokeProfiles.ts";
import type { Vec3 } from "./shuttlecock.ts";

type ContactAssistOptions = {
  mode: AimAssistMode;
  selection: StrokeSelection;
  progress: number;
  target: Vec3;
  shuttle: Vec3;
  right: Vec3;
  forward: Vec3;
};

type PlacementAssistOptions = {
  mode: AimAssistMode;
  selection: StrokeSelection;
  intent: StrokeIntent;
  contactPosition: Vec3;
  velocity: Vec3;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const contactAssistLimits: Record<
  AimAssistMode,
  {
    contactRadius: number;
    lateralM: number;
    verticalM: number;
    depthM: number;
    backhandLateralBonusM: number;
    backhandRadiusBonusM: number;
  }
> = {
  Off: {
    contactRadius: 0,
    lateralM: 0,
    verticalM: 0,
    depthM: 0,
    backhandLateralBonusM: 0,
    backhandRadiusBonusM: 0,
  },
  Light: {
    contactRadius: 0.06,
    lateralM: 0.15,
    verticalM: 0.09,
    depthM: 0.1,
    backhandLateralBonusM: 0.09,
    backhandRadiusBonusM: 0.018,
  },
  Standard: {
    contactRadius: 0.125,
    lateralM: 0.25,
    verticalM: 0.16,
    depthM: 0.18,
    backhandLateralBonusM: 0.14,
    backhandRadiusBonusM: 0.035,
  },
};

export function contactRadiusForStroke(
  mode: AimAssistMode,
  selection: StrokeSelection,
) {
  const limits = contactAssistLimits[mode];
  return (
    limits.contactRadius +
    (selection.side === "backhand" ? limits.backhandRadiusBonusM : 0)
  );
}

export function resolveContactAssistance({
  mode,
  selection,
  progress,
  target,
  shuttle,
  right,
  forward,
}: ContactAssistOptions) {
  const limits = contactAssistLimits[mode];
  if (mode === "Off") {
    return {
      position: { ...target },
      active: false,
      correctionM: 0,
    };
  }

  const difference = {
    x: shuttle.x - target.x,
    y: shuttle.y - target.y,
    z: shuttle.z - target.z,
  };
  const lateralDifference =
    difference.x * right.x + difference.y * right.y + difference.z * right.z;
  const horizontalForwardLength = Math.max(
    0.001,
    Math.hypot(forward.x, forward.z),
  );
  const horizontalForwardX = forward.x / horizontalForwardLength;
  const horizontalForwardZ = forward.z / horizontalForwardLength;
  const depthDifference =
    difference.x * horizontalForwardX +
    difference.z * horizontalForwardZ;
  const verticalDifference = difference.y;
  const backhandOutwardCorrection =
    selection.side === "backhand" && lateralDifference < 0
      ? limits.backhandLateralBonusM
      : 0;
  const contactWeight = Math.sin(
    Math.min(1, progress / 0.62) * Math.PI * 0.5,
  );
  const lateralCorrection =
    clamp(
      lateralDifference,
      -(limits.lateralM + backhandOutwardCorrection),
      limits.lateralM,
    ) * contactWeight;
  const verticalCorrection =
    clamp(verticalDifference, -limits.verticalM, limits.verticalM) *
    contactWeight;
  const depthCorrection =
    clamp(depthDifference, -limits.depthM, limits.depthM) * contactWeight;

  const position = {
    x:
      target.x +
      right.x * lateralCorrection +
      horizontalForwardX * depthCorrection,
    y:
      target.y +
      right.y * lateralCorrection +
      verticalCorrection,
    z:
      target.z +
      right.z * lateralCorrection +
      horizontalForwardZ * depthCorrection,
  };
  const correctionM = Math.hypot(
    position.x - target.x,
    position.y - target.y,
    position.z - target.z,
  );

  return {
    position,
    active: correctionM > 0.015,
    correctionM,
  };
}

export function resolvePlacementAssistance({
  mode,
  selection,
  intent,
  contactPosition,
  velocity,
}: PlacementAssistOptions): Vec3 {
  if (mode === "Off") return { ...velocity };

  // Confidence represents whether the movement was a deliberate swipe. Use it
  // as the authority cutoff so a clear diagonal or side swipe is never steered
  // back toward the safe target just because one axis was comparatively small.
  const deliberateSwipe = intent.accuracy >= 0.58;
  if (deliberateSwipe || intent.overcharge > 0.12) return { ...velocity };

  const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
  if (horizontalSpeed < 0.001 || velocity.z >= 0) return { ...velocity };

  const target = {
    x: clamp(-contactPosition.x * 0.24, -0.8, 0.8),
    z:
      selection.type === "drop"
        ? -1.75
        : selection.type === "drive" || selection.type === "smash"
          ? -5
          : -5.8,
  };
  const desiredX = target.x - contactPosition.x;
  const desiredZ = target.z - contactPosition.z;
  const desiredLength = Math.max(0.001, Math.hypot(desiredX, desiredZ));
  const desiredDirectionX = desiredX / desiredLength;
  const desiredDirectionZ = desiredZ / desiredLength;
  const baseBlend = mode === "Standard" ? 0.12 : 0.06;
  const backhandBonus =
    selection.side === "backhand"
      ? mode === "Standard"
        ? 0.08
        : 0.04
      : 0;
  const confidenceFade = 1 - intent.accuracy / 0.58;
  const blend = (baseBlend + backhandBonus) * confidenceFade;
  let directionX = velocity.x / horizontalSpeed;
  let directionZ = velocity.z / horizontalSpeed;
  directionX += (desiredDirectionX - directionX) * blend;
  directionZ += (desiredDirectionZ - directionZ) * blend;
  const directionLength = Math.max(
    0.001,
    Math.hypot(directionX, directionZ),
  );

  return {
    x: (directionX / directionLength) * horizontalSpeed,
    y: velocity.y,
    z: (directionZ / directionLength) * horizontalSpeed,
  };
}
