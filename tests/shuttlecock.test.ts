import assert from "node:assert/strict";
import test from "node:test";
import {
  SHUTTLE_PHYSICS,
  createShuttleState,
  integrateShuttleFlight,
  isSinglesLandingInBounds,
  launchShuttle,
  predictTimeToZ,
  resetShuttle,
  stepShuttle,
  sweptSphereContact,
} from "../src/simulation/shuttlecock.ts";

test("quadratic drag converges toward the published terminal speed", () => {
  const position = { x: 0, y: 1000, z: 0 };
  const velocity = { x: 0, y: 0, z: 0 };

  for (let step = 0; step < 120 * 12; step += 1) {
    integrateShuttleFlight(position, velocity, 1 / 120);
  }

  assert.ok(Math.abs(Math.abs(velocity.y) - SHUTTLE_PHYSICS.terminalSpeedMps) < 0.02);
  assert.equal(velocity.x, 0);
  assert.equal(velocity.z, 0);
});

test("fixed inputs produce deterministic trajectories and resets", () => {
  const start = { x: 0.3, y: 1.25, z: 4.5 };
  const velocity = { x: -2.5, y: 5.2, z: -12.8 };
  const first = createShuttleState(start);
  const second = createShuttleState(start);
  launchShuttle(first, start, velocity);
  launchShuttle(second, start, velocity);

  for (let step = 0; step < 120; step += 1) {
    stepShuttle(first, 1 / 120);
    stepShuttle(second, 1 / 120);
  }

  assert.deepEqual(first, second);
  resetShuttle(first, start);
  assert.equal(first.phase, "held");
  assert.deepEqual(first.position, start);
  assert.deepEqual(first.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(first.lastContactSpeedMps, 0);
  assert.equal(first.spinRadPerSecond, 0);
});

test("opposite shuttle spin produces opposite deterministic flight curve", () => {
  const start = { x: 0, y: 1.6, z: 4 };
  const leftSpin = createShuttleState(start);
  const rightSpin = createShuttleState(start);
  launchShuttle(leftSpin, start, { x: 0, y: 5, z: -23 }, "ideal", -16);
  launchShuttle(rightSpin, start, { x: 0, y: 5, z: -23 }, "ideal", 16);

  for (let step = 0; step < 60; step += 1) {
    stepShuttle(leftSpin, 1 / 120);
    stepShuttle(rightSpin, 1 / 120);
  }

  assert.ok(leftSpin.position.x < 0);
  assert.ok(rightSpin.position.x > 0);
  assert.ok(Math.abs(leftSpin.position.x + rightSpin.position.x) < 1e-9);
});

test("a controlled serve lands inside the diagonal singles service area", () => {
  const start = { x: 0.3, y: 1.25, z: 4.5 };
  const state = createShuttleState(start);
  launchShuttle(state, start, { x: -2.5, y: 5.2, z: -12.8 });

  let event = null;
  for (let step = 0; step < 120 * 4 && !event; step += 1) {
    event = stepShuttle(state, 1 / 120);
  }

  assert.equal(event?.type, "landed");
  assert.equal(state.outcome, "in");
  assert.ok(state.position.x < 0);
  assert.ok(state.position.z < -1.98);
  assert.ok(state.position.z > -6.7);
});

test("net and court boundary decisions use swept segment intersections", () => {
  const netState = createShuttleState({ x: 0, y: 1.2, z: 0.1 });
  launchShuttle(netState, netState.position, { x: 0, y: 0, z: -30 });
  const netEvent = stepShuttle(netState, 1 / 120);

  assert.equal(netEvent?.type, "net");
  assert.equal(netState.outcome, "net");
  assert.equal(isSinglesLandingInBounds({ x: 2.58, y: 0, z: 6.69 }), true);
  assert.equal(isSinglesLandingInBounds({ x: 2.6, y: 0, z: 6.69 }), false);
  assert.equal(isSinglesLandingInBounds({ x: 0, y: 0, z: 6.71 }), false);
});

test("relative swept-sphere contact catches high-speed crossings", () => {
  const contact = sweptSphereContact(
    { x: -1, y: 1.4, z: 0 },
    { x: 1, y: 1.4, z: 0 },
    { x: 0, y: 1.4, z: -0.2 },
    { x: 0, y: 1.4, z: 0.2 },
    0.18,
  );
  const miss = sweptSphereContact(
    { x: -1, y: 2, z: 0 },
    { x: 1, y: 2, z: 0 },
    { x: 0, y: 1.4, z: -0.2 },
    { x: 0, y: 1.4, z: 0.2 },
    0.18,
  );

  assert.equal(contact.hit, true);
  assert.ok(contact.time > 0 && contact.time < 1);
  assert.equal(miss.hit, false);
});

test("predicts incoming crossing time without mutating live state", () => {
  const position = { x: 0, y: 2.2, z: -4 };
  const velocity = { x: 0, y: 7, z: 16 };
  const originalPosition = { ...position };
  const originalVelocity = { ...velocity };
  const time = predictTimeToZ(position, velocity, 4.05);

  assert.ok(time !== null && time > 0.8 && time < 1.8);
  assert.deepEqual(position, originalPosition);
  assert.deepEqual(velocity, originalVelocity);
});
