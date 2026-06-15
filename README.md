# SHUTTLE

First-person badminton for the browser, built around physical shuttle flight,
direct racket control, readable footwork, and deterministic match simulation.

> **Development status:** playable vertical slice (`0.1.0`). This is an
> experimental project, not a finished commercial release.

![SHUTTLE main menu](docs/images/shuttle-menu.png)

![Exhibition match against the local AI](docs/images/shuttle-exhibition.png)

## Overview

SHUTTLE is a desktop-focused badminton prototype built with React, TypeScript,
Three.js, and Vite. It combines a cinematic menu and persistent player settings
with a playable regulation court, first-person racket mechanics, training tools,
and singles matches against a deterministic local AI opponent.

The project prioritizes:

- Reading and intercepting the shuttle instead of triggering canned shots.
- Hold, swipe, and release input for power, placement, arc, and spin.
- Fixed-step simulation that behaves consistently across rendering frame rates.
- Shared physical contact rules for the player and AI opponent.
- Clear separation between current features and future multiplayer plans.

## Current Build

### Playable modes

| Mode | Status | Description |
| --- | --- | --- |
| Exhibition | Playable | Singles match against Rookie, Pro, or Elite local AI |
| Training | Playable | Deterministic feeds for overhead, drive, lift, and backhand practice |
| Challenge | Planned | Short scenarios with score, time, and tactical objectives |
| Online multiplayer | Planned | Authoritative-server matches after the local simulation is production-ready |

### Gameplay

- Regulation singles court with first-person movement, sprinting, jumping, and
  Pointer Lock camera control.
- Contextual clear, drop, drive, lift, smash, forehand, and backhand strokes.
- Hold duration controls power; mouse swipe controls direction, depth, and spin.
- Ideal, good, and off-center contact grades using swept racket collision.
- Explicit stroke recovery and movement penalties.
- Off, Light, and Standard aim-assistance modes.
- Feather-shuttle simulation with gravity, quadratic drag, spin curve, net
  collision, floor crossing, and singles boundary decisions.
- Fixed 120 Hz simulation with deterministic trajectory prediction.
- Runtime racket, flight, net, and floor audio.

### Local AI and match rules

- Acceleration-limited opponent movement and reachable-intercept prediction.
- Difficulty-specific reaction delay, prediction error, timing, and shot error.
- Physical opponent racket contact using the same swept-collision approach as
  the player.
- Shared shot profiles for AI and player returns.
- 21-point rally scoring, deuce, 30-point cap, service transfer, parity-based
  service courts, one-game matches, and best-of-three matches.

### Interface and tooling

- Responsive cinematic menu with keyboard, mouse, and touch navigation.
- Match setup, career overview, equipment locker, and persistent settings.
- Versioned keybindings and player-profile migration.
- Quality presets controlling antialiasing, pixel ratio, and shadows.
- Physics overlay with shuttle, stroke, contact, scoring, and AI telemetry.
- Landing heatmap and deterministic training feeds for calibration.

## Controls

All bindings can be changed in Settings.

| Action | Default |
| --- | --- |
| Move | `W`, `A`, `S`, `D` |
| Look | Mouse |
| Sprint | `Shift` |
| Jump | `Space` |
| Prepare / swing | Hold and release left mouse |
| Shape shot | Swipe mouse while holding |
| Serve / reset | `R` |
| Training feed | `F` |
| Physics overlay | `F3` |
| Release cursor temporarily | `Command` on macOS, `Control` elsewhere |
| Pause | `Escape` |

## Architecture

```text
src/
  game/          Three.js scene, presentation, HUD, audio, and scene lifecycle
  simulation/    Shuttle physics, strokes, AI decisions, movement, and rules
  settings/      Versioned player settings and keybindings
  styles/        Menu and gameplay interface styles
tests/           Deterministic simulation and settings tests
```

The renderer runs outside React state. Core shuttle, stroke, opponent, and match
rules are implemented as testable TypeScript simulation modules. The current
scene coordinator still owns substantial game orchestration; extracting a
serializable multi-player `GameWorld` is a prerequisite for robust networking.

## Multiplayer Direction

Online multiplayer is not implemented yet. The intended sequence is:

1. Move complete match authority into a renderer-independent world state.
2. Represent local, remote, and AI players through a shared command contract.
3. Share simulation types between browser clients and an authoritative server.
4. Predict local movement and swing presentation immediately.
5. Interpolate remote players from buffered snapshots.
6. Validate timestamped hit attempts with bounded server rewind.
7. Add room-code matches before matchmaking, rankings, and anti-cheat.

The deterministic fixed-step physics, input-derived strokes, and isolated AI and
rules modules provide a useful base, but they do not by themselves make the
current build multiplayer-ready.

## Roadmap

Near-term work:

- Replace the procedural opponent with a licensed skinned athlete.
- Add locomotion, split-step, lunge, jump, stroke, recovery, and foot-IK states.
- Add spatial movement and opponent impact audio.
- Complete service faults, side changes, restart/concede flow, and results UI.
- Tune opponent tactics using recorded rally telemetry.

Later work:

- Challenge scenarios and progression content.
- Replayable deterministic input/event recordings.
- Serializable multi-player simulation state and network transport adapters.
- Direct room-code online matches, reconnection, surrender, and result
  validation.
- Accounts, settings sync, matchmaking, rankings, and anti-cheat.

See [GAME_DESIGN_ROADMAP.md](GAME_DESIGN_ROADMAP.md) for the detailed plan.

## Development

Requirements:

- A current Node.js installation
- npm
- A desktop browser with WebGL and Pointer Lock support

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

Tests:

```bash
npm test
```

The automated suite covers shuttle integration, collision, stroke selection,
shot trajectories, player recovery, local AI decisions, match scoring, service
rotation, settings migration, and input behavior.

## AI Development Disclosure

**Most of this project's implementation was produced with AI coding
assistance.** AI tools were used extensively for code generation, refactoring,
documentation, test creation, debugging, tuning support, and visual iteration.

Human involvement provided the product direction, requirements, design
decisions, review, playtesting, and acceptance of the generated work. AI output
is treated as implementation that must still be inspected and tested, not as an
independent author or a guarantee of correctness.

The menu arena artwork was also generated specifically for this project using
OpenAI's image-generation tooling.

## Project Documentation

- [Game design and roadmap](GAME_DESIGN_ROADMAP.md)
- [Local AI and match flow](LOCAL_AI_AND_MATCH_FLOW.md)
- [Stroke system](STROKE_SYSTEM.md)
- [Shuttle physics](SHUTTLE_PHYSICS.md)
- [Player settings](PLAYER_SETTINGS.md)
- [Asset sources and licenses](ASSET_SOURCES.md)

## Asset Credits

- Menu arena artwork: original AI-generated project artwork.
- Barlow Condensed and Inter: SIL Open Font License 1.1.
- Interface icons: Lucide, ISC License.
- Studio Small 08 HDR environment: Poly Haven, CC0.

Full source and license details are recorded in
[ASSET_SOURCES.md](ASSET_SOURCES.md).
