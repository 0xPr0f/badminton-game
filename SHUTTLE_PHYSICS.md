# Shuttlecock Simulation

## Model

The shuttle simulation is implemented in `src/simulation/shuttlecock.ts` and is
independent of React and Three.js. It runs at the gameplay fixed step of 120 Hz.

The flight model uses gravity and quadratic aerodynamic drag:

```text
dv/dt = g - (|v| v) / L
dx/dt = v
```

`L` is the aerodynamic length:

```text
L = 2m / (rho S Cd)
```

The feather-shuttle defaults are:

| Quantity | Value |
| --- | ---: |
| Mass | 0.005 kg |
| Frontal area | 0.003 m² |
| Aerodynamic length | 6.5 m |
| Gravity | 9.80665 m/s² |
| Derived terminal speed | 7.98 m/s |

Darbois Texier et al. measured a 5 g mass, approximately 30 cm² cross-section,
and a 6.5 m aerodynamic length for a feather shuttle. Their high-Reynolds-number
model treats the drag coefficient as approximately constant over normal play and
does not add lift. The resulting trajectory rapidly decelerates, curves downward,
and approaches the characteristic near-vertical fall seen in badminton.

The code uses deterministic midpoint (RK2) integration. It is more accurate than
forward Euler at the same fixed step without introducing a large solver or
frame-rate-dependent behavior.

## Orientation

Flight dynamics assume the shuttle presents its normal cork-first cross-section.
The rendered shuttle aligns its cork axis toward velocity with an exponential
response chosen to settle in roughly 0.2 seconds.

Published high-speed observations report:

- Approximately 20 ms for the initial half-turn after impact.
- Approximately 80 ms oscillation periods.
- Approximately 200 ms to stabilize.

The current build approximates this visually. Angular dynamics, skirt
deformation, spin-dependent drag, and tumbling near the net are future work.

Player horizontal swipe now supplies signed spin around the shuttle's cork axis.
The complete cork-and-feather body rotates together, and the flight model applies
a restrained deterministic lateral curve. Spin decays during flight. This is a
gameplay-readable approximation rather than a complete feather-vortex model.

## Collision Model

- Floor decisions interpolate the exact crossing point between fixed steps.
- Net contact tests the shuttle segment against the net plane and vertical span.
- Racket contact uses relative swept-sphere collision between the moving shuttle
  and moving racket head. This prevents high-speed tunneling.
- Court decisions use regulation singles dimensions.
- Contact has a short cooldown to prevent the same swing from striking twice.

The racket response is intentionally game-tuned rather than a coefficient-of-
restitution bounce. Timing selects `ideal`, `good`, or `off-center`, then aim and
the selected stroke profile determine outgoing velocity.

## Current Stroke Tuning

- Returns use contextual clear, drop, drive, lift, and smash profiles. Base
  launch ranges are documented in `STROKE_SYSTEM.md`.
- Maximum base clear speed is approximately 72% of maximum base smash speed,
  matching the published 0.71-0.76 modeling range.
- Full controlled power is reached in approximately 0.48 seconds. Overpower
  begins after approximately 0.68 seconds.
- Holding past the release window adds profile-specific speed and lift. This
  intentionally creates long, high-risk returns that can travel beyond the back
  line even when the camera aim is otherwise sound.
- Good contact: 88% of ideal speed.
- Off-center contact: 70% of ideal speed.
- Serve: approximately 10.5-14.5 m/s before overcharge. Launch direction follows
  the camera facing captured at release; the diagonal court marker is guidance,
  not automatic steering.
- Horizontal swipes can intentionally play inside or beyond either sideline.
- Horizontal swipes also apply left or right spin. Spin adds a subtle curve
  instead of replacing the selected launch direction.
- Predicted contact height and side choose the stroke family and
  forehand/backhand path before the swing is committed.
- Profile-specific recovery reduces movement and prevents immediate re-swings.
- Upward swipes add depth and lift. Downward swipes progress from short returns
  to near-vertical checks and, at the extreme, backward shots into the player's
  own half.
- Direction confidence increases with meaningful swipe distance, so a deliberate
  gesture has more influence than a click or very short movement.
- Swipe recognition keeps the strongest short movement window, so recentering
  the mouse does not cancel an already-defined stroke. A stronger later swipe
  can still replace it.
- Power and swipe are independent signals. Moving the mouse does not add power,
  and waiting does not define shot direction.
- Pointer Lock camera look remains active throughout charging.
- Training feeds are calibrated to enter the normal forehand contact area near
  1.4-1.6 m above the floor. Assisted modes provide progressively more setup
  time.

These values are gameplay parameters and must remain separate from the published
aerodynamic constants.

At the current neutral test contact point, a controlled 100% return lands at
approximately `-6.62 m`, inside the `-6.70 m` back line. Full overcharge lands
at approximately `-11.10 m` and is out. This deterministic calibration is
covered by the stroke tests.

## Stroke Assistance

Aim assistance remains a contact aid rather than an automatic return:

| Mode | Base contact allowance | Axis correction | Neutral placement blend |
| --- | ---: | ---: | ---: |
| Off | 0 m | 0 m | 0% |
| Light | 0.06 m | Up to 0.15 m lateral | 6% |
| Standard | 0.125 m | Up to 0.25 m lateral | 12% |

Backhands receive a small additional outward allowance and placement blend to
compensate for the cross-body first-person reach. Corrections are independently
bounded on the lateral, vertical, and depth axes, and retain residual error
rather than snapping the racket to the shuttle.

Placement guidance applies only to low-confidence, opponent-directed shots. It
rotates horizontal velocity modestly toward a profile-appropriate safe area
without changing speed or vertical launch. A confident swipe, any meaningful
overcharge, a backward shot, or disabled assistance preserves the player's
velocity exactly. The player must still prepare the stroke, release it in time,
and produce a valid swept collision.

## Debugging

The physics overlay can be toggled with the configured `Physics overlay` action
(`F3` by default). It shows:

- Fixed simulation frequency.
- Shuttle phase and position.
- Current speed.
- Aerodynamic length.
- Actual trajectory trail.
- Current velocity direction and scaled magnitude.

## Sources

- B. Darbois Texier, C. Cohen, D. Quéré, C. Clanet, “Shuttlecock dynamics,”
  Procedia Engineering 34 (2012), 176-181:
  https://doi.org/10.1016/j.proeng.2012.04.031
- Open-access publisher copy:
  https://orbi.uliege.be/bitstream/2268/173879/1/1-s2.0-S187770581201644X-main.pdf
- C. Cohen et al., “The physics of badminton,” New Journal of Physics 17
  (2015), 063001:
  https://doi.org/10.1088/1367-2630/17/6/063001
- A. J. Cooke, “Shuttlecock aerodynamics,” Sports Engineering 2 (1999), 85-96:
  https://doi.org/10.1046/j.1460-2687.1999.00023.x
