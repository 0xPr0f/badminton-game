# Shuttle: First-Person Badminton

## Current Menu Build

The repository currently contains a production-oriented browser menu implemented with React, TypeScript, and Vite. It establishes the visual direction and interaction model for the game rather than acting as a static mockup.

Implemented features:

- Cinematic, original badminton arena artwork with responsive full-screen treatment.
- Keyboard, mouse, and touch-compatible menu navigation.
- Home screen with quick-match entry and a live-event objective.
- Game mode selection for Exhibition, Training, and Challenge activities.
- Match configuration for AI difficulty and match format.
- Career overview with level progress, performance statistics, and milestones.
- Functional equipment locker with persistent racket selection.
- Functional settings for audio, quality presets, and reduced motion.
- Local persistence through `localStorage`.
- Lightweight synthesized interface sounds without downloaded audio dependencies.
- Responsive layouts for desktop, tablet, and mobile screens.
- Accessible focus states, semantic controls, dialog behavior, and reduced-motion support.
- A playable Three.js training court connected directly to match configuration.
- First-person Pointer Lock camera controls with accelerated WASD movement and sprinting.
- Regulation-sized court markings, net geometry, arena architecture, and image-based lighting.
- A camera-mounted racket and hand rig that responds to player movement.
- Fixed-step 120 Hz movement simulation with rendering kept outside React state.
- Quality presets that control pixel ratio, antialiasing, and shadow resolution.
- Complete enter, pause, reset-position, and return-to-menu lifecycle.
- Versioned, action-based keybindings with local migration and account-sync-ready JSON.
- Hold Command on Apple devices or Control elsewhere to temporarily release the in-game cursor.
- Deterministic feather-shuttle simulation using quadratic drag and published aerodynamic data.
- Serve/reset flow, diagonal service target, in/out decisions, and net collision.
- Incoming training feed and a timing-graded first-person forehand stroke.
- Hold, swipe, and release stroke input with a live power/direction meter.
- Player-controlled left/right shuttle spin with deterministic flight curve.
- Contextual clear, drop, drive, lift, and smash profiles with deterministic
  trajectory calibration.
- Automatic forehand/backhand selection from predicted contact side.
- Explicit post-stroke recovery and movement penalties.
- Four-situation training feed cycle and debug landing heatmap.
- Runtime impact, shuttle-flight, net, and floor audio.
- Multi-phase racket windup, contact, follow-through, and recovery presentation.
- Off, Light, and Standard aim assistance stored in the versioned player profile.
- Predicted training intercept cues that teach preparation and release timing.
- Relative swept racket collision for reliable high-speed contact.
- Toggleable trajectory, velocity, speed, and simulation-state diagnostics.

The generated arena artwork is stored at `public/assets/arena-menu.png`. It contains no third-party logos or protected game branding.

The interface fonts are self-hosted under `public/assets/fonts` so the menu does not depend on a runtime font request. Barlow Condensed and Inter were downloaded from Google Fonts and are distributed under the SIL Open Font License.

## Product Direction

The game should be a first-person competitive badminton experience in which reading the shuttle, positioning the body, and timing racket contact matter more than memorizing canned animations. The initial target is a polished desktop-browser experience. Mobile should support menus and spectating first; touch gameplay can be considered after the core desktop controls are proven.

The game should feel immediate and physical:

- Camera motion communicates footwork without causing motion sickness.
- Racket movement is visible at the edge of the frame and reacts immediately to input.
- Shuttle speed, sound, and deformation cues make contact readable.
- Match presentation is restrained and sports-focused.
- Competitive information is clear without covering the court.

## Core Gameplay Milestones

### 1. Playable Court Slice

Status: initial vertical slice implemented. The court, movement, Pointer Lock, racket, pause flow, rendering quality presets, and menu transition are in place. Serve reset and rally state belong to the shuttlecock milestone below.

Build one regulation singles court with:

- First-person movement using keyboard and mouse.
- Grounded jumping for jump serves, elevated interceptions, and attacking
  stroke combinations.
- Pointer Lock camera control.
- Court boundaries and net collision.
- A visible racket attached to a first-person hand rig.
- Serve reset, rally reset, and out-of-bounds detection.
- A fixed-step simulation independent of rendering frame rate.

Current completion criteria: the player can enter from the current match setup, move around a bounded regulation court, inspect the first-person racket, pause, reset position, and leave back to the menu without refreshing the page.

### 2. Shuttlecock Simulation

Status: initial deterministic implementation complete. The feather shuttle uses
quadratic drag, gravity, fixed-step midpoint integration, floor/net crossings,
singles bounds, cork-first presentation, and trajectory diagnostics. Further
validation and additional shuttle types remain.

