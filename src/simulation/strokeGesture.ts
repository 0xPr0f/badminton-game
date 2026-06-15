export type StrokeIntent = {
  power: number;
  overcharge: number;
  lateral: number;
  vertical: number;
  spin: number;
  accuracy: number;
  dragDistance: number;
  holdSeconds: number;
};

export const DEFAULT_STROKE_INTENT: StrokeIntent = {
  power: 0,
  overcharge: 0,
  lateral: 0,
  vertical: 0,
  spin: 0,
  accuracy: 0,
  dragDistance: 0,
  holdSeconds: 0,
};

export const STROKE_CHARGE_TIMING = {
  fullPowerSeconds: 0.48,
  overchargeStartSeconds: 0.68,
  fullOverchargeSeconds: 1.15,
} as const;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const smoothstep = (value: number) => {
  const normalized = clamp(value, 0, 1);
  return normalized * normalized * (3 - 2 * normalized);
};

export function resolveStrokeGesture(
  movementX: number,
  movementY: number,
  holdSeconds: number,
): StrokeIntent {
  const safeHoldSeconds = Math.max(0, holdSeconds);
  const dragDistance = Math.hypot(movementX, movementY);
  const holdPower = clamp(
    safeHoldSeconds / STROKE_CHARGE_TIMING.fullPowerSeconds,
    0,
    1,
  );
  const overcharge = smoothstep(
    (safeHoldSeconds - STROKE_CHARGE_TIMING.overchargeStartSeconds) /
      (STROKE_CHARGE_TIMING.fullOverchargeSeconds -
        STROKE_CHARGE_TIMING.overchargeStartSeconds),
  );
  const directionConfidence = smoothstep(dragDistance / 92);
  const lateral = clamp(movementX / 150, -1, 1);

  return {
    // Charge and swipe are intentionally independent. Holding controls power;
    // the swipe only shapes the outgoing shot.
    power: holdPower,
    overcharge,
    lateral,
    vertical: clamp(-movementY / 150, -1, 1),
    spin: lateral * directionConfidence,
    accuracy: directionConfidence,
    dragDistance,
    holdSeconds: safeHoldSeconds,
  };
}

export function swingDurationForPower(power: number) {
  return 0.48 - clamp(power, 0, 1) * 0.13;
}
