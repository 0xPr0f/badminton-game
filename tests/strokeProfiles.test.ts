import assert from "node:assert/strict";
import test from "node:test";
import { resolveStrokeGesture } from "../src/simulation/strokeGesture.ts";
import {
  STROKE_PROFILES,
  selectStroke,
  strokeSidePowerMultiplier,
} from "../src/simulation/strokeProfiles.ts";
import type {
  StrokeSelection,
  StrokeType,
} from "../src/simulation/strokeProfiles.ts";
import {
  beginStrokeRecovery,
  createStrokeRecoveryState,
  stepStrokeRecovery,
  strokeRecoveryMovementMultiplier,
} from "../src/simulation/strokeRecovery.ts";
import { resolveReturnVelocity } from "../src/simulation/strokeShot.ts";
import {
  createShuttleState,
  launchShuttle,
  stepShuttle,
} from "../src/simulation/shuttlecock.ts";
import { createTrainingFeed } from "../src/game/trainingFeeds.ts";

type ProfileCase = {
  expected: StrokeType;
  movementY: number;
  holdSeconds: number;
  relativeHeight: number;
  cameraPitch?: number;
};

const profileCases: ProfileCase[] = [
  {
    expected: "clear",
    movementY: -75,
    holdSeconds: 0.48,
    relativeHeight: 0.4,
  },
  {
    expected: "drop",
    movementY: 60,
    holdSeconds: 0.32,
    relativeHeight: 0.4,
  },
  {
    expected: "drive",
    movementY: 0,
    holdSeconds: 0.38,
    relativeHeight: -0.15,
  },
  {
    expected: "lift",
    movementY: -100,
    holdSeconds: 0.42,
    relativeHeight: -0.55,
  },
  {
    expected: "smash",
    movementY: 70,
    holdSeconds: 0.44,
    relativeHeight: 0.48,
    cameraPitch: -0.08,
  },
];

function selectionFor(profileCase: ProfileCase, contactLateralM = 0.3) {
  return selectStroke({
    intent: resolveStrokeGesture(
      0,
      profileCase.movementY,
      profileCase.holdSeconds,
    ),
    relativeContactHeightM: profileCase.relativeHeight,
    contactLateralM,
    cameraPitch: profileCase.cameraPitch ?? 0,
    airborne: false,
  });
}

function simulateProfile(profileCase: ProfileCase) {
  const intent = resolveStrokeGesture(
    0,
    profileCase.movementY,
    profileCase.holdSeconds,
  );
  const selection = selectionFor(profileCase);
  const start = {
    x: 0,
    y: 1.68 + profileCase.relativeHeight,
    z: 4.05,
  };
  const velocity = resolveReturnVelocity({
    forward: { x: 0, y: 0, z: -1 },
    right: { x: 1, y: 0, z: 0 },
    intent,
    qualityMultiplier: 1,
    selection,
  });
  const state = createShuttleState(start);
  launchShuttle(state, start, velocity, "ideal");
  let apex = start.y;
  for (let step = 0; step < 1600 && state.phase === "flight"; step += 1) {
    stepShuttle(state, 1 / 120);
    apex = Math.max(apex, state.position.y);
  }
  return {
    selection,
    state,
    apex,
    speed: Math.hypot(velocity.x, velocity.y, velocity.z),
  };
}

test("contextual selection exposes all five stroke families", () => {
  for (const profileCase of profileCases) {
    assert.equal(selectionFor(profileCase).type, profileCase.expected);
  }
});

test("contact side selects a backhand without changing player intent", () => {
  const profileCase = profileCases[2];
  assert.equal(selectionFor(profileCase, 0.25).side, "forehand");
  assert.equal(selectionFor(profileCase, -0.3).side, "backhand");
});

test("clear-to-smash profile speed ratio follows published modeling range", () => {
  const ratio =
    STROKE_PROFILES.clear.speedMaxMps / STROKE_PROFILES.smash.speedMaxMps;
  assert.ok(ratio >= 0.71 && ratio <= 0.76);
});

test("backhand power remains playable but lower for overhead attacks", () => {
  assert.ok(strokeSidePowerMultiplier("smash", "backhand") < 0.9);
  assert.ok(strokeSidePowerMultiplier("drop", "backhand") > 0.95);
});

test("stroke profiles produce distinct repeatable trajectories", () => {
  const results = Object.fromEntries(
    profileCases.map((profileCase) => [
      profileCase.expected,
      simulateProfile(profileCase),
    ]),
  ) as Record<StrokeType, ReturnType<typeof simulateProfile>>;

  for (const result of Object.values(results)) {
    assert.equal(result.state.outcome, "in");
  }
  assert.ok(results.clear.apex > results.drive.apex + 3);
  assert.ok(results.lift.apex > results.drive.apex + 3);
  assert.ok(results.drop.state.position.z > -3);
  assert.ok(results.drive.state.position.z < -4.5);
  assert.ok(results.clear.state.position.z < -6.2);
  assert.ok(results.smash.speed > results.clear.speed);
  assert.ok(results.smash.apex < results.clear.apex);
});

test("recovery applies an immediate movement cost then restores full movement", () => {
  const state = createStrokeRecoveryState();
  const selection: StrokeSelection = {
    type: "smash",
    side: "forehand",
    profile: STROKE_PROFILES.smash,
  };
  beginStrokeRecovery(state, selection, true);
  const initialMultiplier = strokeRecoveryMovementMultiplier(state);

  assert.ok(initialMultiplier < 0.5);
  assert.ok(state.remainingSeconds > STROKE_PROFILES.smash.recoverySeconds);
  stepStrokeRecovery(state, state.remainingSeconds / 2);
  assert.ok(strokeRecoveryMovementMultiplier(state) > initialMultiplier);
  stepStrokeRecovery(state, 10);
  assert.equal(strokeRecoveryMovementMultiplier(state), 1);
  assert.equal(state.remainingSeconds, 0);
});

test("training feed cycle presents overhead, drive, low, and backhand contacts", () => {
  const contacts = Array.from({ length: 4 }, (_, index) => {
    const feed = createTrainingFeed(index, 0, "Standard");
    const state = createShuttleState(feed.start);
    launchShuttle(state, feed.start, feed.velocity);
    let closest = { distance: Number.POSITIVE_INFINITY, x: 0, y: 0 };

    for (let step = 0; step < 600 && state.phase === "flight"; step += 1) {
      stepShuttle(state, 1 / 120);
      const distance = Math.abs(state.position.z - 4.1);
      if (distance < closest.distance) {
        closest = {
          distance,
          x: state.position.x,
          y: state.position.y,
        };
      }
    }

    return { id: feed.id, ...closest };
  });

  assert.deepEqual(contacts.map((contact) => contact.id), [
    "overhead",
    "drive",
    "low",
    "backhand",
  ]);
  assert.ok(contacts[0].y > 1.95 && contacts[0].y < 2.25);
  assert.ok(contacts[1].y > 1.35 && contacts[1].y < 1.65);
  assert.ok(contacts[2].y > 1.05 && contacts[2].y < 1.3);
  assert.ok(contacts[3].x < -0.5);
  assert.ok(contacts[3].y > 1.35 && contacts[3].y < 1.65);
});
