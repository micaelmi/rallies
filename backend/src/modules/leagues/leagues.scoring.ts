import type {
  LeagueCategoryView,
  LeaguePlayerView,
  LeaguePlayerWithHints,
  PointSchemeRules,
  PodiumEntryView,
  PodiumGroupView,
  StageEntryForStandings,
  StandingsResponse,
  StandingsRowView,
  StandingsStageCell,
  TournamentStageView
} from "./leagues.types.js";

export const normalizePlayerName = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const attachDuplicateHints = (
  players: LeaguePlayerView[]
): LeaguePlayerWithHints[] =>
  players.map((player) => {
    const potentialDuplicates = players
      .filter((candidate) => {
        if (candidate.id === player.id) {
          return false;
        }
        if (candidate.normalizedName === player.normalizedName) {
          return true;
        }
        const aTokens = player.normalizedName.split(" ").filter(Boolean);
        const bTokens = candidate.normalizedName.split(" ").filter(Boolean);
        if (aTokens.length >= 2 && bTokens.length >= 2) {
          return (
            (player.normalizedName.includes(candidate.normalizedName) ||
              candidate.normalizedName.includes(player.normalizedName)) &&
            aTokens[0] === bTokens[0]
          );
        }
        return false;
      })
      .map((candidate) => ({
        id: candidate.id,
        displayName: candidate.displayName,
        clubName: candidate.clubName
      }));

    return {
      ...player,
      potentialDuplicates
    };
  });

export const resolvePointsForPlacement = (
  placement: number,
  isWalkover: boolean,
  rules: PointSchemeRules
): number => {
  if (isWalkover) {
    return 0;
  }

  const exactKey = String(placement);
  const exactPoints = rules.placements[exactKey];
  if (typeof exactPoints === "number" && Number.isFinite(exactPoints)) {
    return Math.max(0, Math.trunc(exactPoints));
  }

  const configuredRanks = Object.keys(rules.placements)
    .map((key) => Number(key))
    .filter((rank) => Number.isInteger(rank) && rank > 0)
    .sort((a, b) => a - b);

  const nextWorseTier = configuredRanks.find((rank) => rank >= placement);
  if (nextWorseTier !== undefined) {
    return Math.max(0, Math.trunc(rules.placements[String(nextWorseTier)] ?? rules.participation));
  }

  return Math.max(0, Math.trunc(rules.participation));
};

const matchesSearchTerm = (
  searchNormalized: string,
  fields: Array<string | null | undefined>
): boolean => {
  if (!searchNormalized) {
    return false;
  }
  const tokens = searchNormalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return false;
  }
  const haystack = normalizePlayerName(fields.filter(Boolean).join(" "));
  return tokens.every((token) => haystack.includes(token));
};

const toStageColumns = (
  stages: TournamentStageView[],
  entries: StageEntryForStandings[]
) => {
  const entryByTournament = new Map(entries.map((e) => [e.tournamentId, e]));
  return stages.map((stage) => ({
    tournamentId: stage.id,
    stageNumber: stage.stageNumber,
    name: stage.name,
    startsAt: stage.startsAt,
    status: stage.status,
    entryStatus: entryByTournament.get(stage.id)?.entryStatus ?? null
  }));
};

