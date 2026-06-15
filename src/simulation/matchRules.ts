export type RallySide = "player" | "opponent";
export type MatchFormat = "1 Game" | "Best of 3";
export type MatchPhase =
  | "rally"
  | "between-rallies"
  | "between-games"
  | "match-over";

export type MatchState = {
  playerPoints: number;
  opponentPoints: number;
  playerGames: number;
  opponentGames: number;
  gameNumber: number;
  server: RallySide;
  phase: MatchPhase;
  pointWinner: RallySide | null;
  matchWinner: RallySide | null;
  rallyCount: number;
};

const gamesRequired = (format: MatchFormat) => (format === "Best of 3" ? 2 : 1);

export function createMatchState(server: RallySide = "player"): MatchState {
  return {
    playerPoints: 0,
    opponentPoints: 0,
    playerGames: 0,
    opponentGames: 0,
    gameNumber: 1,
    server,
    phase: "rally",
    pointWinner: null,
    matchWinner: null,
    rallyCount: 0,
  };
}

export function hasWonGame(points: number, opponentPoints: number) {
  return (
    (points >= 21 && points - opponentPoints >= 2) ||
    points >= 30
  );
}

export function awardRallyPoint(
  state: MatchState,
  winner: RallySide,
  format: MatchFormat,
): MatchState {
  if (state.phase === "match-over") return state;

  const next = {
    ...state,
    playerPoints: state.playerPoints + Number(winner === "player"),
    opponentPoints: state.opponentPoints + Number(winner === "opponent"),
    server: winner,
    pointWinner: winner,
    rallyCount: state.rallyCount + 1,
    phase: "between-rallies" as MatchPhase,
  };
  const winnerPoints =
    winner === "player" ? next.playerPoints : next.opponentPoints;
  const loserPoints =
    winner === "player" ? next.opponentPoints : next.playerPoints;
  if (!hasWonGame(winnerPoints, loserPoints)) return next;

  if (winner === "player") next.playerGames += 1;
  else next.opponentGames += 1;

  const winnerGames =
    winner === "player" ? next.playerGames : next.opponentGames;
  if (winnerGames >= gamesRequired(format)) {
    next.phase = "match-over";
    next.matchWinner = winner;
  } else {
    next.phase = "between-games";
  }
  return next;
}

export function prepareNextRally(state: MatchState): MatchState {
  if (state.phase === "match-over" || state.phase === "rally") return state;
  const betweenGames = state.phase === "between-games";
  return {
    ...state,
    playerPoints: betweenGames ? 0 : state.playerPoints,
    opponentPoints: betweenGames ? 0 : state.opponentPoints,
    gameNumber: betweenGames ? state.gameNumber + 1 : state.gameNumber,
    phase: "rally",
    pointWinner: null,
  };
}

export function serviceCourtSide(
  state: MatchState,
  server: RallySide = state.server,
) {
  const points =
    server === "player" ? state.playerPoints : state.opponentPoints;
  return points % 2 === 0 ? "right" : "left";
}

export function resolveRallyWinner({
  result,
  inBounds,
  landingZ,
  lastHitter,
}: {
  result: "landed" | "net";
  inBounds?: boolean;
  landingZ: number;
  lastHitter: RallySide | null;
}): RallySide | null {
  if (result === "landed" && inBounds) {
    return landingZ < 0 ? "player" : "opponent";
  }
  if (lastHitter === "player") return "opponent";
  if (lastHitter === "opponent") return "player";
  return null;
}
