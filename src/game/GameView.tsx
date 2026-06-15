import { Crosshair } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatBindingLabel } from "../settings/playerSettings";
import type { ControlsSettings, InputAction } from "../settings/playerSettings";
import { BadmintonScene } from "./BadmintonScene";
import type { GameSceneStatus } from "./BadmintonScene";
import { INITIAL_GAME_TELEMETRY } from "./gameTelemetry";
import type { GameTelemetry } from "./gameTelemetry";
import { GameplayHud } from "./GameplayHud";
import { GameplayOverlay } from "./GameplayOverlay";
import type { MatchConfig, Quality } from "./types";

type Props = {
  match: MatchConfig;
  quality: Quality;
  racketColor: string;
  controls: ControlsSettings;
  audioVolume: number;
  onExit: () => void;
};

export function GameView({
  match,
  quality,
  racketColor,
  controls,
  audioVolume,
  onExit,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BadmintonScene | null>(null);
  const [status, setStatus] = useState<GameSceneStatus | "loading">("loading");
  const [fps, setFps] = useState(0);
  const [telemetry, setTelemetry] = useState<GameTelemetry>(INITIAL_GAME_TELEMETRY);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    let active = true;
    let scene: BadmintonScene | null = null;
    const startupFrame = window.requestAnimationFrame(() => {
      if (!active) return;
      try {
        scene = new BadmintonScene({
          container,
          match,
          quality,
          racketColor,
          controls,
          audioVolume,
          onStatusChange: (nextStatus) => {
            if (active) setStatus(nextStatus);
          },
          onFpsChange: (nextFps) => {
            if (active) setFps(nextFps);
          },
          onTelemetryChange: (nextTelemetry) => {
            if (active) setTelemetry(nextTelemetry);
          },
        });
        sceneRef.current = scene;
        void scene.initialize();
      } catch (error) {
        console.error("Failed to initialize the badminton scene.", error);
        setStatus("error");
      }
    });

    return () => {
      active = false;
      window.cancelAnimationFrame(startupFrame);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, [audioVolume, controls, match, quality, racketColor]);

  const enterCourt = () => sceneRef.current?.lock();
  const resetPosition = () => {
    sceneRef.current?.resetPlayer();
    sceneRef.current?.lock();
  };
  const gameplayVisible = status === "playing" || status === "cursor-free";
  const bindingLabel = (action: InputAction) =>
    formatBindingLabel(controls.bindings[action]);

  return (
    <main className="gameplay-shell">
      <div ref={containerRef} className="gameplay-viewport" />

      {gameplayVisible && (
        <GameplayHud
          status={status}
          match={match}
          quality={quality}
          controls={controls}
          fps={fps}
          telemetry={telemetry}
        />
      )}

      {!gameplayVisible && (
        <GameplayOverlay
          status={status}
          match={match}
          bindingLabel={bindingLabel}
          onEnterCourt={enterCourt}
          onResetPosition={resetPosition}
          onExit={onExit}
        />
      )}

      <div className="game-corner-brand">
        <Crosshair size={19} />
        <span><strong>SHUTTLE</strong><small>PLAYABLE SLICE // 01</small></span>
      </div>
    </main>
  );
}
