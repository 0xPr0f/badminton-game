import type { Quality } from "../game/types";

export const SETTINGS_STORAGE_KEY = "shuttle-player-settings";
const LEGACY_SETTINGS_STORAGE_KEY = "shuttle-settings";

export const inputActionOrder = [
  "moveForward",
  "moveBackward",
  "moveLeft",
  "moveRight",
  "sprint",
  "jump",
  "primarySwing",
  "serveReset",
  "trainingFeed",
  "toggleDebug",
  "temporaryCursor",
  "pause",
] as const;

export type InputAction = (typeof inputActionOrder)[number];
export type Keybindings = Record<InputAction, string>;
export type AimAssistMode = "Off" | "Light" | "Standard";

export type ControlsSettings = {
  mouseSensitivity: number;
  aimAssist: AimAssistMode;
  bindings: Keybindings;
};

export type PlayerSettingsProfile = {
  schemaVersion: 3;
  updatedAt: string;
  audio: {
    masterVolume: number;
    menuSounds: boolean;
  };
  video: {
    quality: Quality;
  };
  accessibility: {
    reduceMotion: boolean;
  };
  controls: ControlsSettings;
};

export const inputActionLabels: Record<InputAction, { label: string; description: string }> = {
  moveForward: { label: "Move forward", description: "Advance toward the net" },
  moveBackward: { label: "Move backward", description: "Recover toward the baseline" },
  moveLeft: { label: "Move left", description: "Move across the near court" },
  moveRight: { label: "Move right", description: "Move across the near court" },
  sprint: { label: "Sprint", description: "Accelerate court movement" },
  jump: { label: "Jump", description: "Jump for serves, interceptions, and attacking strokes" },
  primarySwing: { label: "Primary swing", description: "Charge and shape a contextual racket stroke" },
  serveReset: { label: "Serve / reset", description: "Return the shuttle to service position" },
  trainingFeed: { label: "Training feed", description: "Launch an incoming shuttle to return" },
  toggleDebug: { label: "Physics overlay", description: "Show trajectory and simulation telemetry" },
  temporaryCursor: { label: "Free cursor", description: "Hold to temporarily release the mouse" },
  pause: { label: "Pause", description: "Release the mouse and open the pause menu" },
};

export const defaultBindings: Keybindings = {
  moveForward: "KeyW",
  moveBackward: "KeyS",
  moveLeft: "KeyA",
  moveRight: "KeyD",
  sprint: "ShiftLeft",
  jump: "Space",
  primarySwing: "Mouse0",
  serveReset: "KeyR",
  trainingFeed: "KeyF",
  toggleDebug: "F3",
  temporaryCursor: "PlatformModifier",
  pause: "Escape",
};

function now() {
  return new Date().toISOString();
}

