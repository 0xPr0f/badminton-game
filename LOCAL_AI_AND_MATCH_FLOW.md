# Local AI And Match Flow

Implementation review date: June 15, 2026.

## Playable Contract

Exhibition mode now runs a local singles match rather than the training-feed
loop:

1. The current server begins from the score-correct service side.
2. The player and AI exchange the same deterministic shuttle state.
3. The AI predicts a reachable intercept, moves with acceleration, and commits a
   timed racket swing.
4. Both rackets use swept collision against the moving shuttle.
5. Landings, outs, and net faults award a rally-scoring point.
6. The point winner serves the next rally.

Training mode remains isolated and continues to cycle deterministic coaching
feeds.

## Opponent Decisions

`src/simulation/aiOpponent.ts` owns deterministic opponent behavior:

- It integrates a copy of the current shuttle trajectory at 120 Hz.
- Candidate contacts must be inside the opponent court and a playable height.
- Reachability includes reaction time, acceleration, maximum speed, and the
  physical racket contact offset.
- Shot choice considers contact height, player position, and a deterministic
  tactical sequence.
- Return velocity comes from the shared clear, drop, drive, lift, and smash
  profiles in `strokeShot.ts`.
- Forecourt lifts and backcourt drops adjust power or arc for their actual court
  depth.

The AI never reads rendering state and does not use `Math.random()`. Identical
simulation inputs and sequence numbers produce identical decisions.

## Difficulty

Difficulty changes several independent dimensions:

| Setting | Rookie | Pro | Elite |
| --- | ---: | ---: | ---: |
| Reaction delay | 0.34 s | 0.22 s | 0.13 s |
| Maximum movement | 4.05 m/s | 4.55 m/s | 5.00 m/s |
| Prediction error | 0.30 m | 0.14 m | 0.055 m |
| Timing error | 0.055 s | 0.025 s | 0.010 s |
| Contact quality multiplier | 0.84 | 0.93 | 0.985 |

Shot error and acceleration also improve by difficulty. Raw movement speed is
therefore not the only source of challenge.

## Physical Contact

The opponent model has a world-space racket sweet-spot anchor. During a swing:

- Windup, contact, and follow-through are evaluated on a fixed timeline.
- The desired contact is clamped to the body-relative reach envelope.
- The rendered racket is positioned from that anchor.
- The same anchor history is used by relative swept-sphere collision.

This prevents invisible proximity hits and keeps the opponent subject to the
same high-speed tunneling protection as the player.

## Scoring

`src/simulation/matchRules.ts` implements the current 21-point rally-scoring
format:

- Every rally awards one point.
- A game is won at 21 with a two-point lead.
- At 29-all, the side reaching 30 wins.
- `1 Game` requires one game; `Best of 3` requires two.
- The rally winner serves next.
- Even server scores use the right service court; odd scores use the left.

The scene records the last hitter so an out or net fault is charged to the
correct side. An in-bounds landing awards the point to the side opposite the
court where the shuttle landed.

Rules reference: BWF Statutes, Section 4.1 Laws of Badminton:
https://corporate.bwfbadminton.com/statutes/

## Debugging

The configured physics overlay now includes:

- AI phase: home, reacting, tracking, swinging, or recovering.
- Selected AI stroke.
- Remaining intercept time.
- Current opponent position.
- A court marker for the selected body intercept while debug mode is active.

## Verification

Automated tests cover:

- Deterministic intercept prediction.
- Difficulty dimensions.
- Acceleration-limited movement.
- Shared-profile AI return trajectories.
- Forecourt lift depth.
- Rally scoring, deuce, 30-point cap, games, and match completion.
- Service transfer and parity.
- Point ownership for in, out, and net outcomes.

Browser validation covers:

- Player serve to a moving Pro opponent.
- Physical opponent racket contact and a returned lift.
- CPU point award after an in-bounds landing on the player side.
- Automatic service transfer and diagonal opponent serve.

## Remaining Production Work

- Replace the procedural opponent with a licensed skinned athlete and animation
  set.
- Add split-step, lunge, jump, and recovery animation states with foot IK.
- Add spatial shoe, movement, and opponent impact audio.
- Enforce service-height and service-box faults.
- Add side changes between games and a dedicated match-result screen.
- Tune tactical shot distributions through recorded rally telemetry.
