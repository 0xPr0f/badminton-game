# Stroke System V2

Research and implementation review date: June 15, 2026.

## Player Contract

The player still uses one direct racket input:

1. Hold the primary swing input to build power.
2. Swipe while holding to express lateral and vertical intent.
3. Aim and position the body so the shuttle enters a reachable contact zone.
4. Release to commit the stroke.

The game selects a recognizable badminton stroke from the physical situation
rather than assigning five unrelated hotkeys:

| Stroke | Typical context | Gesture intent | Tactical result |
| --- | --- | --- | --- |
| Clear | Overhead contact | Upward or neutral | High, deep reset |
| Drop | Overhead or mid-height contact | Controlled downward | Soft front-court placement |
| Drive | Mid-height contact | Neutral | Fast, flat exchange |
| Lift | Below-net contact | Upward | High defensive escape |
| Smash | High contact with committed power | Downward / attacking camera aim | Fast descending attack |

Strong extreme gestures retain the existing game freedom. The player can still
hit wide, long, short, into their own half, or out of bounds.

## Contextual Selection

`src/simulation/strokeProfiles.ts` owns profile data and shot classification.
Selection uses:

- Predicted shuttle position at the player's interception plane when preparation
  begins.
- Contact height relative to the player's eye position.
- Shuttle position on the forehand or backhand side.
- Charge power.
- Swipe direction and confidence.
- Camera pitch.
- Whether the player is airborne.

The physical contact context is captured when preparation begins. The player can
continue changing power and swipe intent, but the incoming contact height and
side do not drift while the shuttle descends. The selected profile is shown in
the power meter and locked for the committed swing.

Forehand/backhand selection assumes a right-handed player for the current
first-person rig. A clearly left-side contact produces a backhand path. Backhand
power remains competitive, but overhead backhand attacks have lower launch speed
and slightly longer recovery than equivalent forehands.

## Profile Tuning

All values below are launch values before aerodynamic deceleration, contact
quality, jump bonus, backhand scaling, and overcharge:

| Stroke | Speed range | Base vertical aim | Recovery |
| --- | ---: | ---: | ---: |
| Clear | 19-27.5 m/s | 0.58 | 0.56 s |
| Drop | 9.5-15.5 m/s | 0.16 | 0.34 s |
| Drive | 17-28 m/s | 0.12 | 0.40 s |
| Lift | 15-23.5 m/s | 0.68 | 0.50 s |
| Smash | 28-38 m/s | 0.03 | 0.72 s |

The clear-to-smash maximum base-speed ratio is `0.724`, within the `0.71-0.76`
range reported by Putra et al. The values are deliberately below record-level
professional smash speeds because this build models a playable developing
athlete and must preserve readable first-person reaction time.

## Recovery

A committed swing now creates an explicit recovery state:

- Movement speed is reduced immediately after commitment.
- Movement returns non-linearly as recovery progresses.
- A new stroke cannot be prepared until recovery is nearly complete.
- Smashes cost the most recovery; drops cost the least.
- Backhands and airborne contacts add small recovery costs.

This makes shot choice tactical and prevents unrestricted attack spam. Recovery
is simulation state, not only an animation delay.

## Training And Calibration

The configured training-feed action cycles through:

1. Overhead attack.
2. Midcourt drive.
3. Defensive lift.
4. Backhand pressure.

Each feed is deterministic and calibrated to the matching racket contact zone.
The HUD names the active exercise and displays the predicted stroke before
release.

When the physics overlay is enabled, completed landings remain on court as a
24-sample color-coded heatmap. This provides an in-game calibration view for
checking depth, width, and consistency without a separate developer build.

## Presentation And Audio

Each profile has a distinct first-person pose, contact height, reach, follow
through, and recovery:

- Clear and smash use overhead contact paths.
- Drop uses a shorter controlled overhead path.
- Drive crosses the shuttle at mid height.
- Lift starts low and rises through contact.
- Backhand paths cross the body toward the left contact zone.

The rendered racket sweet spot and the swept collision center now use the same
world-space anchor. The left-side path is therefore not a hidden hitbox:

- Backhand preparation begins across the body and includes a bounded shoulder
  turn.
- Contact follows the prepared lateral intercept within a hard reach envelope.
- The visual racket head, collision path, and debug position remain identical.
- Follow through returns toward the body before normal recovery resumes.

Gameplay audio is synthesized at runtime and follows the master-volume setting:

- Contact strength and quality alter racket impact.
- Flight noise changes with shuttle speed.
- Net and floor events use separate transients.

No third-party audio asset was added.

## Architecture

```text
src/simulation/strokeProfiles.ts  Profile data and contextual classification
src/simulation/strokeShot.ts      Deterministic launch velocity and spin
src/simulation/strokeRecovery.ts  Recovery state and movement penalty
src/simulation/racketReach.ts     Side-aware physical reach envelope
src/simulation/strokeAssistance.ts Bounded contact and placement guidance
src/game/strokePresentation.ts    Profile/side-specific first-person poses
src/game/trainingFeeds.ts         Deterministic contact exercises
src/game/GameAudio.ts             Runtime gameplay audio
src/game/landingHeatmap.ts        Debug calibration markers
```

The Three.js scene coordinates these modules but does not own their tuning
rules. Profile classification, launch calculations, recovery, and trajectories
remain testable without rendering.

## Verification

Automated tests cover:

- Selection of all five stroke families.
- Forehand/backhand side selection.
- Published clear-to-smash speed ratio.
- Backhand power scaling.
- Distinct deterministic landing trajectories.
- Recovery penalties and restoration.
- Training-feed contact heights and backhand placement.
- Bounded left-side reach and stronger backhand contact allowance.
- Neutral-shot placement guidance and deliberate-swipe authority.
- Existing wide, long, own-half, spin, overcharge, serve-direction, and jump
  behavior.

## Research Sources

Official BWF Development coaching videos:

- Forehand clear: https://www.youtube.com/watch?v=PpEuZmHTVsM
- Overhead drop: https://www.youtube.com/watch?v=6whrMThtZEE
- Smash: https://www.youtube.com/watch?v=2J4V37Qf9FY
- Forehand drive: https://www.youtube.com/watch?v=hFIc77HRSiA
- Forehand/backhand lift: https://www.youtube.com/watch?v=5TyjpHm1PTc

Biomechanics and flight research:

- V. G. V. Putra et al., "A novel mathematical model of the badminton smash:
  simulation and modeling in biomechanics" (2023):
  https://doi.org/10.1080/10255842.2023.2190439
- A. Rusdiana, "3D Kinematics Analysis of Overhead Backhand and Forehand Smash
  Techniques in Badminton" (2021):
  https://doi.org/10.52547/aassjournal.1002
- C. M. Chan and J. S. Rossmann, "Badminton shuttlecock aerodynamics:
  synthesizing experiment and theory" (2012):
  https://doi.org/10.1007/s12283-012-0086-7
- C. Cohen et al., "The physics of badminton" (2015):
  https://doi.org/10.1088/1367-2630/17/6/063001
