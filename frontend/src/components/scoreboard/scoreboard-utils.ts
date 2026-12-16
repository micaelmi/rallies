import { getApiBaseUrl } from "@/lib/api/config";

export type MatchFormat = "SINGLES" | "DOUBLES";
export type BestOfSets = 1 | 3 | 5 | 7;
export type ScoringSide = "A" | "B";

export interface CompletedGameView {
  gameNumber: number;
  team1Points: number;
  team2Points: number;
}

export interface EphemeralRoomView {
  sessionId: string;
  ownerId: string;
  matchFormat: MatchFormat;
  bestOf: BestOfSets;
  isPrivate: boolean;
  broadcastUnlocked: boolean;
  status: "LIVE" | "PAUSED" | "FINISHED";
  playerAIds: string[];
  playerBIds: string[];
  playerANames: string[];
  playerBNames: string[];
  currentGameNumber: number;
  pointsA: number;
  pointsB: number;
  setsWonA: number;
  setsWonB: number;
  completedGames: CompletedGameView[];
  initialServerSide: ScoringSide;
  currentServerSide: ScoringSide;
  sidesSwapped?: boolean;
  canControl?: boolean;
  isDeuce: boolean;
  gamePointSide: ScoringSide | null;
  matchPointSide: ScoringSide | null;
  matchWinnerSide: ScoringSide | null;
  updatedAt: string;
}

export interface MatchParticipantHistoryView {
  id: string;
  team: number;
  position: number | null;
  participantType: "USER" | "GUEST";
  userId: string | null;
  displayName: string;
}

export interface MatchHistoryItemView {
  id: string;
  format: MatchFormat;
  bestOf: number;
  status: string;
  createdAt: string;
  participants: MatchParticipantHistoryView[];
  games: CompletedGameView[];
}

export interface PaginatedMatchHistoryView {
  items: MatchHistoryItemView[];
  page: number;
  limit: number;
  total: number;
}

export type ScoreboardServerMessage =
  | { type: "room_state"; room: EphemeralRoomView }
  | { type: "point_scored"; room: EphemeralRoomView }
  | { type: "broadcast_unlocked"; room: EphemeralRoomView }
  | { type: "set_finished"; set: CompletedGameView; room: EphemeralRoomView }
  | { type: "error"; code: string }
  | {
      type: "match_finished";
      match: {
        matchId: string | null;
        saved?: boolean;
        sessionId: string;
        finalScoreA: number;
        finalScoreB: number;
        games: CompletedGameView[];
      };
    };

export const BROADCAST_UPGRADE_COST = 20;

export function getScoreboardWsUrl(sessionId: string, token?: string | null): string {
  const apiBase = getApiBaseUrl().replace(/\/+$/, "");
  const wsBase = apiBase.replace(/^http/i, "ws");
  const url = new URL(`${wsBase}/scoreboard/live/${encodeURIComponent(sessionId)}`);
  if (token) {
    url.searchParams.set("token", token);
  }
  return url.toString();
}

function flipSide(side: ScoringSide): ScoringSide {
  return side === "A" ? "B" : "A";
}

export function computeCurrentServer(
  pointsA: number,
  pointsB: number,
  initialServerSide: ScoringSide
): ScoringSide {
  const totalPoints = pointsA + pointsB;
  if (pointsA >= 10 && pointsB >= 10) {
    const deuceTurns = totalPoints - 20;
    return deuceTurns % 2 === 0 ? initialServerSide : flipSide(initialServerSide);
  }
  const serviceBlock = Math.floor(totalPoints / 2);
  return serviceBlock % 2 === 0 ? initialServerSide : flipSide(initialServerSide);
}

function isGamePointFor(leaderPoints: number, trailerPoints: number): boolean {
  return leaderPoints >= 10 && leaderPoints - trailerPoints >= 1;
}

export function computePointIndicators(
  pointsA: number,
  pointsB: number,
  setsWonA: number,
  setsWonB: number,
  bestOf: number
): {
  isDeuce: boolean;
  gamePointSide: ScoringSide | null;
  matchPointSide: ScoringSide | null;
} {
  const deuce = pointsA >= 10 && pointsB >= 10 && pointsA === pointsB;
  const setsToWin = Math.floor(bestOf / 2) + 1;

  let gamePointSide: ScoringSide | null = null;
  if (isGamePointFor(pointsA, pointsB)) {
    gamePointSide = "A";
  } else if (isGamePointFor(pointsB, pointsA)) {
    gamePointSide = "B";
  }

  let matchPointSide: ScoringSide | null = null;
  if (gamePointSide === "A" && setsWonA + 1 >= setsToWin) {
    matchPointSide = "A";
  } else if (gamePointSide === "B" && setsWonB + 1 >= setsToWin) {
    matchPointSide = "B";
  }

  return { isDeuce: deuce, gamePointSide, matchPointSide };
}

