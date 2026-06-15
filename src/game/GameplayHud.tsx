import { Gauge, MousePointer2 } from "lucide-react";
import type { CSSProperties } from "react";
import type { ControlsSettings, InputAction } from "../settings/playerSettings";
import { formatBindingLabel } from "../settings/playerSettings";
import type { GameSceneStatus } from "./BadmintonScene";
import type { GameTelemetry } from "./gameTelemetry";
import type { MatchConfig, Quality } from "./types";

type Props = {
  status: GameSceneStatus;
  match: MatchConfig;
  quality: Quality;
  controls: ControlsSettings;
  fps: number;
  telemetry: GameTelemetry;
};

export function GameplayHud({
  status,
  match,
  quality,
  controls,
  fps,
  telemetry,
}: Props) {
  const bindingLabel = (action: InputAction) =>
    formatBindingLabel(controls.bindings[action]);
  const shuttleStateLabel =
    telemetry.outcome === "in"
      ? "IN"
      : telemetry.outcome === "out"
        ? "OUT"
        : telemetry.outcome === "net"
          ? "NET"
          : telemetry.phase === "held"
            ? "READY TO SERVE"
            : "SHUTTLE IN PLAY";
  const timingCue =
    telemetry.interceptSeconds === null || telemetry.aimAssist === "Off"
      ? null
      : telemetry.interceptSeconds > 0.72
        ? { label: "TRACK", detail: "Center the incoming shuttle" }
        : telemetry.interceptSeconds > 0.28
          ? { label: "HOLD + SWIPE", detail: "Charge power and shape the return" }
          : { label: "RELEASE", detail: "Commit to contact" };
  const chargeState =
    telemetry.strokeOvercharge > 0
      ? "OVERPOWER"
      : telemetry.strokePower >= 0.82
        ? "RELEASE WINDOW"
        : "CHARGING";
  const swipeDepth = telemetry.strokeVertical * telemetry.strokeAccuracy;
  const swipeWidth = telemetry.strokeLateral * telemetry.strokeAccuracy;
  const shotShape =
    swipeDepth <= -0.82
      ? "OWN HALF"
      : swipeDepth <= -0.32
        ? "SHORT"
        : swipeDepth >= 0.58
          ? "DEEP"
          : Math.abs(swipeWidth) >= 0.62
            ? swipeWidth > 0
              ? "WIDE RIGHT"
              : "WIDE LEFT"
            : telemetry.strokeAccuracy > 0.05
              ? "SHAPED"
              : "NEUTRAL";
  const spinLabel =
    Math.abs(telemetry.strokeSpin) < 0.15
      ? null
      : telemetry.strokeSpin > 0
        ? "RIGHT SPIN"
        : "LEFT SPIN";
  const shotLabel = telemetry.shotType.toUpperCase();
  const sideLabel = telemetry.strokeSide.toUpperCase();
  const strokeMeterStyle = {
    "--stroke-power": `${Math.round(telemetry.strokePower * 100)}%`,
    "--stroke-overcharge": `${Math.round(telemetry.strokeOvercharge * 100)}%`,
    "--stroke-x": `${telemetry.strokeLateral * 32}px`,
    "--stroke-y": `${-telemetry.strokeVertical * 32}px`,
    "--stroke-angle": `${Math.atan2(
      telemetry.strokeLateral,
      telemetry.strokeVertical || 0.0001,
    )}rad`,
  } as CSSProperties;

  return (
    <div className="gameplay-hud">
      <header className="match-hud">
        <div className="hud-mode">
          <small>{match.mode}</small>
          <strong>FOUNDRY // COURT 01</strong>
        </div>
        <div className="hud-score">
          <span>
            <small>{telemetry.server === "player" ? "● " : ""}YOU</small>
            <strong>{telemetry.playerPoints}</strong>
          </span>
          <i>
            GAME {telemetry.gameNumber}
            {match.format === "Best of 3"
              ? ` // ${telemetry.playerGames}-${telemetry.opponentGames}`
              : ""}
          </i>
          <span>
            <small>
              {telemetry.server === "opponent" ? "● " : ""}
              CPU // {match.difficulty}
            </small>
            <strong>{telemetry.opponentPoints}</strong>
          </span>
        </div>
        <div className="hud-performance">
          <Gauge size={17} />
          <span>{fps || "--"} FPS</span>
          <i />
          <span>{Math.round(telemetry.speedMps * 3.6)} KM/H</span>
          <i />
          <span>{quality}</span>
        </div>
      </header>

      {status === "playing" && (
        <div className={`game-reticle ${telemetry.assistActive ? "assist-active" : ""}`}>
          <span />
          <i />
        </div>
      )}
      <div className="court-state">
        <span>
          {match.mode === "Exhibition"
            ? `MATCH PLAY // CPU ${match.difficulty}`
            : `SHUTTLE LAB // ${telemetry.trainingFeedLabel}`}
        </span>
        <strong>{status === "cursor-free" ? "CURSOR RELEASED" : shuttleStateLabel}</strong>
      </div>
      <div className="game-control-strip">
        <span>
          <kbd>{bindingLabel("moveForward")}</kbd>
          <kbd>{bindingLabel("moveLeft")}</kbd>
          <kbd>{bindingLabel("moveBackward")}</kbd>
          <kbd>{bindingLabel("moveRight")}</kbd>
          Move
        </span>
        <span><kbd>{bindingLabel("sprint")}</kbd> Sprint</span>
        <span><kbd>{bindingLabel("jump")}</kbd> Jump</span>
        <span><MousePointer2 size={15} /> Look</span>
        <span><kbd>{bindingLabel("primarySwing")}</kbd> Hold power / swipe aim</span>
        <span><kbd>{bindingLabel("serveReset")}</kbd> Reset</span>
        <span><kbd>{bindingLabel("trainingFeed")}</kbd> Feed</span>
        <span><kbd>{bindingLabel("toggleDebug")}</kbd> Physics</span>
        <span><kbd>{bindingLabel("temporaryCursor")}</kbd> Hold for cursor</span>
        <span><kbd>{bindingLabel("pause")}</kbd> Pause</span>
      </div>

      {telemetry.strokePhase === "charging" && (
        <div
          className={`stroke-meter ${telemetry.strokeOvercharge > 0 ? "overcharged" : ""}`}
          style={strokeMeterStyle}
        >
          <div className="stroke-meter-heading">
            <span>{sideLabel} {shotLabel} // {chargeState}</span>
            <strong>{Math.round(telemetry.strokePower * 100)}%</strong>
          </div>
          <div className="stroke-vector">
            <i />
            <span />
          </div>
          <div className="stroke-power-track"><i /></div>
          <div className="stroke-overcharge-track"><i /></div>
          <small>
            {telemetry.strokeOvercharge > 0
              ? `Overpower +${Math.round(telemetry.strokeOvercharge * 100)}% // shot may travel out`
              : telemetry.strokeAccuracy > 0.05
                ? `${shotShape}${spinLabel ? ` // ${spinLabel}` : ""} // swipe ${Math.round(telemetry.strokeAccuracy * 100)}%`
                : "Hold sets power // swipe adjusts shot direction"}
          </small>
        </div>
      )}

      {telemetry.recoverySeconds > 0.03 && (
        <div className="stroke-recovery">
          <span>
            <small>RECOVERING</small>
            <strong>{shotLabel}</strong>
          </span>
          <i><b style={{ width: `${Math.round(telemetry.recoveryProgress * 100)}%` }} /></i>
        </div>
      )}

      {timingCue && telemetry.phase === "flight" && (
        <div className={`training-timing-cue ${timingCue.label === "RELEASE" ? "release" : ""}`}>
          <small>{telemetry.trainingFeedLabel} // AIM ASSIST {telemetry.aimAssist}</small>
          <strong>{timingCue.label}</strong>
          <span>{timingCue.detail}</span>
        </div>
      )}

      {telemetry.contactQuality && telemetry.flightTime < 0.55 && (
        <div className={`contact-feedback ${telemetry.contactQuality}`}>
          <small>
            {telemetry.contactAirborne ? "JUMP " : ""}
            {shotLabel} // {sideLabel}
            {telemetry.placementAssistActive ? " // GUIDED" : ""}
          </small>
          <strong>{telemetry.contactQuality}</strong>
          <span>{Math.round(telemetry.contactSpeedMps * 3.6)} km/h</span>
        </div>
      )}

      {match.mode === "Exhibition" &&
        telemetry.matchPhase !== "rally" && (
          <div className="contact-feedback good">
            <small>
              {telemetry.matchPhase === "match-over"
                ? "MATCH COMPLETE"
                : telemetry.matchPhase === "between-games"
                  ? `GAME ${telemetry.gameNumber}`
                  : "RALLY"}
            </small>
            <strong>
              {(telemetry.matchWinner ?? telemetry.pointWinner) === "player"
                ? "YOU WIN"
                : "CPU WINS"}
            </strong>
            <span>
              {telemetry.playerPoints} - {telemetry.opponentPoints}
            </span>
          </div>
        )}

      {telemetry.debugEnabled && (
        <div className="physics-debug-panel">
          <span>PHYSICS // 120 HZ</span>
          <dl>
            <div><dt>Phase</dt><dd>{telemetry.phase}</dd></div>
            <div><dt>Speed</dt><dd>{telemetry.speedMps.toFixed(2)} m/s</dd></div>
            <div><dt>Aero length</dt><dd>6.50 m</dd></div>
            <div><dt>Aim assist</dt><dd>{telemetry.aimAssist}</dd></div>
            <div>
              <dt>Contact assist</dt>
              <dd>{telemetry.assistCorrectionM.toFixed(2)} m</dd>
            </div>
            <div>
              <dt>Placement</dt>
              <dd>{telemetry.placementAssistActive ? "GUIDED" : "DIRECT"}</dd>
            </div>
            <div><dt>Stroke power</dt><dd>{Math.round(telemetry.strokePower * 100)}%</dd></div>
            <div><dt>Stroke</dt><dd>{sideLabel} {shotLabel}</dd></div>
            <div>
              <dt>Contact offset</dt>
              <dd>
                {telemetry.strokeContactLateralM.toFixed(2)} /{" "}
                {telemetry.strokeContactHeightM.toFixed(2)} m
              </dd>
            </div>
            <div><dt>Recovery</dt><dd>{telemetry.recoverySeconds.toFixed(2)} s</dd></div>
            <div><dt>Overcharge</dt><dd>{Math.round(telemetry.strokeOvercharge * 100)}%</dd></div>
            <div><dt>Spin</dt><dd>{telemetry.strokeSpin.toFixed(2)}</dd></div>
            <div><dt>Jump</dt><dd>{telemetry.jumpHeight.toFixed(2)} m</dd></div>
            <div><dt>Landings</dt><dd>{telemetry.landingSamples}</dd></div>
            {match.mode === "Exhibition" && (
              <>
                <div><dt>AI phase</dt><dd>{telemetry.opponentPhase}</dd></div>
                <div>
                  <dt>AI decision</dt>
                  <dd>{telemetry.opponentDecision ?? "NONE"}</dd>
                </div>
                <div>
                  <dt>AI intercept</dt>
                  <dd>
                    {telemetry.opponentInterceptSeconds === null
                      ? "--"
                      : `${telemetry.opponentInterceptSeconds.toFixed(2)} s`}
                  </dd>
                </div>
                <div>
                  <dt>AI position</dt>
                  <dd>
                    {telemetry.opponentPosition.x.toFixed(2)} /{" "}
                    {telemetry.opponentPosition.z.toFixed(2)}
                  </dd>
                </div>
              </>
            )}
            <div>
              <dt>Position</dt>
              <dd>
                {telemetry.position.x.toFixed(2)} / {telemetry.position.y.toFixed(2)} /{" "}
                {telemetry.position.z.toFixed(2)}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {status === "cursor-free" && (
        <div className="cursor-free-notice">
          <MousePointer2 size={18} />
          <span>
            <strong>Cursor released</strong>
            <small>Release {bindingLabel("temporaryCursor")} to return to camera control</small>
          </span>
        </div>
      )}
    </div>
  );
}
