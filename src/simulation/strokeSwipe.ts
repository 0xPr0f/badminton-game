export type SwipeVector = {
  x: number;
  y: number;
  distance: number;
};

type SwipeSample = {
  x: number;
  y: number;
  timeMs: number;
};

const SWIPE_WINDOW_MS = 170;
const MAX_SWIPE_DISTANCE = 240;
const REPLACEMENT_MARGIN_PX = 6;

function clampVector(x: number, y: number): SwipeVector {
  const distance = Math.hypot(x, y);
  if (distance <= MAX_SWIPE_DISTANCE) return { x, y, distance };
  const scale = MAX_SWIPE_DISTANCE / distance;
  return {
    x: x * scale,
    y: y * scale,
    distance: MAX_SWIPE_DISTANCE,
  };
}

export class StrokeSwipeTracker {
  private readonly samples: SwipeSample[] = [];
  private best: SwipeVector = { x: 0, y: 0, distance: 0 };

  reset() {
    this.samples.length = 0;
    this.best = { x: 0, y: 0, distance: 0 };
  }

  addMovement(x: number, y: number, timeMs: number) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (Math.abs(x) + Math.abs(y) < 0.1) return;

    this.samples.push({ x, y, timeMs });
    const cutoff = timeMs - SWIPE_WINDOW_MS;
    while (this.samples[0]?.timeMs < cutoff) this.samples.shift();

    let windowX = 0;
    let windowY = 0;
    for (const sample of this.samples) {
      const age = Math.max(0, timeMs - sample.timeMs);
      const weight = 0.55 + 0.45 * (1 - age / SWIPE_WINDOW_MS);
      windowX += sample.x * weight;
      windowY += sample.y * weight;
    }

    const candidate = clampVector(windowX, windowY);
    if (candidate.distance >= this.best.distance + REPLACEMENT_MARGIN_PX) {
      this.best = candidate;
    }
  }

  getMovement(): SwipeVector {
    return { ...this.best };
  }
}
