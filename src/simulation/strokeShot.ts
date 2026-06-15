import type { StrokeIntent } from "./strokeGesture.ts";
import {
  STROKE_PROFILES,
  strokeSidePowerMultiplier,
} from "./strokeProfiles.ts";
import type { StrokeSelection } from "./strokeProfiles.ts";
import type { Vec3 } from "./shuttlecock.ts";

type ReturnShotOptions = {
  forward: Vec3;
  right: Vec3;
  intent: StrokeIntent;
  qualityMultiplier: number;
  selection?: StrokeSelection;
};

type ServeShotOptions = {
  forward: Vec3;
  right: Vec3;
  intent: StrokeIntent;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const lerp = (start: number, end: number, amount: number) =>
  start + (end - start) * amount;

const DEFAULT_SELECTION: StrokeSelection = {
  type: "drive",
  side: "forehand",
  profile: STROKE_PROFILES.drive,
};

export function resolveStrokeSpin(
  intent: StrokeIntent,
  selection: StrokeSelection = DEFAULT_SELECTION,
) {
  return (
    intent.spin *
    lerp(7, 18, intent.power) *
    (1 - intent.overcharge * 0.2) *
    selection.profile.spinScale
  );
}

export function jumpShotSpeedMultiplier(jumpHeight: number) {
  return 1 + clamp(jumpHeight / 0.65, 0, 1) * 0.08;
}

export function resolveReturnVelocity({
  forward,
  right,
  intent,
  qualityMultiplier,
  selection = DEFAULT_SELECTION,
}: ReturnShotOptions): Vec3 {
  const profile = selection.profile;
  const horizontalLength = Math.max(Math.hypot(forward.x, forward.z), 0.001);
  const baseHorizontalX = forward.x / horizontalLength;
  const baseHorizontalZ = forward.z / horizontalLength;
  const overchargeControl = 1 - intent.overcharge * 0.35;
  const swipeStrength = intent.accuracy * overchargeControl;
  const depthInfluence = intent.vertical * swipeStrength;

  // Up/down swipe controls depth. A strong downward swipe can reduce forward
  // travel through zero and intentionally send the shuttle into the player's
  // own half. Side swipe is broad enough to miss either sideline deliberately.
  const gestureForwardScale =
    depthInfluence >= -0.82
      ? 1 + depthInfluence * (depthInfluence >= 0 ? 0.22 : 0.28)
      : lerp(0.12, -0.7, (-depthInfluence - 0.82) / 0.18);
  const profileForwardScale =
    selection.type === "clear"
      ? 0.745
      : selection.type === "drop"
        ? 0.86
        : selection.type === "lift"
          ? 0.91
          : selection.type === "smash"
            ? 1.02
            : 1;
  const forwardScale = gestureForwardScale * profileForwardScale;
  const lateralInfluence =
    intent.lateral * swipeStrength * profile.lateralInfluence;
  let horizontalX =
    baseHorizontalX * forwardScale + right.x * lateralInfluence;
  let horizontalZ =
    baseHorizontalZ * forwardScale + right.z * lateralInfluence;
  const aimedLength = Math.max(Math.hypot(horizontalX, horizontalZ), 0.001);
  horizontalX /= aimedLength;
  horizontalZ /= aimedLength;

  const verticalAim = clamp(
    profile.verticalAim +
      forward.y * 0.22 +
      depthInfluence * profile.verticalGestureInfluence +
      intent.overcharge * (selection.type === "smash" ? 0.04 : 0.12),
    profile.minVerticalAim,
    profile.maxVerticalAim,
  );
  const horizontalScale =
    Math.sqrt(1 - verticalAim * verticalAim) *
    clamp(aimedLength, 0.02, 1.4);
  const shotSpeed =
    (lerp(profile.speedMinMps, profile.speedMaxMps, intent.power) +
      intent.overcharge * profile.overchargeSpeedMps) *
    qualityMultiplier *
    strokeSidePowerMultiplier(selection.type, selection.side);

  return {
    x: horizontalX * horizontalScale * shotSpeed,
    y: verticalAim * shotSpeed,
    z: horizontalZ * horizontalScale * shotSpeed,
  };
}

export function resolveServeVelocity({
  forward,
  right,
  intent,
}: ServeShotOptions): Vec3 {
  const horizontalLength = Math.max(Math.hypot(forward.x, forward.z), 0.001);
  const baseHorizontalX = forward.x / horizontalLength;
  const baseHorizontalZ = forward.z / horizontalLength;
  const swipeStrength = intent.accuracy * (1 - intent.overcharge * 0.3);
  const lateralInfluence = intent.lateral * swipeStrength * 0.42;
  let horizontalX = baseHorizontalX + right.x * lateralInfluence;
  let horizontalZ = baseHorizontalZ + right.z * lateralInfluence;
  const aimedLength = Math.max(Math.hypot(horizontalX, horizontalZ), 0.001);
  horizontalX /= aimedLength;
  horizontalZ /= aimedLength;

  const speed = lerp(10.5, 14.5, intent.power) + intent.overcharge * 5.5;
  const verticalAim = clamp(
    0.36 +
      forward.y * 0.42 +
      intent.vertical * swipeStrength * 0.2 +
      intent.overcharge * 0.14,
    0.08,
    0.72,
  );
  const horizontalScale = Math.sqrt(1 - verticalAim * verticalAim);

  return {
    x: horizontalX * horizontalScale * speed,
    y: verticalAim * speed,
    z: horizontalZ * horizontalScale * speed,
  };
}
