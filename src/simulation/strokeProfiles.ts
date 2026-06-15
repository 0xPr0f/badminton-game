import type { StrokeIntent } from "./strokeGesture.ts";

export type StrokeType = "clear" | "drop" | "drive" | "lift" | "smash";
export type StrokeSide = "forehand" | "backhand";

export type StrokeProfile = {
  type: StrokeType;
  label: string;
  speedMinMps: number;
  speedMaxMps: number;
  overchargeSpeedMps: number;
  verticalAim: number;
  verticalGestureInfluence: number;
  minVerticalAim: number;
  maxVerticalAim: number;
  lateralInfluence: number;
  recoverySeconds: number;
  movementScale: number;
  spinScale: number;
};

export type StrokeSelection = {
  type: StrokeType;
  side: StrokeSide;
  profile: StrokeProfile;
};

export type StrokeSelectionContext = {
  intent: StrokeIntent;
  relativeContactHeightM: number;
  contactLateralM: number;
  cameraPitch: number;
  airborne: boolean;
};

export const STROKE_PROFILES: Record<StrokeType, StrokeProfile> = {
  clear: {
    type: "clear",
    label: "Clear",
    speedMinMps: 19,
    speedMaxMps: 27.5,
    overchargeSpeedMps: 10,
    verticalAim: 0.58,
    verticalGestureInfluence: 0.13,
    minVerticalAim: 0.38,
    maxVerticalAim: 0.78,
    lateralInfluence: 0.68,
    recoverySeconds: 0.56,
    movementScale: 0.52,
    spinScale: 0.8,
  },
  drop: {
    type: "drop",
    label: "Drop",
    speedMinMps: 9.5,
    speedMaxMps: 15.5,
    overchargeSpeedMps: 7,
    verticalAim: 0.16,
    verticalGestureInfluence: 0.1,
    minVerticalAim: -0.04,
    maxVerticalAim: 0.32,
    lateralInfluence: 0.82,
    recoverySeconds: 0.34,
    movementScale: 0.74,
    spinScale: 1.2,
  },
  drive: {
    type: "drive",
    label: "Drive",
    speedMinMps: 17,
    speedMaxMps: 28,
    overchargeSpeedMps: 13,
    verticalAim: 0.12,
    verticalGestureInfluence: 0.12,
    minVerticalAim: -0.08,
    maxVerticalAim: 0.34,
    lateralInfluence: 0.82,
    recoverySeconds: 0.4,
    movementScale: 0.64,
    spinScale: 1,
  },
  lift: {
    type: "lift",
    label: "Lift",
    speedMinMps: 15,
    speedMaxMps: 23.5,
    overchargeSpeedMps: 10,
    verticalAim: 0.68,
    verticalGestureInfluence: 0.1,
    minVerticalAim: 0.5,
    maxVerticalAim: 0.84,
    lateralInfluence: 0.62,
    recoverySeconds: 0.5,
    movementScale: 0.58,
    spinScale: 0.72,
  },
  smash: {
    type: "smash",
    label: "Smash",
    speedMinMps: 28,
    speedMaxMps: 38,
    overchargeSpeedMps: 15,
    verticalAim: 0.03,
    verticalGestureInfluence: 0.08,
    minVerticalAim: -0.14,
    maxVerticalAim: 0.12,
    lateralInfluence: 0.66,
    recoverySeconds: 0.72,
    movementScale: 0.38,
    spinScale: 0.62,
  },
};

export function selectStroke({
  intent,
  relativeContactHeightM,
  contactLateralM,
  cameraPitch,
  airborne,
}: StrokeSelectionContext): StrokeSelection {
  const side: StrokeSide = contactLateralM < -0.14 ? "backhand" : "forehand";
  const overheadContact = relativeContactHeightM > 0.2 || airborne;
  const lowContact = relativeContactHeightM < -0.42;
  let type: StrokeType;

  if (lowContact) {
    type = intent.vertical > 0.08 || intent.power >= 0.64 ? "lift" : "drive";
  } else if (overheadContact) {
    const attackingAim = intent.vertical < -0.12 || cameraPitch < -0.09;
    if (attackingAim && intent.power >= 0.68) {
      type = "smash";
    } else if (intent.vertical < -0.08 || intent.power < 0.46) {
      type = "drop";
    } else {
      type = "clear";
    }
  } else if (
    intent.vertical < -0.42 &&
    intent.power >= 0.78 &&
    relativeContactHeightM > -0.18
  ) {
    type = "smash";
  } else if (intent.vertical > 0.48) {
    type = "lift";
  } else if (intent.vertical < -0.2 && intent.power < 0.72) {
    type = "drop";
  } else {
    type = "drive";
  }

  return { type, side, profile: STROKE_PROFILES[type] };
}

export function createServeStrokeSelection(): StrokeSelection {
  return {
    type: "lift",
    side: "forehand",
    profile: STROKE_PROFILES.lift,
  };
}

export function strokeSidePowerMultiplier(type: StrokeType, side: StrokeSide) {
  if (side === "forehand") return 1;
  if (type === "smash") return 0.84;
  if (type === "clear") return 0.9;
  if (type === "drive") return 0.93;
  if (type === "lift") return 0.95;
  return 0.98;
}

export function strokeRecoveryDuration(
  selection: StrokeSelection,
  airborne: boolean,
) {
  const sideCost = selection.side === "backhand" ? 0.07 : 0;
  const airborneCost = airborne ? 0.09 : 0;
  return selection.profile.recoverySeconds + sideCost + airborneCost;
}

export function swingDurationForStroke(selection: StrokeSelection, power: number) {
  const powerDuration = 0.48 - Math.min(1, Math.max(0, power)) * 0.13;
  const typeOffset =
    selection.type === "smash"
      ? 0.04
      : selection.type === "clear" || selection.type === "lift"
        ? 0.025
        : selection.type === "drop"
          ? -0.035
          : 0;
  const sideOffset = selection.side === "backhand" ? 0.035 : 0;
  return powerDuration + typeOffset + sideOffset;
}
