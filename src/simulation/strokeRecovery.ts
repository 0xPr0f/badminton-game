import type { StrokeSelection } from "./strokeProfiles.ts";
import { strokeRecoveryDuration } from "./strokeProfiles.ts";

export type StrokeRecoveryState = {
  remainingSeconds: number;
  totalSeconds: number;
  movementScale: number;
};

export function createStrokeRecoveryState(): StrokeRecoveryState {
  return {
    remainingSeconds: 0,
    totalSeconds: 0,
    movementScale: 1,
  };
}

export function beginStrokeRecovery(
  state: StrokeRecoveryState,
  selection: StrokeSelection,
  airborne: boolean,
) {
  state.totalSeconds = strokeRecoveryDuration(selection, airborne);
  state.remainingSeconds = state.totalSeconds;
  state.movementScale = selection.profile.movementScale;
}

export function stepStrokeRecovery(state: StrokeRecoveryState, delta: number) {
  state.remainingSeconds = Math.max(0, state.remainingSeconds - delta);
  if (state.remainingSeconds === 0) {
    state.totalSeconds = 0;
    state.movementScale = 1;
  }
}

export function resetStrokeRecovery(state: StrokeRecoveryState) {
  state.remainingSeconds = 0;
  state.totalSeconds = 0;
  state.movementScale = 1;
}

export function strokeRecoveryMovementMultiplier(state: StrokeRecoveryState) {
  if (state.totalSeconds <= 0) return 1;
  const recovered = 1 - state.remainingSeconds / state.totalSeconds;
  return state.movementScale + (1 - state.movementScale) * recovered * recovered;
}

export function strokeRecoveryProgress(state: StrokeRecoveryState) {
  if (state.totalSeconds <= 0) return 1;
  return 1 - state.remainingSeconds / state.totalSeconds;
}
