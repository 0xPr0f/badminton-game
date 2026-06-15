import assert from "node:assert/strict";
import test from "node:test";
import { evaluateRacketReach } from "../src/simulation/racketReach.ts";
import {
  contactRadiusForStroke,
  resolveContactAssistance,
  resolvePlacementAssistance,
} from "../src/simulation/strokeAssistance.ts";
import {
  DEFAULT_STROKE_INTENT,
  resolveStrokeGesture,
} from "../src/simulation/strokeGesture.ts";
import { STROKE_PROFILES } from "../src/simulation/strokeProfiles.ts";
import type { StrokeSelection } from "../src/simulation/strokeProfiles.ts";

const forehandDrive: StrokeSelection = {
  type: "drive",
  side: "forehand",
  profile: STROKE_PROFILES.drive,
};

const backhandDrive: StrokeSelection = {
  type: "drive",
  side: "backhand",
  profile: STROKE_PROFILES.drive,
};

test("backhand reach follows the prepared contact side within a hard envelope", () => {
  const normalLeft = evaluateRacketReach(
    backhandDrive,
    DEFAULT_STROKE_INTENT,
    0.52,
    -0.62,
  );
  const farLeft = evaluateRacketReach(
    backhandDrive,
    DEFAULT_STROKE_INTENT,
    0.52,
    -1.2,
  );
  const forehand = evaluateRacketReach(
    forehandDrive,
    DEFAULT_STROKE_INTENT,
    0.52,
    0.42,
  );

  assert.ok(normalLeft.lateralM < -0.58);
  assert.ok(farLeft.lateralM < normalLeft.lateralM);
  assert.ok(farLeft.lateralM >= -0.88);
  assert.ok(forehand.lateralM > 0.3);
  assert.ok(farLeft.shoulderTurn < -0.3);
});

test("backhand contact assistance is stronger but remains bounded", () => {
  const base = {
    selection: backhandDrive,
    progress: 0.52,
    target: { x: -0.72, y: 1.5, z: 4 },
    shuttle: { x: -1.22, y: 1.5, z: 4 },
    right: { x: 1, y: 0, z: 0 },
    forward: { x: 0, y: 0, z: -1 },
  };
  const off = resolveContactAssistance({ ...base, mode: "Off" });
  const light = resolveContactAssistance({ ...base, mode: "Light" });
  const standard = resolveContactAssistance({ ...base, mode: "Standard" });

  assert.equal(off.correctionM, 0);
  assert.ok(light.correctionM > 0.15);
  assert.ok(standard.correctionM > light.correctionM);
  assert.ok(standard.correctionM < 0.4);
  assert.ok(Math.abs(base.shuttle.x - standard.position.x) > 0.1);
  assert.ok(
    contactRadiusForStroke("Standard", backhandDrive) >
      contactRadiusForStroke("Standard", forehandDrive),
  );
});

test("contact assistance keeps vertical and depth corrections independent", () => {
  const assisted = resolveContactAssistance({
    mode: "Standard",
    selection: forehandDrive,
    progress: 0.62,
    target: { x: 0, y: 1, z: 0 },
    shuttle: { x: 0, y: 2, z: -1 },
    right: { x: 1, y: 0, z: 0 },
    forward: { x: 0, y: 0.6, z: -0.8 },
  });

  assert.ok(Math.abs(assisted.position.y - 1.16) < 0.001);
  assert.ok(Math.abs(assisted.position.z + 0.18) < 0.001);
});

test("placement guidance helps neutral backhands but preserves deliberate swipes", () => {
  const velocity = { x: -2.8, y: 3.2, z: -20 };
  const neutral = resolvePlacementAssistance({
    mode: "Standard",
    selection: backhandDrive,
    intent: DEFAULT_STROKE_INTENT,
    contactPosition: { x: -0.7, y: 1.5, z: 4 },
    velocity,
  });
  const deliberateIntent = resolveStrokeGesture(62, -10, 0.42);
  const deliberate = resolvePlacementAssistance({
    mode: "Standard",
    selection: backhandDrive,
    intent: deliberateIntent,
    contactPosition: { x: -0.7, y: 1.5, z: 4 },
    velocity,
  });

  assert.ok(neutral.x > velocity.x);
  assert.ok(deliberateIntent.accuracy >= 0.58);
  assert.ok(
    Math.abs(deliberateIntent.lateral * deliberateIntent.accuracy) < 0.5,
  );
  assert.equal(
    Math.hypot(neutral.x, neutral.z).toFixed(6),
    Math.hypot(velocity.x, velocity.z).toFixed(6),
  );
  assert.deepEqual(deliberate, velocity);
});