export const computeStageStandings = (params: {
  leagueId: string;
  leagueSlug: string;
  seasonId: string;
  seasonName: string;
  category: LeagueCategoryView;
  tournament: TournamentStageView;
  stages: TournamentStageView[];
  entries: StageEntryForStandings[];
  search?: string | undefined;
}): StandingsResponse => {
  const stageColumns = toStageColumns(params.stages, params.entries);
  const targetEntry = params.entries.find(
    (entry) => entry.tournamentId === params.tournament.id
  );

  if (!targetEntry || targetEntry.entryStatus === "CANCELLED_NO_QUORUM") {
    return {
      leagueId: params.leagueId,
      leagueSlug: params.leagueSlug,
      seasonId: params.seasonId,
      seasonName: params.seasonName,
      category: params.category,
      viewMode: "STAGE",
      tournamentId: params.tournament.id,
      entryStatus: targetEntry?.entryStatus ?? null,
      stages: stageColumns,
      podium: [],
      rows: []
    };
  }

  const isDoubles = params.category.matchFormat === "DOUBLES";
  const searchNormalized = normalizePlayerName(params.search ?? "");

  // Exclude Walkover rows so W.O. slots never produce ghost rows or podium entries
  const validResults = targetEntry.results
    .filter((row) => !row.isWalkover)
    .slice()
    .sort((a, b) => {
      if (a.placement !== b.placement) {
        return a.placement - b.placement;
      }
      if (b.pointsAwarded !== a.pointsAwarded) {
        return b.pointsAwarded - a.pointsAwarded;
      }
      return normalizePlayerName(a.leaguePlayerName).localeCompare(
        normalizePlayerName(b.leaguePlayerName)
      );
    });

  const placementCounts = new Map<number, number>();
  for (const row of validResults) {
    placementCounts.set(row.placement, (placementCounts.get(row.placement) ?? 0) + 1);
  }

  const rows: StandingsRowView[] = validResults.map((row) => {
    const partnerNames =
      isDoubles && row.partnerPlayerName ? [row.partnerPlayerName] : [];
    const displayLabel =
      isDoubles && row.partnerPlayerName
        ? `${row.leaguePlayerName} / ${row.partnerPlayerName}`
        : row.leaguePlayerName;

    const isMatched = matchesSearchTerm(searchNormalized, [
      row.leaguePlayerName,
      row.leaguePlayerClubName,
      row.partnerPlayerName,
      row.partnerPlayerClubName
    ]);

    return {
      rank: row.placement,
      isTied: (placementCounts.get(row.placement) ?? 0) > 1,
      playerId: row.leaguePlayerId,
      displayName: displayLabel,
      clubName: row.leaguePlayerClubName,
      linkedUserId: row.leaguePlayerLinkedUserId ?? null,
      avatarUrl: row.leaguePlayerAvatarUrl ?? null,
      partnerPlayerId: isDoubles ? row.partnerPlayerId : null,
      partnerDisplayName: isDoubles ? row.partnerPlayerName : null,
      partnerClubName: isDoubles ? row.partnerPlayerClubName : null,
      partnerLinkedUserId: isDoubles ? (row.partnerLinkedUserId ?? null) : null,
      partnerAvatarUrl: isDoubles ? (row.partnerAvatarUrl ?? null) : null,
      partnerNames,
      totalPoints: row.pointsAwarded,
      highestStagePoints: row.pointsAwarded,
      firstPlaceCount: row.placement === 1 ? 1 : 0,
      stagesAttended: 1,
      matchesSearch: isMatched,
      stageBreakdown: [
        {
          tournamentId: params.tournament.id,
          stageNumber: params.tournament.stageNumber,
          stageName: params.tournament.name,
          placement: row.placement,
          pointsAwarded: row.pointsAwarded,
          partnerPlayerId: isDoubles ? row.partnerPlayerId : null,
          partnerDisplayName: isDoubles ? row.partnerPlayerName : null
        }
      ]
    };
  });

  const podium: PodiumGroupView[] = ([1, 2, 3] as const)
    .map((rank) => {
      const entriesForRank: PodiumEntryView[] = validResults
        .filter((r) => r.placement === rank)
        .map((r) => ({
          playerId: r.leaguePlayerId,
          displayName: r.leaguePlayerName,
          clubName: r.leaguePlayerClubName,
          linkedUserId: r.leaguePlayerLinkedUserId ?? null,
          avatarUrl: r.leaguePlayerAvatarUrl ?? null,
          partnerPlayerId: isDoubles ? r.partnerPlayerId : null,
          partnerDisplayName: isDoubles ? r.partnerPlayerName : null,
          partnerClubName: isDoubles ? r.partnerPlayerClubName : null,
          partnerLinkedUserId: isDoubles ? (r.partnerLinkedUserId ?? null) : null,
          partnerAvatarUrl: isDoubles ? (r.partnerAvatarUrl ?? null) : null,
          partnerNames:
            isDoubles && r.partnerPlayerName ? [r.partnerPlayerName] : [],
          placement: r.placement,
          points: r.pointsAwarded
        }));

      return { rank, entries: entriesForRank };
    })
    .filter((group) => group.entries.length > 0);

  return {
    leagueId: params.leagueId,
    leagueSlug: params.leagueSlug,
    seasonId: params.seasonId,
    seasonName: params.seasonName,
    category: params.category,
    viewMode: "STAGE",
    tournamentId: params.tournament.id,
    entryStatus: targetEntry.entryStatus,
    stages: stageColumns,
    podium,
    rows
  };
};

