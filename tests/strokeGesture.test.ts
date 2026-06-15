import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveStrokeGesture,
  swingDurationForPower,
} from "../src/simulation/strokeGesture.ts";
import {
  jumpShotSpeedMultiplier,
  resolveReturnVelocity,
  resolveServeVelocity,
  resolveStrokeSpin,
} from "../src/simulation/strokeShot.ts";
import { StrokeSwipeTracker } from "../src/simulation/strokeSwipe.ts";
import {
  createShuttleState,
  launchShuttle,
  stepShuttle,
} from "../src/simulation/shuttlecock.ts";

function simulateReturn(holdSeconds: number, movementX = 0, movementY = 0) {
  const start = { x: 0, y: 1.55, z: 4.05 };
  const state = createShuttleState(start);
  const velocity = resolveReturnVelocity({
    forward: { x: 0, y: 0, z: -1 },
    right: { x: 1, y: 0, z: 0 },
    intent: resolveStrokeGesture(movementX, movementY, holdSeconds),
    qualityMultiplier: 1,
  });
  launchShuttle(state, start, velocity, "ideal");
  for (let step = 0; step < 1200 && state.phase === "flight"; step += 1) {
    stepShuttle(state, 1 / 120);
  }
  return state;
}

test("hold duration controls power independently from swipe distance", () => {
  const tap = resolveStrokeGesture(0, 0, 0.05);
  const shortHoldLongSwipe = resolveStrokeGesture(190, -80, 0.45);
  const shortHoldNoSwipe = resolveStrokeGesture(0, 0, 0.45);
  const full = resolveStrokeGesture(0, 0, 0.5);

  assert.ok(tap.power < shortHoldLongSwipe.power);
  assert.equal(shortHoldLongSwipe.power, shortHoldNoSwipe.power);
  assert.ok(shortHoldLongSwipe.power < full.power);
  assert.equal(full.power, 1);
});

test("swipe direction maps to lateral and vertical shot intent", () => {
  const upRight = resolveStrokeGesture(90, -75, 0.4);
  const downLeft = resolveStrokeGesture(-90, 75, 0.4);

  assert.ok(upRight.lateral > 0);
  assert.ok(upRight.vertical > 0);
  assert.ok(downLeft.lateral < 0);
  assert.ok(downLeft.vertical < 0);
  assert.ok(upRight.accuracy > 0.9);
  assert.ok(upRight.spin > 0);
  assert.ok(downLeft.spin < 0);
});

test("horizontal swipe creates opposite player-controlled shuttle spin", () => {
  const right = resolveStrokeGesture(120, 0, 0.42);
  const left = resolveStrokeGesture(-120, 0, 0.42);

  assert.ok(resolveStrokeSpin(right) > 10);
  assert.ok(resolveStrokeSpin(left) < -10);
});

test("airborne strokes receive a small bounded speed bonus", () => {
  assert.equal(jumpShotSpeedMultiplier(0), 1);
  assert.ok(jumpShotSpeedMultiplier(0.4) > 1);
  assert.equal(jumpShotSpeedMultiplier(0.65), 1.08);
  assert.equal(jumpShotSpeedMultiplier(2), 1.08);
});

test("holding beyond the release window creates overcharge without extra swipe", () => {
  const ready = resolveStrokeGesture(0, 0, 0.5);
  const overpowered = resolveStrokeGesture(0, 0, 1.15);

  assert.equal(ready.power, 1);
  assert.equal(ready.overcharge, 0);
  assert.equal(overpowered.power, 1);
  assert.equal(overpowered.overcharge, 1);
});

test("swiping bends a return while overcharge increases speed and lift", () => {
  const forward = { x: 0, y: 0, z: -1 };
  const right = { x: 1, y: 0, z: 0 };
  const neutral = resolveReturnVelocity({
    forward,
    right,
    intent: resolveStrokeGesture(0, 0, 0.75),
    qualityMultiplier: 1,
  });
  const shaped = resolveReturnVelocity({
    forward,
    right,
    intent: resolveStrokeGesture(120, -80, 0.75),
    qualityMultiplier: 1,
  });
  const overpowered = resolveReturnVelocity({
    forward,
    right,
    intent: resolveStrokeGesture(0, 0, 1.15),
    qualityMultiplier: 1,
  });

  assert.equal(neutral.x, 0);
  assert.ok(shaped.x > 0);
  assert.ok(shaped.y > neutral.y);
  assert.ok(Math.hypot(overpowered.x, overpowered.y, overpowered.z) >
    Math.hypot(neutral.x, neutral.y, neutral.z));
  assert.ok(overpowered.y > neutral.y);
});