export function createDefaultPlayerSettings(): PlayerSettingsProfile {
  return {
    schemaVersion: 3,
    updatedAt: now(),
    audio: {
      masterVolume: 74,
      menuSounds: true,
    },
    video: {
      quality: "Quality",
    },
    accessibility: {
      reduceMotion: false,
    },
    controls: {
      mouseSensitivity: 0.76,
      aimAssist: "Standard",
      bindings: { ...defaultBindings },
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBoolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function readNumber(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function readQuality(value: unknown, fallback: Quality): Quality {
  return value === "Performance" || value === "Balanced" || value === "Quality" ? value : fallback;
}

function readAimAssist(value: unknown, fallback: AimAssistMode): AimAssistMode {
  return value === "Off" || value === "Light" || value === "Standard" ? value : fallback;
}

function readBindings(value: unknown): Keybindings {
  const bindings = { ...defaultBindings };
  if (!isRecord(value)) return bindings;

  for (const action of inputActionOrder) {
    const code = value[action];
    if (typeof code === "string" && code.length > 0 && code.length < 64) {
      bindings[action] = code;
    }
  }
  return bindings;
}

export function parsePlayerSettings(value: unknown): PlayerSettingsProfile {
  const defaults = createDefaultPlayerSettings();
  if (!isRecord(value)) return defaults;

  // Migration path for the menu's original flat local settings object.
  if (!("schemaVersion" in value)) {
    return {
      ...defaults,
      audio: {
        masterVolume: readNumber(value.masterVolume, defaults.audio.masterVolume, 0, 100),
        menuSounds: readBoolean(value.menuSounds, defaults.audio.menuSounds),
      },
      video: {
        quality: readQuality(value.quality, defaults.video.quality),
      },
      accessibility: {
        reduceMotion: readBoolean(value.reduceMotion, defaults.accessibility.reduceMotion),
      },
    };
  }

  const audio = isRecord(value.audio) ? value.audio : {};
  const video = isRecord(value.video) ? value.video : {};
  const accessibility = isRecord(value.accessibility) ? value.accessibility : {};
  const controls = isRecord(value.controls) ? value.controls : {};

  return {
    schemaVersion: 3,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : defaults.updatedAt,
    audio: {
      masterVolume: readNumber(audio.masterVolume, defaults.audio.masterVolume, 0, 100),
      menuSounds: readBoolean(audio.menuSounds, defaults.audio.menuSounds),
    },
    video: {
      quality: readQuality(video.quality, defaults.video.quality),
    },
    accessibility: {
      reduceMotion: readBoolean(accessibility.reduceMotion, defaults.accessibility.reduceMotion),
    },
    controls: {
      mouseSensitivity: readNumber(
        controls.mouseSensitivity,
        defaults.controls.mouseSensitivity,
        0.2,
        1.5,
      ),
      aimAssist: readAimAssist(controls.aimAssist, defaults.controls.aimAssist),
      bindings: readBindings(controls.bindings),
    },
  };
}

export function loadPlayerSettings(): PlayerSettingsProfile {
  try {
    const stored =
      window.localStorage.getItem(SETTINGS_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
    return stored ? parsePlayerSettings(JSON.parse(stored)) : createDefaultPlayerSettings();
  } catch {
    return createDefaultPlayerSettings();
  }
}

export function savePlayerSettings(settings: PlayerSettingsProfile) {
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function touchPlayerSettings(
  settings: Omit<PlayerSettingsProfile, "updatedAt"> & { updatedAt?: string },
): PlayerSettingsProfile {
  return {
    ...settings,
    schemaVersion: 3,
    updatedAt: now(),
  };
}

export function rebindAction(
  bindings: Keybindings,
  action: InputAction,
  nextCode: string,
): Keybindings {
  const next = { ...bindings };
  const previousCode = next[action];
  const conflictingAction = inputActionOrder.find(
    (candidate) => candidate !== action && next[candidate] === nextCode,
  );

  next[action] = nextCode;
  if (conflictingAction) next[conflictingAction] = previousCode;
  return next;
}

export function isApplePlatform() {
  if (typeof navigator === "undefined") return false;
  const userAgentData = (navigator as Navigator & {
    userAgentData?: { platform?: string };
  }).userAgentData;
  const platform = userAgentData?.platform ?? navigator.platform ?? "";
  return /Mac|iPhone|iPad|iPod/i.test(platform);
}

export function resolveBindingCodes(code: string): string[] {
  if (code !== "PlatformModifier") return [code];
  return isApplePlatform() ? ["MetaLeft", "MetaRight"] : ["ControlLeft", "ControlRight"];
}

export function bindingMatchesCode(binding: string, code: string) {
  return resolveBindingCodes(binding).includes(code);
}

export function bindingIsPressed(binding: string, pressedCodes: Set<string>) {
  return resolveBindingCodes(binding).some((code) => pressedCodes.has(code));
}

export function normalizeCapturedCode(code: string) {
  if (isApplePlatform() && (code === "MetaLeft" || code === "MetaRight")) {
    return "PlatformModifier";
  }
  if (!isApplePlatform() && (code === "ControlLeft" || code === "ControlRight")) {
    return "PlatformModifier";
  }
  return code;
}

export function mouseButtonCode(button: number) {
  return `Mouse${button}`;
}

const friendlyKeyLabels: Record<string, string> = {
  Escape: "Esc",
  ShiftLeft: "Left Shift",
  ShiftRight: "Right Shift",
  ControlLeft: "Left Ctrl",
  ControlRight: "Right Ctrl",
  MetaLeft: "Left Command",
  MetaRight: "Right Command",
  AltLeft: "Left Alt",
  AltRight: "Right Alt",
  Space: "Space",
  ArrowUp: "Arrow Up",
  ArrowDown: "Arrow Down",
  ArrowLeft: "Arrow Left",
  ArrowRight: "Arrow Right",
  Mouse0: "Left Mouse",
  Mouse1: "Middle Mouse",
  Mouse2: "Right Mouse",
  Mouse3: "Mouse 4",
  Mouse4: "Mouse 5",
};

export function formatBindingLabel(code: string) {
  if (code === "PlatformModifier") return isApplePlatform() ? "Command" : "Control";
  if (friendlyKeyLabels[code]) return friendlyKeyLabels[code];
  if (/^Mouse\d+$/.test(code)) return `Mouse ${Number(code.slice(5)) + 1}`;
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Numpad ${code.slice(6)}`;
  return code.replace(/([a-z])([A-Z])/g, "$1 $2");
}
