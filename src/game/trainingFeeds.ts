import type { AimAssistMode } from "../settings/playerSettings";
import type { Vec3 } from "../simulation/shuttlecock";

export type TrainingFeed = {
  id: "overhead" | "drive" | "low" | "backhand";
  label: string;
  coachingCue: string;
  start: Vec3;
  velocity: Vec3;
};

const assistSpeedAdjustment: Record<AimAssistMode, number> = {
  Off: 1,
  Light: 0.97,
  Standard: 0.93,
};

export function createTrainingFeed(
  index: number,
  playerX: number,
  aimAssist: AimAssistMode,
): TrainingFeed {
  const speedScale = assistSpeedAdjustment[aimAssist];
  const feed = ((index % 4) + 4) % 4;

  if (feed === 0) {
    return {
      id: "overhead",
      label: "Overhead attack",
      coachingCue: "Up swipe for clear // down swipe for drop or smash",
      start: { x: -0.55, y: 2.65, z: -5.45 },
      velocity: {
        x: (playerX + 0.2 + 0.55) * 1.65 * speedScale,
        y: 17.2 * speedScale,
        z: 16.2 * speedScale,
      },
    };
  }

  if (feed === 1) {
    return {
      id: "drive",
      label: "Midcourt drive",
      coachingCue: "Neutral swipe for a flat drive",
      start: { x: 0.65, y: 1.72, z: -4.9 },
      velocity: {
        x: (playerX + 0.28 - 0.65) * 1.9 * speedScale,
        y: 9.25 * speedScale,
        z: 18.4 * speedScale,
      },
    };
  }

  if (feed === 2) {
    return {
      id: "low",
      label: "Defensive lift",
      coachingCue: "Up swipe to lift from below net height",
      start: { x: -0.3, y: 1.35, z: -4.6 },
      velocity: {
        x: (playerX + 0.1 + 0.3) * 1.85 * speedScale,
        y: 9.25 * speedScale,
        z: 17.2 * speedScale,
      },
    };
  }

  return {
    id: "backhand",
    label: "Backhand pressure",
    coachingCue: "Reach across the body and recover",
    start: { x: 0.7, y: 2.25, z: -5.2 },
    velocity: {
      x: (playerX - 0.62 - 0.7) * 1.78 * speedScale,
      y: 10.9 * speedScale,
      z: 17 * speedScale,
    },
  };
}