test("full controlled power stays in while overcharge carries the shuttle long", () => {
  const controlled = simulateReturn(0.48);
  const overpowered = simulateReturn(1.15);

  assert.equal(controlled.outcome, "in");
  assert.equal(overpowered.outcome, "out");
  assert.ok(overpowered.position.z < controlled.position.z);
});

test("the strongest recent swipe survives recentering and can be replaced deliberately", () => {
  const tracker = new StrokeSwipeTracker();
  tracker.addMovement(70, -10, 10);
  tracker.addMovement(35, -5, 30);
  tracker.addMovement(-25, 4, 60);

  const preserved = tracker.getMovement();
  assert.ok(preserved.x > 80);
  assert.ok(preserved.y < 0);

  tracker.addMovement(-160, 30, 260);
  const replaced = tracker.getMovement();
  assert.ok(replaced.x < 0);
  assert.ok(replaced.y > 0);
});

test("swipe depth supports short, deep, wide, and own-half shot freedom", () => {
  const forward = { x: 0, y: 0, z: -1 };
  const right = { x: 1, y: 0, z: 0 };
  const velocityFor = (x: number, y: number) =>
    resolveReturnVelocity({
      forward,
      right,
      intent: resolveStrokeGesture(x, y, 0.42),
      qualityMultiplier: 1,
    });

  const short = velocityFor(0, 70);
  const deep = velocityFor(0, -120);
  const ownHalf = velocityFor(0, 170);
  const wideRight = velocityFor(150, 0);

  assert.ok(Math.abs(short.z) < Math.abs(deep.z));
  assert.ok(ownHalf.z > 0);
  assert.ok(wideRight.x > Math.abs(wideRight.z) * 0.4);
});

test("placement gestures produce close, deep, wide, and own-half landings", () => {
  const short = simulateReturn(0.42, 0, 70);
  const neutral = simulateReturn(0.42);
  const deep = simulateReturn(0.42, 0, -120);
  const ownHalf = simulateReturn(0.42, 0, 130);
  const ownHalfOut = simulateReturn(0.42, 0, 160);
  const wide = simulateReturn(0.42, 150, 0);

  assert.ok(short.position.z > neutral.position.z);
  assert.ok(deep.position.z < -6.7);
  assert.ok(ownHalf.position.z > 0 && ownHalf.position.z < 6.7);
  assert.ok(ownHalfOut.position.z > 6.7);
  assert.ok(wide.position.x > 2.59);
});

test("serves follow player facing instead of auto-targeting the opponent court", () => {
  const intent = resolveStrokeGesture(0, 0, 0.42);
  const towardNet = resolveServeVelocity({
    forward: { x: 0, y: 0, z: -1 },
    right: { x: 1, y: 0, z: 0 },
    intent,
  });
  const awayFromNet = resolveServeVelocity({
    forward: { x: 0, y: 0, z: 1 },
    right: { x: -1, y: 0, z: 0 },
    intent,
  });

  assert.ok(towardNet.z < 0);
  assert.ok(awayFromNet.z > 0);
  assert.equal(Math.sign(towardNet.z), -Math.sign(awayFromNet.z));
});

test("a backward-facing serve lands behind the player and can go out", () => {
  const start = { x: 0.32, y: 1.26, z: 4.42 };
  const state = createShuttleState(start);
  const velocity = resolveServeVelocity({
    forward: { x: 0, y: 0, z: 1 },
    right: { x: -1, y: 0, z: 0 },
    intent: resolveStrokeGesture(0, 0, 0.48),
  });
  launchShuttle(state, start, velocity, "ideal");
  for (let step = 0; step < 1200 && state.phase === "flight"; step += 1) {
    stepShuttle(state, 1 / 120);
  }

  assert.ok(state.position.z > start.z);
  assert.equal(state.outcome, "out");
});

test("high-power swings complete faster than low-power swings", () => {
  assert.ok(swingDurationForPower(1) < swingDurationForPower(0.25));
});