The shuttle requires a custom model rather than generic ball physics:

- High drag proportional to velocity squared.
- Gravity and stable cork-first orientation.
- Swept collision tests for high-speed racket contact.
- Tunable restitution and racket impulse.
- Separate coefficients for clear, drop, drive, lift, serve, and smash.
- Deterministic simulation inputs for future server authority.
- Debug trajectory and velocity overlays.

Completion criteria: clears, drops, drives, and smashes produce recognizable and repeatable badminton trajectories.

### 3. Stroke System

Status: second playable implementation complete. Hold duration controls power,
while an optional swipe independently bends direction, arc, and spin. Predicted
contact context selects clear, drop, drive, lift, or smash and chooses forehand
or backhand presentation. Each profile has its own speed, arc, racket reach,
animation, recovery cost, and movement penalty. Swept contact, constrained
camera aim, ideal/good/off-center timing grades, configurable contact
assistance, overcharge risk, training feeds, landing heatmaps, and event audio
are active. Net-specific tumbling strokes and deceptive variants remain.

Create an input model that balances direct control and accessibility:

- Primary swing and alternate/reverse swing.
- Forehand and backhand selection based on shuttle position and player stance.
- Contact timing window with early, ideal, and late outcomes.
- Aim based on camera direction with constrained court targeting.
- Hold to build power and swipe to shape the outgoing shot without replacing
  contact timing or positioning.
- Recovery time and footwork penalties that prevent unrestricted attack spam.
- Optional assisted mode for new players.

Completion criteria: skilled timing produces visibly stronger and more accurate shots, while poor positioning creates weak returns.

Current input contract:

- Hold the primary swing input to prepare the racket.
- Power rises only with hold duration.
- Camera look remains active and pointer-locked while charging.
- Swipe while holding to control lateral placement and depth.
- Serves use the same captured camera facing as rally strokes. Facing away from
  the net produces a backward serve rather than automatic opponent-court aim.
- Release to commit the swing; the input cannot be redirected after release.
- Holding beyond the release window enters overpower: launch speed and lift keep
  increasing while swipe control weakens.
- Longer, deliberate swipes increase directional influence but never add power.
- Horizontal swipe direction also controls signed shuttle spin.
- Downward swipe strength spans short opponent-side returns, own-half mistakes,
  and own-baseline misses. Strong horizontal and upward inputs can also produce
  intentional wide or long shots.
- Aim assistance can widen the practical contact allowance and guide the racket
  toward an incoming shuttle, but it does not create contact automatically.

### 4. Local AI Opponent

Status: first playable deterministic implementation complete. Exhibition mode
now contains a visible acceleration-limited opponent that predicts reachable
intercepts, moves after a difficulty-specific reaction delay, swings a physical
racket through swept contact, and returns shots through the shared stroke
profiles. Difficulty also changes prediction, timing, shot error, and contact
quality. Procedural presentation is temporary; production locomotion, IK, and
tactical telemetry tuning remain.

The first opponent should use a readable decision model:

- Predict shuttle landing position.
- Select reachable intercept points.
- Move with acceleration and recovery limits.
- Choose shots based on player position, available height, stamina, and difficulty.
- Introduce reaction delay and prediction error by difficulty rather than simply changing movement speed.
- Expose AI decisions in a debug panel.

Completion criteria: the AI can complete rallies, make believable errors, and create different tactical pressure at each difficulty.

### 5. Rules and Match Flow

Status: initial singles rally-scoring implementation complete. Points, games,
best-of-three format, deuce, the 30-point cap, service possession, parity-based
service courts, player/AI serves, and match-over state are active. Service
faults, side changes, restart/concede presentation, and the final results screen
remain.

Implement standard rally scoring:

- First to 21 points, win by 2, cap at 30.
- Best-of-three game support.
- Correct service side and service possession.
- In/out calls for singles boundaries.
- Side changes and match-end presentation.
- Pause, restart, concede, and return-to-menu flows.

The current menu's `MatchConfig` should become the shared contract consumed by the gameplay scene.

## Presentation Systems

### First-Person HUD

Keep the HUD minimal:

- Score and current server.
- Small timing feedback near the racket contact point.
- Stamina or recovery indicator only if playtesting proves it necessary.
- Serve placement indicator.
- Network quality during online play.
- Contextual prompts that disappear once learned.

### Audio

Prioritize audio early because the shuttle is difficult to track visually:

- Distinct racket impacts by stroke strength and contact quality.
- Shuttle air movement with speed-dependent pitch and volume.
- Shoe squeaks and directional opponent movement.
- Net, floor, umpire, crowd, and arena ambience.
- Dynamic mix that emphasizes impact at the moment of contact.

