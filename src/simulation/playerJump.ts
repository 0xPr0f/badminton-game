export type PlayerJumpState = {
  height: number;
  velocity: number;
  grounded: boolean;
};

export const PLAYER_JUMP = {
  launchSpeedMps: 4.05,
  gravityMps2: 12.5,
} as const;

export function createPlayerJumpState(): PlayerJumpState {
  return {
    height: 0,
    velocity: 0,
    grounded: true,
  };
}

export function startPlayerJump(state: PlayerJumpState) {
  if (!state.grounded) return false;
  state.velocity = PLAYER_JUMP.launchSpeedMps;
  state.grounded = false;
  return true;
}

export function stepPlayerJump(state: PlayerJumpState, delta: number) {
  if (state.grounded) return;

  state.velocity -= PLAYER_JUMP.gravityMps2 * delta;
  state.height += state.velocity * delta;
  if (state.height <= 0) {
    state.height = 0;
    state.velocity = 0;
    state.grounded = true;
  }
}

export function resetPlayerJump(state: PlayerJumpState) {
  state.height = 0;
  state.velocity = 0;
  state.grounded = true;
}
