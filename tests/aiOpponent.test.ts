import assert from "node:assert/strict";
import test from "node:test";
import {
  OPPONENT_DIFFICULTY,
  chooseOpponentShot,
  predictOpponentIntercept,
  stepOpponentMovement,
} from "../src/simulation/aiOpponent.ts";
import {
  createShuttleState,
  launchShuttle,
  stepShuttle,
} from "../src/simulation/shuttlecock.ts";

test("opponent predicts a deterministic reachable intercept", () => {
  const options = {
    shuttlePosition: { x: 0.2, y: 1.8, z: 3.7 },
    shuttleVelocity: { x: -0.4, y: 5.4, z: -21 },
    shuttleSpin: 0,
    opponentPosition: { x: 0, y: 0, z: -4.7 },
    difficulty: "Pro" as const,
    sequence: 4,
  };
  const first = predictOpponentIntercept(options);
  const second = predictOpponentIntercept(options);

  assert.deepEqual(first, second);
  assert.ok(first);
  assert.equal(first.reachable, true);
  assert.ok(first.position.z < -0.7);
  assert.ok(first.position.y > 0.68);
});

test("difficulty changes reaction and prediction precision, not only speed", () => {
  assert.ok(
    OPPONENT_DIFFICULTY.Rookie.reactionSeconds >
      OPPONENT_DIFFICULTY.Pro.reactionSeconds,
  );
  assert.ok(
    OPPONENT_DIFFICULTY.Pro.predictionErrorM >
      OPPONENT_DIFFICULTY.Elite.predictionErrorM,
  );
  assert.ok(
    OPPONENT_DIFFICULTY.Rookie.qualityMultiplier <
      OPPONENT_DIFFICULTY.Elite.qualityMultiplier,
  );
});

test("opponent movement accelerates toward a bounded court target", () => {
  const position = { x: 0, y: 0, z: -4.8 };
  const velocity = { x: 0, y: 0, z: 0 };
  for (let step = 0; step < 120; step += 1) {
    stepOpponentMovement({
      position,
      velocity,
      target: { x: 2, y: 0, z: -2.2 },
      difficulty: "Pro",
      recoveryScale: 1,
      delta: 1 / 120,
    });
  }

  assert.ok(position.x > 0.6);
  assert.ok(position.z > -4);
  assert.ok(position.x <= 2.38);
  assert.ok(position.z <= -0.92);
});

test("AI uses shared stroke profiles to return toward the player court", () => {
  const decision = chooseOpponentShot({
    difficulty: "Pro",
    contactPosition: { x: 0.3, y: 1.6, z: -3.8 },
    opponentPosition: { x: 0, y: 0, z: -4.5 },
    playerPosition: { x: 1, y: 1.68, z: 4.7 },
    sequence: 8,
  });
  const state = createShuttleState({ x: 0.3, y: 1.6, z: -3.8 });
  launchShuttle(state, state.position, decision.velocity, "good");
  for (let step = 0; step < 720 && state.phase === "flight"; step += 1) {
    stepShuttle(state, 1 / 120);
  }

  assert.ok(decision.velocity.z > 0);
  assert.equal(state.outcome, "in");
  assert.ok(state.position.z > 0);
});

test("a low forecourt interception produces an in-bounds defensive lift", () => {
  const decision = chooseOpponentShot({
    difficulty: "Pro",
    contactPosition: { x: 0.2, y: 1.1, z: -2 },
    opponentPosition: { x: 0.1, y: 0, z: -2.7 },
    playerPosition: { x: 0, y: 1.68, z: 4.7 },
    sequence: 3,
  });
  const state = createShuttleState({ x: 0.2, y: 1.1, z: -2 });
  launchShuttle(state, state.position, decision.velocity, "good");
  for (let step = 0; step < 720 && state.phase === "flight"; step += 1) {
    stepShuttle(state, 1 / 120);
  }

  assert.equal(decision.selection.type, "lift");
  assert.equal(state.outcome, "in");
  assert.ok(state.position.z > 5.4 && state.position.z < 6.7);
});