Use licensed or original audio and maintain a source/license manifest for every imported asset.

### Animation

- First-person hand and racket rig.
- Opponent locomotion, split-step, lunges, jumps, strokes, and recovery.
- Additive upper-body aiming.
- Inverse kinematics for foot placement and racket reach.
- Animation events tied to physics contact windows, without letting animation alone determine the hit.

## Technical Architecture

Recommended client structure:

```text
src/
  app/            Menu, routing, persistence, global state
  game/           Main loop, scene lifecycle, fixed timestep
  input/          Pointer Lock, keyboard, controller bindings
  simulation/     Shuttle, racket contact, rules, deterministic state
  renderer/       Three.js scene, court, effects, first-person rig
  audio/          Music, ambience, impacts, spatial audio
  ai/             Prediction, movement, shot selection
  network/        Transport adapters and synchronization
  ui/             HUD, pause, match-end presentation
```

Key implementation rules:

- Keep simulation state separate from React component state.
- Run gameplay physics on a fixed timestep.
- Render by interpolating between simulation states.
- Pool temporary effects and avoid allocations inside the frame loop.
- Keep menu and gameplay as separate scene lifecycles.
- Define asset budgets before importing production models.
- Collect frame time, input latency, and simulation timing in development builds.
- Keep player settings behind a versioned parser and storage adapter; gameplay consumes settings data but never reads persistence directly.

## Multiplayer Roadmap

Do not begin network synchronization until the local rally is stable and deterministic enough to test.

Recommended sequence:

1. Share simulation types between client and server.
2. Use an authoritative server for shuttle state, scoring, and hit validation.
3. Predict local player movement and swing presentation immediately.
4. Interpolate the opponent from buffered snapshots.
5. Timestamp hit attempts and use bounded server rewind for racket contact.
6. Start with WebSockets behind a transport interface.
7. Measure packet-loss behavior before adding WebRTC DataChannels or WebTransport.
8. Add reconnection, surrender, timeout, and match-result validation.

Matchmaking, accounts, rankings, and anti-cheat should come after direct room-code matches work reliably.

## Content and Progression

The current Career and Locker screens establish the future data shape. Build these systems only after the core match is enjoyable:

- Athlete levels based on completed matches and challenges.
- Skill challenges that teach one real mechanic at a time.
- Cosmetic rackets, grips, apparel, court themes, and presentation items.
- Equipment should not create pay-to-win competitive advantages.
- Seasonal events should remix existing mechanics rather than require unique physics.
- Replays should store simulation inputs and authoritative events where practical.

## Asset Pipeline

- Prefer `.glb` for runtime 3D assets.
- Apply Draco or Meshopt geometry compression where it produces a meaningful saving.
- Use KTX2/Basis compressed textures.
- Keep source assets outside the runtime public directory.
- Track creator, source URL, license, modifications, and attribution requirements.
- Generate LODs for opponent models and arena scenery.
- Build the first court from simple optimized geometry before purchasing detailed environments.

Initial target budgets:

- First meaningful menu paint: under 2 seconds on a typical broadband connection.
- Initial playable download: under 15 MB compressed.
- 60 FPS on a mid-range integrated GPU at 1080p using the balanced preset.
- No more than 2,000 visible draw calls; substantially fewer for the first court.
- Texture memory appropriate to a 2 GB graphics-memory floor.

## Testing

Automated coverage should include:

- Shuttle integration and drag calculations.
- Court boundary and line decisions.
- Scoring, deuce, game-end, and match-end transitions.
- Service-side rotation.
- Match configuration serialization.
- Input binding persistence.
- Gesture-to-power and gesture-to-direction mapping.
- Aim-assistance schema migration and mode parsing.
- Deterministic replay checks for fixed simulation inputs.

Manual playtesting should measure:

- Time required for a new player to return a serve.
- Perceived connection between input and racket motion.
- Ability to visually track the shuttle at smash speed.
- Motion comfort during lunges and rapid direction changes.
- Frame-time spikes during contact and scoring effects.

## Immediate Next Build

The local AI and first match loop are implemented. The next build should turn
the procedural opponent into a production-quality athlete:

1. Import a licensed skinned character and animation set within the asset
   budget.
2. Build locomotion, split-step, lunge, jump, stroke, and recovery states.
3. Add foot placement and racket-hand IK while preserving simulation-owned
   contact.
4. Add spatial movement and opponent impact audio.
5. Add service faults, side changes, match restart/concede, and the dedicated
   result screen.
6. Record rally telemetry and tune tactical shot distributions by difficulty.
