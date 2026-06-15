import type { AimAssistMode } from "../settings/playerSettings";
import type {
  ContactQuality,
  ShuttleOutcome,
  ShuttlePhase,
  Vec3,
} from "../simulation/shuttlecock";
import type { StrokeSide, StrokeType } from "../simulation/strokeProfiles";
import type {
  MatchPhase,
  RallySide,
} from "../simulation/matchRules";
import type { OpponentPhase } from "../simulation/aiOpponent";

export type StrokePhase = "idle" | "charging" | "swinging";

export type GameTelemetry = {
  phase: ShuttlePhase;
  outcome: ShuttleOutcome;
  speedMps: number;
  contactSpeedMps: number;
  flightTime: number;
  position: Vec3;
  contactQuality: ContactQuality | null;
  debugEnabled: boolean;
  strokePhase: StrokePhase;
  strokePower: number;
  strokeOvercharge: number;
  strokeLateral: number;
  strokeVertical: number;
  strokeAccuracy: number;
  strokeSpin: number;
  jumpHeight: number;
  grounded: boolean;
  contactAirborne: boolean;
  shotType: StrokeType | "serve";
  strokeSide: StrokeSide;
  strokeContactHeightM: number;
  strokeContactLateralM: number;
  recoverySeconds: number;
  recoveryProgress: number;
  trainingFeedLabel: string;
  landingSamples: number;
  aimAssist: AimAssistMode;
  assistActive: boolean;
  assistCorrectionM: number;
  placementAssistActive: boolean;
  interceptSeconds: number | null;
  playerPoints: number;
  opponentPoints: number;
  playerGames: number;
  opponentGames: number;
  gameNumber: number;
  server: RallySide;
  matchPhase: MatchPhase;
  pointWinner: RallySide | null;
  matchWinner: RallySide | null;
  opponentPhase: OpponentPhase;
  opponentDecision: StrokeType | "serve" | null;
  opponentInterceptSeconds: number | null;
  opponentPosition: Vec3;
};

export const INITIAL_GAME_TELEMETRY: GameTelemetry = {
  phase: "held",
  outcome: "ready",
  speedMps: 0,
  contactSpeedMps: 0,
  flightTime: 0,
  position: { x: 0, y: 0, z: 0 },
  contactQuality: null,
  debugEnabled: false,
  strokePhase: "idle",
  strokePower: 0,
  strokeOvercharge: 0,
  strokeLateral: 0,
  strokeVertical: 0,
  strokeAccuracy: 0,
  strokeSpin: 0,
  jumpHeight: 0,
  grounded: true,
  contactAirborne: false,
  shotType: "serve",
  strokeSide: "forehand",
  strokeContactHeightM: 0,
  strokeContactLateralM: 0,
  recoverySeconds: 0,
  recoveryProgress: 1,
  trainingFeedLabel: "Overhead attack",
  landingSamples: 0,
  aimAssist: "Standard",
  assistActive: false,
  assistCorrectionM: 0,
  placementAssistActive: false,
  interceptSeconds: null,
  playerPoints: 0,
  opponentPoints: 0,
  playerGames: 0,
  opponentGames: 0,
  gameNumber: 1,
  server: "player",
  matchPhase: "rally",
  pointWinner: null,
  matchWinner: null,
  opponentPhase: "home",
  opponentDecision: null,
  opponentInterceptSeconds: null,
  opponentPosition: { x: 0, y: 0, z: -4.75 },
};