export function applyOptimisticPoint(
  room: EphemeralRoomView,
  scoringSide: ScoringSide,
  pointsDelta: 1 | -1
): EphemeralRoomView {
  if (room.status === "FINISHED" || room.matchWinnerSide !== null) {
    return room;
  }

  const nextPointsA =
    scoringSide === "A" ? Math.max(0, room.pointsA + pointsDelta) : room.pointsA;
  const nextPointsB =
    scoringSide === "B" ? Math.max(0, room.pointsB + pointsDelta) : room.pointsB;

  if (nextPointsA === room.pointsA && nextPointsB === room.pointsB) {
    return room;
  }

  let setWinner: ScoringSide | null = null;
  if (pointsDelta > 0) {
    if (nextPointsA >= 11 && nextPointsA - nextPointsB >= 2) {
      setWinner = "A";
    } else if (nextPointsB >= 11 && nextPointsB - nextPointsA >= 2) {
      setWinner = "B";
    }
  }

  if (setWinner) {
    const completedSet: CompletedGameView = {
      gameNumber: room.currentGameNumber,
      team1Points: nextPointsA,
      team2Points: nextPointsB
    };
    const nextCompletedGames = [...(room.completedGames ?? []), completedSet];
    const nextSetsWonA = room.setsWonA + (setWinner === "A" ? 1 : 0);
    const nextSetsWonB = room.setsWonB + (setWinner === "B" ? 1 : 0);
    const setsToWin = Math.floor(room.bestOf / 2) + 1;

    const matchWinnerSide: ScoringSide | null =
      nextSetsWonA >= setsToWin ? "A" : nextSetsWonB >= setsToWin ? "B" : null;

    const nextInitialServer = flipSide(room.initialServerSide);
    const nextSidesSwapped = matchWinnerSide
      ? Boolean(room.sidesSwapped)
      : !room.sidesSwapped;
    const nextGameNumber = matchWinnerSide ? room.currentGameNumber : room.currentGameNumber + 1;

    return {
      ...room,
      currentGameNumber: nextGameNumber,
      pointsA: matchWinnerSide ? nextPointsA : 0,
      pointsB: matchWinnerSide ? nextPointsB : 0,
      setsWonA: nextSetsWonA,
      setsWonB: nextSetsWonB,
      completedGames: nextCompletedGames,
      initialServerSide: matchWinnerSide ? room.initialServerSide : nextInitialServer,
      currentServerSide: matchWinnerSide ? room.currentServerSide : nextInitialServer,
      sidesSwapped: nextSidesSwapped,
      isDeuce: false,
      gamePointSide: null,
      matchPointSide: null,
      matchWinnerSide,
      updatedAt: new Date().toISOString()
    };
  }

  const indicators = computePointIndicators(
    nextPointsA,
    nextPointsB,
    room.setsWonA,
    room.setsWonB,
    room.bestOf
  );

  return {
    ...room,
    pointsA: nextPointsA,
    pointsB: nextPointsB,
    currentServerSide: computeCurrentServer(nextPointsA, nextPointsB, room.initialServerSide),
    isDeuce: indicators.isDeuce,
    gamePointSide: indicators.gamePointSide,
    matchPointSide: indicators.matchPointSide,
    updatedAt: new Date().toISOString()
  };
}

export function formatTeamLabel(names: string[], fallback: string): string {
  const cleaned = names.map((name) => name.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned.join(" / ") : fallback;
}

export function summarizeMatchHistory(match: MatchHistoryItemView): {
  teamANames: string[];
  teamBNames: string[];
  finalScoreA: number;
  finalScoreB: number;
  winner: ScoringSide | null;
} {
  const participants = match.participants ?? [];
  const games = match.games ?? [];

  const teamANames = participants.filter((p) => p.team === 1).map((p) => p.displayName);
  const teamBNames = participants.filter((p) => p.team === 2).map((p) => p.displayName);

  const finalScoreA = games.filter((g) => g.team1Points > g.team2Points).length;
  const finalScoreB = games.filter((g) => g.team2Points > g.team1Points).length;
  const winner: ScoringSide | null =
    finalScoreA > finalScoreB ? "A" : finalScoreB > finalScoreA ? "B" : null;

  return { teamANames, teamBNames, finalScoreA, finalScoreB, winner };
}
