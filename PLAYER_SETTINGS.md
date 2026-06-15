# Player Settings Profile

Player preferences are represented by the versioned `PlayerSettingsProfile` in
`src/settings/playerSettings.ts`. The profile is plain JSON and does not depend
on React, browser storage, or the gameplay renderer.

## Schema

```json
{
  "schemaVersion": 3,
  "updatedAt": "2026-06-15T00:00:00.000Z",
  "audio": {
    "masterVolume": 74,
    "menuSounds": true
  },
  "video": {
    "quality": "Quality"
  },
  "accessibility": {
    "reduceMotion": false
  },
  "controls": {
    "mouseSensitivity": 0.76,
    "aimAssist": "Standard",
    "bindings": {
      "moveForward": "KeyW",
      "moveBackward": "KeyS",
      "moveLeft": "KeyA",
      "moveRight": "KeyD",
      "sprint": "ShiftLeft",
      "jump": "Space",
      "primarySwing": "Mouse0",
      "serveReset": "KeyR",
      "trainingFeed": "KeyF",
      "toggleDebug": "F3",
      "temporaryCursor": "PlatformModifier",
      "pause": "Escape"
    }
  }
}
```

Bindings use input actions rather than UI labels or gameplay implementation
details. `PlatformModifier` is portable account data: it resolves to Command on
Apple devices and Control on Windows/Linux devices. Mouse buttons use portable
codes such as `Mouse0` (left), `Mouse1` (middle), `Mouse2` (right), and higher
numbers for auxiliary mouse buttons.

## Current Storage

`loadPlayerSettings()` and `savePlayerSettings()` are the only localStorage
boundary. The parser:

- Validates values loaded from storage.
- Restores defaults for missing or invalid properties.
- Migrates the original flat settings object.
- Migrates schema version 1 profiles and assigns the Standard aim-assist default.
- Migrates schema version 2 profiles and assigns the Space jump binding.
- Preserves a schema version for future migrations.

Gameplay receives the controls section as data and does not read localStorage.

## Account Sync

A future account service can store the complete profile JSON against a user ID.
The recommended initial contract is:

```text
GET  /v1/me/settings
PUT  /v1/me/settings
```

The server should validate the profile with the same schema constraints and
store `schemaVersion` and `updatedAt`. A simple first synchronization policy is:

1. Load local and remote profiles after authentication.
2. Select the profile with the newest valid `updatedAt`.
3. Parse it through `parsePlayerSettings()`.
4. Save the selected profile locally and remotely.
5. Later replace last-write-wins with per-section revisions if concurrent
   device editing becomes a real product requirement.

Do not store display labels such as `W`, `Command`, or `Left Shift`. They are
derived at runtime from portable binding codes.
