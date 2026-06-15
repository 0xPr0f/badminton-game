import {
  ArrowLeft,
  Crosshair,
  MousePointer2,
  Move,
  MoveUp,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import type { InputAction } from "../settings/playerSettings";
import type { GameSceneStatus } from "./BadmintonScene";
import type { MatchConfig } from "./types";

type Props = {
  status: GameSceneStatus | "loading";
  match: MatchConfig;
  bindingLabel: (action: InputAction) => string;
  onEnterCourt: () => void;
  onResetPosition: () => void;
  onExit: () => void;
};

export function GameplayOverlay({
  status,
  match,
  bindingLabel,
  onEnterCourt,
  onResetPosition,
  onExit,
}: Props) {
  return (
    <div className="game-overlay">
      <span className="overlay-grid" />

      {status === "loading" && (
        <section className="loading-panel">
          <span className="loading-mark"><i /><i /><i /></span>
          <small>PREPARING FOUNDRY ARENA</small>
          <div className="loading-track"><i /></div>
          <p>Loading court lighting and player equipment</p>
        </section>
      )}

      {status === "ready" && (
        <section className="entry-panel">
          <div className="entry-kicker"><span /> COURT READY</div>
          <h1>ENTER THE<br /><em>FOUNDRY.</em></h1>
          <p>
            Hold the swing input to build power. Swipe while holding to shape the
            return, then release before the meter enters overpower.
          </p>
          <button className="game-primary-button" onClick={onEnterCourt}>
            <Play size={18} fill="currentColor" />
            Enter court
          </button>
          <div className="entry-controls">
            <span>
              <Move size={19} />
              <strong>
                {bindingLabel("moveForward")} {bindingLabel("moveLeft")}{" "}
                {bindingLabel("moveBackward")} {bindingLabel("moveRight")}
              </strong>
              <small>Move</small>
            </span>
            <span><MousePointer2 size={19} /><strong>MOUSE</strong><small>Look</small></span>
            <span>
              <Crosshair size={19} />
              <strong>{bindingLabel("primarySwing")}</strong>
              <small>Hold + swipe</small>
            </span>
            <span>
              <MoveUp size={19} />
              <strong>{bindingLabel("jump")}</strong>
              <small>Jump</small>
            </span>
            <span>
              <Pause size={19} />
              <strong>{bindingLabel("pause")}</strong>
              <small>Pause</small>
            </span>
          </div>
        </section>
      )}

      {status === "paused" && (
        <section className="pause-panel">
          <div className="entry-kicker"><span /> MATCH SUSPENDED</div>
          <h1>PAUSED</h1>
          <p>{match.mode} // {match.difficulty} // {match.format}</p>
          <div className="pause-actions">
            <button className="game-primary-button" onClick={onEnterCourt}>
              <Play size={18} fill="currentColor" />
              Resume
            </button>
            <button onClick={onResetPosition}>
              <RotateCcw size={17} />
              Reset position
            </button>
            <button onClick={onExit}>
              <ArrowLeft size={17} />
              Return to menu
            </button>
          </div>
        </section>
      )}

      {(status === "unsupported" || status === "error") && (
        <section className="pause-panel">
          <div className="entry-kicker"><span /> COURT UNAVAILABLE</div>
          <h1>{status === "unsupported" ? "POINTER LOCK REQUIRED" : "WEBGL ERROR"}</h1>
          <p>
            {status === "unsupported"
              ? "Use a current desktop browser with Pointer Lock support."
              : "The 3D renderer could not start on this device."}
          </p>
          <button className="game-primary-button" onClick={onExit}>
            <ArrowLeft size={18} />
            Return to menu
          </button>
        </section>
      )}
    </div>
  );
}
