import assert from "node:assert/strict";
import test from "node:test";
import {
  createPlayerJumpState,
  startPlayerJump,
  stepPlayerJump,
} from "../src/simulation/playerJump.ts";

test("jump launches once, reaches a useful contact height, and lands", () => {
  const state = createPlayerJumpState();
  assert.equal(startPlayerJump(state), true);
  assert.equal(startPlayerJump(state), false);

  let peak = 0;
  for (let step = 0; step < 240 && !state.grounded; step += 1) {
    stepPlayerJump(state, 1 / 120);
    peak = Math.max(peak, state.height);
  }

  assert.ok(peak > 0.55 && peak < 0.75);
  assert.equal(state.grounded, true);
  assert.equal(state.height, 0);
  assert.equal(state.velocity, 0);
});
