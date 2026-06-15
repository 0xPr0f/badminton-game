import assert from "node:assert/strict";
import test from "node:test";
import {
  awardRallyPoint,
  createMatchState,
  hasWonGame,
  prepareNextRally,
  resolveRallyWinner,
  serviceCourtSide,
} from "../src/simulation/matchRules.ts";

test("rally scoring awards every point and transfers service", () => {
  let state = createMatchState("player");
  state = awardRallyPoint(state, "opponent", "1 Game");

  assert.equal(state.opponentPoints, 1);
  assert.equal(state.server, "opponent");
  assert.equal(state.phase, "between-rallies");
  assert.equal(serviceCourtSide(state), "left");
  state = prepareNextRally(state);
  assert.equal(state.phase, "rally");
  assert.equal(state.pointWinner, null);
});

test("games require two clear points and cap at thirty", () => {
  assert.equal(hasWonGame(21, 20), false);
  assert.equal(hasWonGame(22, 20), true);
  assert.equal(hasWonGame(29, 29), false);
  assert.equal(hasWonGame(30, 29), true);
});

test("best-of-three retains games and prepares the next game", () => {
  let state = {
    ...createMatchState(),
    playerPoints: 20,
    opponentPoints: 12,
  };
  state = awardRallyPoint(state, "player", "Best of 3");

  assert.equal(state.playerGames, 1);
  assert.equal(state.phase, "between-games");
  state = prepareNextRally(state);
  assert.equal(state.gameNumber, 2);
  assert.equal(state.playerPoints, 0);
  assert.equal(state.opponentPoints, 0);
  assert.equal(state.server, "player");
});

test("single-game match ends when its game is won", () => {
  const state = awardRallyPoint(
    {
      ...createMatchState(),
      playerPoints: 20,
      opponentPoints: 8,
    },
    "player",
    "1 Game",
  );

  assert.equal(state.playerGames, 1);
  assert.equal(state.phase, "match-over");
  assert.equal(state.matchWinner, "player");
});

test("rally outcomes assign in, out, and net points to the correct side", () => {
  assert.equal(
    resolveRallyWinner({
      result: "landed",
      inBounds: true,
      landingZ: -4,
      lastHitter: "player",
    }),
    "player",
  );
  assert.equal(
    resolveRallyWinner({
      result: "landed",
      inBounds: false,
      landingZ: -8,
      lastHitter: "player",
    }),
    "opponent",
  );
  assert.equal(
    resolveRallyWinner({
      result: "net",
      landingZ: 0,
      lastHitter: "opponent",
    }),
    "player",
  );
});
