import type { StrokeIntent } from "./strokeGesture.ts";
import type {
  StrokeSelection,
  StrokeType,
} from "./strokeProfiles.ts";

export type RacketReachPose = {
  lateralM: number;
  heightM: number;
  forwardM: number;
  shoulderTurn: number;
};

export type StrokeContactGeometry = {
  height: number;
  reach: number;
  windupDrop: number;
};

const CONTACT_POINT = 0.52;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const lerp = (start: number, end: number, amount: number) =>
  start + (end - start) * amount;

const smoothstep = (value: number) => {
  const normalized = clamp(value, 0, 1);
  return normalized * normalized * (3 - 2 * normalized);
};

export function getStrokeContactGeometry(
  selection: StrokeSelection,
): StrokeContactGeometry {
  const geometry: Record<StrokeType, StrokeContactGeometry> = {
    clear: { height: 0.4, reach: 1.08, windupDrop: 0.48 },
    drop: { height: 0.34, reach: 1.02, windupDrop: 0.4 },
    drive: { height: -0.16, reach: 1.04, windupDrop: 0.32 },
    lift: { height: -0.46, reach: 0.92, windupDrop: 0.28 },
    smash: { height: 0.48, reach: 1.14, windupDrop: 0.54 },
  };
  return geometry[selection.type];
}

export function evaluateRacketReach(
  selection: StrokeSelection,
  intent: StrokeIntent,
  progress: number,
  preparedContactLateralM: number,
): RacketReachPose {
  const geometry = getStrokeContactGeometry(selection);
  const backhand = selection.side === "backhand";
  const beforeContact = progress <= CONTACT_POINT;
  const phase = beforeContact
    ? smoothstep(progress / CONTACT_POINT)
    : smoothstep((progress - CONTACT_POINT) / (1 - CONTACT_POINT));

  const boundedContactLateral = backhand
    ? clamp(preparedContactLateralM, -0.88, -0.26)
    : clamp(preparedContactLateralM, 0.08, 0.72);
  const canonicalContactLateral = backhand ? -0.58 : 0.34;
  const contactLateral = lerp(
    canonicalContactLateral,
    boundedContactLateral,
    backhand ? 0.72 : 0.58,
  );
  const windupLateral = backhand ? 0.3 : 0.66;
  const followThroughLateral = backhand
    ? Math.min(-0.36, contactLateral + 0.16)
    : Math.max(0.08, contactLateral - 0.18);
  const lateralM = beforeContact
    ? lerp(windupLateral, contactLateral, phase)
    : lerp(contactLateral, followThroughLateral, phase);

  const contactHeight = geometry.height + intent.vertical * 0.035;
  const windupHeight = contactHeight - geometry.windupDrop;
  const followThroughHeight =
    contactHeight - (selection.type === "lift" ? -0.08 : 0.16);
  const heightM = beforeContact
    ? lerp(windupHeight, contactHeight, phase)
    : lerp(contactHeight, followThroughHeight, phase);

  const contactReach = geometry.reach - (backhand ? 0.025 : 0);
  const windupReach = 0.58;
  const followThroughReach = Math.max(0.68, contactReach - 0.16);
  const forwardM = beforeContact
    ? lerp(windupReach, contactReach, phase)
    : lerp(contactReach, followThroughReach, phase);

  const shoulderContactTurn = backhand
    ? clamp(-0.28 + contactLateral * 0.2, -0.48, -0.3)
    : clamp(0.1 + contactLateral * 0.12, 0.1, 0.2);
  const shoulderTurn = beforeContact
    ? lerp(backhand ? 0.08 : -0.06, shoulderContactTurn, phase)
    : lerp(shoulderContactTurn, 0, phase);

  return {
    lateralM,
    heightM,
    forwardM,
    shoulderTurn,
  };
}

