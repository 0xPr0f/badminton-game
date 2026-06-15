import assert from "node:assert/strict";
import test from "node:test";
import {
  createDefaultPlayerSettings,
  formatBindingLabel,
  mouseButtonCode,
  parsePlayerSettings,
  rebindAction,
} from "../src/settings/playerSettings.ts";

test("migrates the original flat settings object", () => {
  const profile = parsePlayerSettings({
    masterVolume: 32,
    menuSounds: false,
    reduceMotion: true,
    quality: "Balanced",
  });

  assert.equal(profile.schemaVersion, 3);
  assert.deepEqual(profile.audio, { masterVolume: 32, menuSounds: false });
  assert.deepEqual(profile.video, { quality: "Balanced" });
  assert.deepEqual(profile.accessibility, { reduceMotion: true });
  assert.equal(profile.controls.bindings.temporaryCursor, "PlatformModifier");
  assert.equal(profile.controls.bindings.jump, "Space");
});

test("restores defaults for invalid persisted values", () => {
  const defaults = createDefaultPlayerSettings();
  const profile = parsePlayerSettings({
    schemaVersion: 1,
    audio: { masterVolume: 500, menuSounds: "yes" },
    video: { quality: "Ultra" },
    controls: {
      mouseSensitivity: -4,
      bindings: { moveForward: "" },
    },
  });

  assert.equal(profile.audio.masterVolume, 100);
  assert.equal(profile.audio.menuSounds, defaults.audio.menuSounds);
  assert.equal(profile.video.quality, defaults.video.quality);
  assert.equal(profile.controls.mouseSensitivity, 0.2);
  assert.equal(profile.controls.aimAssist, "Standard");
  assert.equal(profile.controls.bindings.moveForward, defaults.controls.bindings.moveForward);
});

test("migrates version one profiles with the default aim-assist mode", () => {
  const profile = parsePlayerSettings({
    schemaVersion: 1,
    controls: {
      mouseSensitivity: 0.9,
      bindings: { primarySwing: "Mouse2" },
    },
  });

  assert.equal(profile.schemaVersion, 3);
  assert.equal(profile.controls.aimAssist, "Standard");
  assert.equal(profile.controls.bindings.primarySwing, "Mouse2");
  assert.equal(profile.controls.bindings.jump, "Space");
});

test("swaps conflicting bindings instead of creating duplicate actions", () => {
  const defaults = createDefaultPlayerSettings().controls.bindings;
  const rebound = rebindAction(defaults, "moveForward", defaults.moveBackward);

  assert.equal(rebound.moveForward, "KeyS");
  assert.equal(rebound.moveBackward, "KeyW");
  assert.equal(rebound.moveLeft, "KeyA");
});

test("stores and labels standard and auxiliary mouse buttons", () => {
  assert.equal(mouseButtonCode(0), "Mouse0");
  assert.equal(mouseButtonCode(2), "Mouse2");
  assert.equal(formatBindingLabel("Mouse0"), "Left Mouse");
  assert.equal(formatBindingLabel("Mouse2"), "Right Mouse");
  assert.equal(formatBindingLabel("Mouse5"), "Mouse 6");

  const defaults = createDefaultPlayerSettings().controls.bindings;
  const rebound = rebindAction(defaults, "sprint", mouseButtonCode(2));
  assert.equal(rebound.sprint, "Mouse2");
});