type PlayerSeasonAccumulator = {
  playerId: string;
  displayName: string;
  normalizedName: string;
  clubName: string | null;
  linkedUserId: string | null;
  avatarUrl: string | null;
  totalPoints: number;
  highestStagePoints: number;
  firstPlaceCount: number;
  attendedStageIds: Set<string>;
  partnerNames: Set<string>;
  stageBreakdown: StandingsStageCell[];
};

export const computeSeasonStandings = (params: {
  leagueId: string;
  leagueSlug: string;
  seasonId: string;
  seasonName: string;
  category: LeagueCategoryView;
  stages: TournamentStageView[];
  entries: StageEntryForStandings[];
  search?: string | undefined;
}): StandingsResponse => {
  const stageColumns = toStageColumns(params.stages, params.entries);
  const isDoubles = params.category.matchFormat === "DOUBLES";
  const searchNormalized = normalizePlayerName(params.search ?? "");

  const accumulators = new Map<string, PlayerSeasonAccumulator>();

  const creditPlayer = (input: {
    playerId: string;
    displayName: string;
    clubName: string | null;
    linkedUserId: string | null;
    avatarUrl: string | null;
    partnerId: string | null;
    partnerName: string | null;
    tournamentId: string;
    stageNumber: number | null;
    stageName: string;
    placement: number;
    pointsAwarded: number;
  }) => {
    let acc = accumulators.get(input.playerId);
    if (!acc) {
      acc = {
        playerId: input.playerId,
        displayName: input.displayName,
        normalizedName: normalizePlayerName(input.displayName),
        clubName: input.clubName,
        linkedUserId: input.linkedUserId,
        avatarUrl: input.avatarUrl,
        totalPoints: 0,
        highestStagePoints: 0,
        firstPlaceCount: 0,
        attendedStageIds: new Set<string>(),
        partnerNames: new Set<string>(),
        stageBreakdown: []
      };
      accumulators.set(input.playerId, acc);
    }

    acc.totalPoints += input.pointsAwarded;
    if (input.pointsAwarded > acc.highestStagePoints) {
      acc.highestStagePoints = input.pointsAwarded;
    }
    if (input.placement === 1) {
      acc.firstPlaceCount += 1;
    }
    acc.attendedStageIds.add(input.tournamentId);
    if (input.partnerName) {
      acc.partnerNames.add(input.partnerName);
    }

    acc.stageBreakdown.push({
      tournamentId: input.tournamentId,
      stageNumber: input.stageNumber,
      stageName: input.stageName,
      placement: input.placement,
      pointsAwarded: input.pointsAwarded,
      partnerPlayerId: input.partnerId,
      partnerDisplayName: input.partnerName
    });
  };

  for (const entry of params.entries) {
    if (
      entry.tournamentStatus !== "COMPLETED" ||
      entry.entryStatus !== "ACTIVE"
    ) {
      continue;
    }

    for (const row of entry.results) {
      if (row.isWalkover) {
        continue;
      }

      creditPlayer({
        playerId: row.leaguePlayerId,
        displayName: row.leaguePlayerName,
        clubName: row.leaguePlayerClubName,
        linkedUserId: row.leaguePlayerLinkedUserId ?? null,
        avatarUrl: row.leaguePlayerAvatarUrl ?? null,
        partnerId: isDoubles ? row.partnerPlayerId : null,
        partnerName: isDoubles ? row.partnerPlayerName : null,
        tournamentId: entry.tournamentId,
        stageNumber: entry.stageNumber,
        stageName: entry.tournamentName,
        placement: row.placement,
        pointsAwarded: row.pointsAwarded
      });

      if (isDoubles && row.partnerPlayerId && row.partnerPlayerName) {
        creditPlayer({
          playerId: row.partnerPlayerId,
          displayName: row.partnerPlayerName,
          clubName: row.partnerPlayerClubName,
          linkedUserId: row.partnerLinkedUserId ?? null,
          avatarUrl: row.partnerAvatarUrl ?? null,
          partnerId: row.leaguePlayerId,
          partnerName: row.leaguePlayerName,
          tournamentId: entry.tournamentId,
          stageNumber: entry.stageNumber,
          stageName: entry.tournamentName,
          placement: row.placement,
          pointsAwarded: row.pointsAwarded
        });
      }
    }
  }

  const sorted = Array.from(accumulators.values()).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    if (b.highestStagePoints !== a.highestStagePoints) {
      return b.highestStagePoints - a.highestStagePoints;
    }
    if (b.firstPlaceCount !== a.firstPlaceCount) {
      return b.firstPlaceCount - a.firstPlaceCount;
    }
    if (b.attendedStageIds.size !== a.attendedStageIds.size) {
      return b.attendedStageIds.size - a.attendedStageIds.size;
    }
    return a.normalizedName.localeCompare(b.normalizedName);
  });

  const rows: StandingsRowView[] = [];
  for (let idx = 0; idx < sorted.length; idx += 1) {
    const item = sorted[idx]!;
    const prev = idx > 0 ? sorted[idx - 1]! : null;
    const isSameTieTier =
      prev !== null &&
      prev.totalPoints === item.totalPoints &&
      prev.highestStagePoints === item.highestStagePoints &&
      prev.firstPlaceCount === item.firstPlaceCount &&
      prev.attendedStageIds.size === item.attendedStageIds.size;

    const rank = isSameTieTier ? rows[idx - 1]!.rank : idx + 1;
    const partnerNames = Array.from(item.partnerNames);

    const isMatched = matchesSearchTerm(searchNormalized, [
      item.displayName,
      item.clubName,
      ...partnerNames
    ]);

    rows.push({
      rank,
      isTied: false,
      playerId: item.playerId,
      displayName: item.displayName,
      clubName: item.clubName,
      linkedUserId: item.linkedUserId,
      avatarUrl: item.avatarUrl,
      partnerPlayerId: null,
      partnerDisplayName: null,
      partnerClubName: null,
      partnerLinkedUserId: null,
      partnerAvatarUrl: null,
      partnerNames,
      totalPoints: item.totalPoints,
      highestStagePoints: item.highestStagePoints,
      firstPlaceCount: item.firstPlaceCount,
      stagesAttended: item.attendedStageIds.size,
      matchesSearch: isMatched,
      stageBreakdown: item.stageBreakdown
    });
  }

  const rankFrequency = new Map<number, number>();
  for (const row of rows) {
    rankFrequency.set(row.rank, (rankFrequency.get(row.rank) ?? 0) + 1);
  }
  for (const row of rows) {
    row.isTied = (rankFrequency.get(row.rank) ?? 0) > 1;
  }

  const podium: PodiumGroupView[] = ([1, 2, 3] as const)
    .map((rank) => ({
      rank,
      entries: rows
        .filter((row) => row.rank === rank)
        .map((row) => ({
          playerId: row.playerId,
          displayName: row.displayName,
          clubName: row.clubName,
          linkedUserId: row.linkedUserId ?? null,
          avatarUrl: row.avatarUrl ?? null,
          partnerPlayerId: null,
          partnerDisplayName: null,
          partnerClubName: null,
          partnerLinkedUserId: null,
          partnerAvatarUrl: null,
          partnerNames: row.partnerNames,
          placement: row.rank,
          points: row.totalPoints
        }))
    }))
    .filter((group) => group.entries.length > 0);

  return {
    leagueId: params.leagueId,
    leagueSlug: params.leagueSlug,
    seasonId: params.seasonId,
    seasonName: params.seasonName,
    category: params.category,
    viewMode: "SEASON",
    tournamentId: null,
    entryStatus: null,
    stages: stageColumns,
    podium,
    rows
  };
};
