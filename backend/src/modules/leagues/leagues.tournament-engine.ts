import { normalizePlayerName, resolvePointsForPlacement } from "./leagues.scoring.js";
import type { PointSchemeRules, SaveStageResultPersistenceRow } from "./leagues.types.js";
import { LeagueValidationError } from "./leagues.types.js";
import {
  DEFAULT_STAGE_SET_RULES,
  type BestOfValue,
  type GroupDraftCreateSpec,
  type GroupTiebreakMethod,
  type KnockoutSlotSource,
  type MatchDraftCreateSpec,
  type PlacementPreviewItem,
  type SetScoreItem,
  type StageSetRules,
  type TournamentFormat,
  type TournamentGroupStandingRow,
  type TournamentGroupView,
  type TournamentMatchStageType,
  type TournamentMatchView,
  type TournamentParticipantView,
  type TournamentSeedingMode
} from "./leagues.tournaments.types.js";

const GROUP_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const seededShuffle = <T>(items: T[], seed?: number): T[] => {
  const arr = items.slice();
  if (seed === undefined) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = tmp;
    }
    return arr;
  }

  let state = seed >>> 0 || 1;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
};

export const parseStageSetRules = (raw: unknown): StageSetRules => {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_STAGE_SET_RULES };
  }
  const rec = raw as Record<string, unknown>;
  const normalizeBestOf = (val: unknown): BestOfValue | undefined => {
    if (val === 1 || val === 3 || val === 5 || val === 7) return val;
    return undefined;
  };
  return {
    defaultBestOf:
      normalizeBestOf(rec.defaultBestOf) ?? DEFAULT_STAGE_SET_RULES.defaultBestOf,
    groupStage: normalizeBestOf(rec.groupStage),
    knockout: normalizeBestOf(rec.knockout),
    semifinal: normalizeBestOf(rec.semifinal),
    final: normalizeBestOf(rec.final),
    thirdPlace: normalizeBestOf(rec.thirdPlace)
  };
};

export const resolveBestOfForMatch = (
  stageType: TournamentMatchStageType,
  roundNumber: number,
  totalKnockoutRounds: number,
  rules: StageSetRules
): BestOfValue => {
  if (stageType === "GROUP") {
    return rules.groupStage ?? rules.defaultBestOf;
  }
  if (stageType === "THIRD_PLACE") {
    return rules.thirdPlace ?? rules.knockout ?? rules.defaultBestOf;
  }
  if (totalKnockoutRounds >= 1 && roundNumber === totalKnockoutRounds) {
    return rules.final ?? rules.knockout ?? rules.defaultBestOf;
  }
  if (totalKnockoutRounds >= 2 && roundNumber === totalKnockoutRounds - 1) {
    return rules.semifinal ?? rules.knockout ?? rules.defaultBestOf;
  }
  return rules.knockout ?? rules.defaultBestOf;
};

const normalizedClub = (clubName: string | null): string =>
  clubName ? normalizePlayerName(clubName) : "";

const countClubClashes = (
  groupParticipants: TournamentParticipantView[],
  candidate: TournamentParticipantView
): number => {
  const c1 = normalizedClub(candidate.clubName);
  const c2 = normalizedClub(candidate.partnerClubName);
  let clashes = 0;
  for (const existing of groupParticipants) {
    const e1 = normalizedClub(existing.clubName);
    const e2 = normalizedClub(existing.partnerClubName);
    if (c1 && (e1 === c1 || e2 === c1)) clashes += 1;
    if (c2 && (e1 === c2 || e2 === c2)) clashes += 1;
  }
  return clashes;
};

export const generateGroupAssignments = (params: {
  participants: TournamentParticipantView[];
  playersPerGroup: number;
  advancingPerGroup: number;
  format: "ROUND_ROBIN_ONLY" | "GROUPS_AND_KNOCKOUT";
  seedingMode: TournamentSeedingMode;
  randomSeed?: number | undefined;
}): GroupDraftCreateSpec[] => {
  const {
    participants,
    playersPerGroup,
    advancingPerGroup,
    format,
    seedingMode,
    randomSeed
  } = params;

  if (participants.length < 2) {
    throw new LeagueValidationError(
      "At least 2 participants are required to generate groups."
    );
  }

  const effectivePpg = Math.max(2, playersPerGroup);
  let numGroups =
    format === "ROUND_ROBIN_ONLY"
      ? 1
      : Math.max(1, Math.ceil(participants.length / effectivePpg));

  // Ensure every group can hold at least 2 participants
  while (numGroups > 1 && participants.length / numGroups < 2) {
    numGroups -= 1;
  }

  if (format === "GROUPS_AND_KNOCKOUT" && advancingPerGroup * numGroups < 2) {
    if (participants.length < 3) {
      throw new LeagueValidationError(
        "At least 3 participants are required for Groups + Knockout."
      );
    }
  }

  // When participant count does not divide evenly, smaller groups come FIRST
  // (e.g., 11 players in groups of 3 -> [2, 3, 3, 3]; 10 players -> [2, 2, 3, 3])
  // so top tournament heads (Group A, B...) get the clearer path.
  const baseSize = Math.floor(participants.length / numGroups);
  const largerGroupCount = participants.length % numGroups;
  const smallerGroupCount = numGroups - largerGroupCount;
  const targetCapacities: number[] = Array.from({ length: numGroups }, (_, idx) =>
    idx < smallerGroupCount ? baseSize : baseSize + 1
  );

  const snakeSlots: number[] = [];
  const snakeSlotCounts = new Array<number>(numGroups).fill(0);
  let cycle = 0;
  while (snakeSlots.length < participants.length) {
    const forward = cycle % 2 === 0;
    for (let step = 0; step < numGroups; step += 1) {
      const g = forward ? step : numGroups - 1 - step;
      if (snakeSlotCounts[g]! < targetCapacities[g]!) {
        snakeSlotCounts[g]! += 1;
        snakeSlots.push(g);
      }
    }
    cycle += 1;
  }

  const groupBuckets: TournamentParticipantView[][] = Array.from(
    { length: numGroups },
    () => []
  );

  const seeded = participants
    .filter((p) => p.seedNumber !== null)
    .sort(
      (a, b) =>
        (a.seedNumber ?? Number.MAX_SAFE_INTEGER) -
        (b.seedNumber ?? Number.MAX_SAFE_INTEGER)
    );
  const unseeded = participants.filter((p) => p.seedNumber === null);

  if (seedingMode === "SEEDED_SNAKE") {
    for (let i = 0; i < seeded.length; i += 1) {
      const targetIdx = snakeSlots[i]!;
      groupBuckets[targetIdx]!.push(seeded[i]!);
    }

    const remaining = seededShuffle(unseeded, randomSeed);
    for (const candidate of remaining) {
      let bestIdx = -1;
      let bestScore = Number.MAX_SAFE_INTEGER;
      for (let g = 0; g < numGroups; g += 1) {
        if (groupBuckets[g]!.length >= targetCapacities[g]!) continue;
        const sizeScore = groupBuckets[g]!.length * 100;
        const clubPenalty = countClubClashes(groupBuckets[g]!, candidate);
        const total = sizeScore + clubPenalty;
        if (total < bestScore) {
          bestScore = total;
          bestIdx = g;
        }
      }
      groupBuckets[bestIdx]!.push(candidate);
    }
  } else {
    const allShuffled = seededShuffle(participants, randomSeed);
    for (const candidate of allShuffled) {
      let bestIdx = -1;
      let bestScore = Number.MAX_SAFE_INTEGER;
      for (let g = 0; g < numGroups; g += 1) {
        if (groupBuckets[g]!.length >= targetCapacities[g]!) continue;
        const sizeScore = groupBuckets[g]!.length * 100;
        const clubPenalty = countClubClashes(groupBuckets[g]!, candidate);
        const total = sizeScore + clubPenalty;
        if (total < bestScore) {
          bestScore = total;
          bestIdx = g;
        }
      }
      groupBuckets[bestIdx]!.push(candidate);
    }
  }

  return groupBuckets.map((bucket, idx) => {
    const letter =
      idx < GROUP_LETTERS.length ? GROUP_LETTERS[idx]! : String(idx + 1);
    return {
      tempId: `grp_tmp_${idx + 1}`,
      name: `Group ${letter}`,
      displayOrder: idx,
      participantIds: bucket.map((p) => p.id)
    };
  });
};

export const generateRoundRobinMatches = (params: {
  groupTempId: string;
  participantIds: string[];
  bestOfSets: BestOfValue;
  matchIdPrefix?: string | undefined;
}): MatchDraftCreateSpec[] => {
  const { groupTempId, participantIds, bestOfSets, matchIdPrefix = "gm" } = params;
  if (participantIds.length < 2) {
    return [];
  }

  // Standard circle method
  const list: Array<string | null> = participantIds.slice();
  if (list.length % 2 === 1) {
    list.push(null);
  }
  const n = list.length;
  const totalRounds = n - 1;
  const matches: MatchDraftCreateSpec[] = [];
  let seq = 0;

  for (let round = 1; round <= totalRounds; round += 1) {
    for (let i = 0; i < n / 2; i += 1) {
      const p1 = list[i] ?? null;
      const p2 = list[n - 1 - i] ?? null;
      if (p1 && p2) {
        seq += 1;
        matches.push({
          tempId: `${matchIdPrefix}_${groupTempId}_${seq}`,
          stageType: "GROUP",
          roundNumber: round,
          matchOrder: seq,
          groupTempId,
          player1ParticipantId: p1,
          player2ParticipantId: p2,
          winnerParticipantId: null,
          bestOfSets,
          status: "PENDING",
          nextMatchTempId: null,
          nextMatchSlot: null,
          loserNextMatchTempId: null,
          loserNextMatchSlot: null
        });
      }
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  return matches;
};

type ParticipantStatAcc = {
  participant: TournamentParticipantView;
  matchesPlayed: number;
  wins: number;
  losses: number;
  walkoverLosses: number;
  matchPoints: number;
  setsWon: number;
  setsLost: number;
  pointsWon: number;
  pointsLost: number;
};

const buildAccumulatorMap = (
  participants: TournamentParticipantView[],
  relevantMatches: TournamentMatchView[]
): Map<string, ParticipantStatAcc> => {
  const map = new Map<string, ParticipantStatAcc>();
  for (const p of participants) {
    map.set(p.id, {
      participant: p,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      walkoverLosses: 0,
      matchPoints: 0,
      setsWon: 0,
      setsLost: 0,
      pointsWon: 0,
      pointsLost: 0
    });
  }

  for (const m of relevantMatches) {
    if (
      (m.status !== "COMPLETED" && m.status !== "WALKOVER") ||
      !m.player1Id ||
      !m.player2Id ||
      !m.winnerId
    ) {
      continue;
    }

    const a1 = map.get(m.player1Id);
    const a2 = map.get(m.player2Id);
    if (!a1 || !a2) continue;

    a1.matchesPlayed += 1;
    a2.matchesPlayed += 1;

    const p1Won = m.winnerId === m.player1Id;
    if (p1Won) {
      a1.wins += 1;
      a1.matchPoints += 2;
      a2.losses += 1;
      if (m.status === "WALKOVER") {
        a2.walkoverLosses += 1;
      } else {
        a2.matchPoints += 1;
      }
    } else {
      a2.wins += 1;
      a2.matchPoints += 2;
      a1.losses += 1;
      if (m.status === "WALKOVER") {
        a1.walkoverLosses += 1;
      } else {
        a1.matchPoints += 1;
      }
    }

    a1.setsWon += m.player1SetsWon;
    a1.setsLost += m.player2SetsWon;
    a2.setsWon += m.player2SetsWon;
    a2.setsLost += m.player1SetsWon;

    for (const s of m.setScores) {
      a1.pointsWon += s.p1;
      a1.pointsLost += s.p2;
      a2.pointsWon += s.p2;
      a2.pointsLost += s.p1;
    }
  }

  return map;
};

const safeRatio = (won: number, lost: number): number => {
  if (lost === 0) {
    return won > 0 ? Number.POSITIVE_INFINITY : 1;
  }
  return won / lost;
};

const finiteRatioOrNull = (won: number, lost: number): number | null => {
  if (lost === 0 && won === 0) return null;
  if (lost === 0) return won;
  return Number((won / lost).toFixed(4));
};

type ResolvedTierItem = {
  acc: ParticipantStatAcc;
  hasUnresolvedTie: boolean;
  tiebreakMethod: GroupTiebreakMethod;
};

const resolveTiedCohort = (
  cohort: ParticipantStatAcc[],
  allGroupMatches: TournamentMatchView[]
): ResolvedTierItem[] => {
  if (cohort.length === 1) {
    return [
      {
        acc: cohort[0]!,
        hasUnresolvedTie: false,
        tiebreakMethod: "POINTS"
      }
    ];
  }

  // 2-way tie: check direct Head-to-Head
  if (cohort.length === 2) {
    const [pA, pB] = cohort as [ParticipantStatAcc, ParticipantStatAcc];
    const h2h = allGroupMatches.find(
      (m) =>
        (m.status === "COMPLETED" || m.status === "WALKOVER") &&
        ((m.player1Id === pA.participant.id && m.player2Id === pB.participant.id) ||
          (m.player1Id === pB.participant.id && m.player2Id === pA.participant.id)) &&
        m.winnerId
    );
    if (h2h?.winnerId) {
      const first = h2h.winnerId === pA.participant.id ? pA : pB;
      const second = h2h.winnerId === pA.participant.id ? pB : pA;
      return [
        { acc: first, hasUnresolvedTie: false, tiebreakMethod: "HEAD_TO_HEAD" },
        { acc: second, hasUnresolvedTie: false, tiebreakMethod: "HEAD_TO_HEAD" }
      ];
    }
  }

  // 3+ way (or unplayed 2-way): subset matches only
  const idSet = new Set(cohort.map((c) => c.participant.id));
  const subsetMatches = allGroupMatches.filter(
    (m) =>
      m.player1Id &&
      m.player2Id &&
      idSet.has(m.player1Id) &&
      idSet.has(m.player2Id)
  );
  const subAcc = buildAccumulatorMap(
    cohort.map((c) => c.participant),
    subsetMatches
  );

  // Metric extractors in ITTF priority order inside the tied subset:
  // 1) Subset matchPoints (in case of W.O. differences)
  // 2) Subset Sets Ratio
  // 3) Subset Points Ratio
  const getMetrics = (id: string) => {
    const s = subAcc.get(id)!;
    return {
      points: s.matchPoints,
      setsRatio: safeRatio(s.setsWon, s.setsLost),
      pointsRatio: safeRatio(s.pointsWon, s.pointsLost)
    };
  };

  // Sort by tuple (points, setsRatio, pointsRatio) desc
  const ranked = cohort.slice().sort((a, b) => {
    const ma = getMetrics(a.participant.id);
    const mb = getMetrics(b.participant.id);
    if (mb.points !== ma.points) return mb.points - ma.points;
    if (mb.setsRatio !== ma.setsRatio) return mb.setsRatio - ma.setsRatio;
    if (mb.pointsRatio !== ma.pointsRatio) {
      return mb.pointsRatio - ma.pointsRatio;
    }
    return 0;
  });

  // Check if any sub-groups remain tied on all 3 subset metrics
  const buckets: ParticipantStatAcc[][] = [];
  for (const item of ranked) {
    const mItem = getMetrics(item.participant.id);
    const prevBucket = buckets[buckets.length - 1];
    if (!prevBucket) {
      buckets.push([item]);
      continue;
    }
    const mPrev = getMetrics(prevBucket[0]!.participant.id);
    if (
      mPrev.points === mItem.points &&
      mPrev.setsRatio === mItem.setsRatio &&
      mPrev.pointsRatio === mItem.pointsRatio
    ) {
      prevBucket.push(item);
    } else {
      buckets.push([item]);
    }
  }

  const output: ResolvedTierItem[] = [];
  for (const subBucket of buckets) {
    if (subBucket.length === 1) {
      // Separated by subset ratio
      const firstCohortMetrics = getMetrics(ranked[0]!.participant.id);
      const bucketMetrics = getMetrics(subBucket[0]!.participant.id);
      const method: GroupTiebreakMethod =
        buckets.length > 1 &&
        firstCohortMetrics.setsRatio !== bucketMetrics.setsRatio
          ? "SUBSET_SETS_RATIO"
          : "SUBSET_POINTS_RATIO";
      output.push({
        acc: subBucket[0]!,
        hasUnresolvedTie: false,
        tiebreakMethod: method
      });
      continue;
    }

    // If reduced to a 2-way sub-bucket after eliminating the 3rd player, apply H2H!
    if (subBucket.length === 2 && cohort.length > 2) {
      const h2hResolved = resolveTiedCohort(subBucket, allGroupMatches);
      output.push(...h2hResolved);
      continue;
    }

    // Mathematical deadlock! Check manualTiebreakOrder
    const hasManualOrders = subBucket.every(
      (item) => item.participant.manualTiebreakOrder !== null
    );
    if (hasManualOrders) {
      const manualSorted = subBucket
        .slice()
        .sort(
          (a, b) =>
            (a.participant.manualTiebreakOrder ?? 999) -
            (b.participant.manualTiebreakOrder ?? 999)
        );
      for (const item of manualSorted) {
        output.push({
          acc: item,
          hasUnresolvedTie: false,
          tiebreakMethod: "MANUAL"
        });
      }
    } else {
      const fallbackSorted = subBucket
        .slice()
        .sort(
          (a, b) =>
            (a.participant.seedNumber ?? 999) -
              (b.participant.seedNumber ?? 999) ||
            a.participant.displayName.localeCompare(b.participant.displayName)
        );
      for (const item of fallbackSorted) {
        output.push({
          acc: item,
          hasUnresolvedTie: true,
          tiebreakMethod: "DEADLOCK"
        });
      }
    }
  }

  return output;
};

export const computeGroupStandings = (params: {
  participants: TournamentParticipantView[];
  matches: TournamentMatchView[];
  advancingCount: number;
}): TournamentGroupStandingRow[] => {
  const { participants, matches, advancingCount } = params;
  if (participants.length === 0) return [];

  const accMap = buildAccumulatorMap(participants, matches);
  const list = Array.from(accMap.values()).sort(
    (a, b) => b.matchPoints - a.matchPoints
  );

  // Check if any match in the group is completed; if zero played yet, return seed/name order without tie flags
  const anyPlayed = matches.some(
    (m) => m.status === "COMPLETED" || m.status === "WALKOVER"
  );
  if (!anyPlayed) {
    return list
      .slice()
      .sort(
        (a, b) =>
          (a.participant.seedNumber ?? 999) -
            (b.participant.seedNumber ?? 999) ||
          a.participant.displayName.localeCompare(b.participant.displayName)
      )
      .map((acc, idx) => ({
        participantId: acc.participant.id,
        leaguePlayerId: acc.participant.leaguePlayerId,
        displayName: acc.participant.displayName,
        clubName: acc.participant.clubName,
        partnerPlayerId: acc.participant.partnerPlayerId,
        partnerDisplayName: acc.participant.partnerDisplayName,
        rank: idx + 1,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        walkoverLosses: 0,
        matchPoints: 0,
        setsWon: 0,
        setsLost: 0,
        pointsWon: 0,
        pointsLost: 0,
        setsRatio: null,
        pointsRatio: null,
        advances: idx < advancingCount,
        hasUnresolvedTie: false,
        tiebreakMethod: null
      }));
  }

  const tiers: ParticipantStatAcc[][] = [];
  for (const item of list) {
    const prev = tiers[tiers.length - 1];
    if (!prev || prev[0]!.matchPoints !== item.matchPoints) {
      tiers.push([item]);
    } else {
      prev.push(item);
    }
  }

  const ordered: ResolvedTierItem[] = [];
  for (const tier of tiers) {
    ordered.push(...resolveTiedCohort(tier, matches));
  }

  return ordered.map((entry, idx) => ({
    participantId: entry.acc.participant.id,
    leaguePlayerId: entry.acc.participant.leaguePlayerId,
    displayName: entry.acc.participant.displayName,
    clubName: entry.acc.participant.clubName,
    partnerPlayerId: entry.acc.participant.partnerPlayerId,
    partnerDisplayName: entry.acc.participant.partnerDisplayName,
    rank: idx + 1,
    matchesPlayed: entry.acc.matchesPlayed,
    wins: entry.acc.wins,
    losses: entry.acc.losses,
    walkoverLosses: entry.acc.walkoverLosses,
    matchPoints: entry.acc.matchPoints,
    setsWon: entry.acc.setsWon,
    setsLost: entry.acc.setsLost,
    pointsWon: entry.acc.pointsWon,
    pointsLost: entry.acc.pointsLost,
    setsRatio: finiteRatioOrNull(entry.acc.setsWon, entry.acc.setsLost),
    pointsRatio: finiteRatioOrNull(entry.acc.pointsWon, entry.acc.pointsLost),
    advances: idx < advancingCount,
    hasUnresolvedTie: entry.hasUnresolvedTie,
    tiebreakMethod: entry.tiebreakMethod
  }));
};

const nextPowerOfTwo = (n: number): number => {
  let p = 2;
  while (p < n) p *= 2;
  return p;
};

/**
 * Standard tournament bracket slot ordering so Seed 1 & Seed 2 sit in opposite halves
 * and top seeds get BYEs first when bracketSize > entrants.length.
 */
const standardSeedOrder = (bracketSize: number): number[] => {
  let order = [1, 2];
  while (order.length < bracketSize) {
    const sum = order.length * 2 + 1;
    const next: number[] = [];
    for (let i = 0; i < order.length; i += 1) {
      const seed = order[i]!;
      if (i % 2 === 0) {
        next.push(seed, sum - seed);
      } else {
        next.push(sum - seed, seed);
      }
    }
    order = next;
  }
  return order;
};

export const orderQualifiersWithOppositeHalfCrossover = (
  groupRankings: Array<{
    groupIndex: number;
    rankedParticipantIds: string[];
  }>,
  advancingPerGroup: number
): string[] => {
  const qualifiers: string[] = [];
  const totalSlotsNeeded = groupRankings.reduce(
    (sum, g) => sum + Math.min(advancingPerGroup, g.rankedParticipantIds.length),
    0
  );
  const bracketSize = nextPowerOfTwo(Math.max(2, totalSlotsNeeded));
  const halfSize = bracketSize / 2;
  const seedSlotOrder = standardSeedOrder(bracketSize); // 1-indexed seeds -> position i
  const topHalfSlots: number[] = [];
  const bottomHalfSlots: number[] = [];
  for (let pos = 0; pos < bracketSize; pos += 1) {
    if (pos < halfSize) topHalfSlots.push(pos);
    else bottomHalfSlots.push(pos);
  }

  const assignedBySlot = new Array<string | null>(bracketSize).fill(null);
  const winnerHalfByGroup = new Map<number, "TOP" | "BOTTOM">();

  // Rank 1 finishers first, staggered across top & bottom halves using highest seed slots
  const firsts = groupRankings
    .map((g) => ({ groupIndex: g.groupIndex, id: g.rankedParticipantIds[0] }))
    .filter((x): x is { groupIndex: number; id: string } => Boolean(x.id));

  // Preferred seeded positions ordered by lowest seedNumber in seedSlotOrder
  const orderedSeedPositions = Array.from({ length: bracketSize }, (_, i) => i).sort(
    (posA, posB) => seedSlotOrder[posA]! - seedSlotOrder[posB]!
  );

  for (const entry of firsts) {
    const slotPos = orderedSeedPositions.find((p) => assignedBySlot[p] === null);
    if (slotPos !== undefined) {
      assignedBySlot[slotPos] = entry.id;
      winnerHalfByGroup.set(entry.groupIndex, slotPos < halfSize ? "TOP" : "BOTTOM");
    }
  }

  // Subsequent ranks: place Rank 2 strictly in OPPOSITE half from same group's Rank 1
  for (let rankIdx = 1; rankIdx < advancingPerGroup; rankIdx += 1) {
    const tier = groupRankings
      .map((g) => ({
        groupIndex: g.groupIndex,
        id: g.rankedParticipantIds[rankIdx]
      }))
      .filter((x): x is { groupIndex: number; id: string } => Boolean(x.id));

    for (const entry of tier) {
      const winnerHalf = winnerHalfByGroup.get(entry.groupIndex) ?? "TOP";
      const targetHalf: "TOP" | "BOTTOM" =
        winnerHalf === "TOP" ? "BOTTOM" : "TOP";

      // Prefer a slot whose Round-1 opponent is still empty (BYE/last filled) or filled by a different group
      const candidatePositions = orderedSeedPositions.filter((pos) => {
        if (assignedBySlot[pos] !== null) return false;
        if (rankIdx === 1) {
          return targetHalf === "TOP" ? pos < halfSize : pos >= halfSize;
        }
        return true;
      });

      const fallbackPositions = orderedSeedPositions.filter(
        (pos) => assignedBySlot[pos] === null
      );
      const chosenPool =
        candidatePositions.length > 0 ? candidatePositions : fallbackPositions;

      // Also avoid pairing against the same group in R1 (just in case single group fallback)
      const chosenPos =
        chosenPool.find((pos) => {
          const oppPos = pos % 2 === 0 ? pos + 1 : pos - 1;
          const oppId = assignedBySlot[oppPos];
          return !oppId || oppId !== groupRankings[entry.groupIndex]?.rankedParticipantIds[0];
        }) ?? chosenPool[0];

      if (chosenPos !== undefined) {
        assignedBySlot[chosenPos] = entry.id;
      }
    }
  }

  // Compact null slots out only to return ordered list? Wait: buildKnockoutBracket expects
  // direct slot-mapped participants when using BYE padding!
  // Return full length with "" placeholders or build via explicit bracketSlots helper!
  for (const id of assignedBySlot) {
    qualifiers.push(id ?? "");
  }
  return qualifiers;
};

export const buildKnockoutBracket = (params: {
  orderedSlots?: Array<string | null> | undefined;
  participants?: TournamentParticipantView[] | undefined;
  seedingMode?: TournamentSeedingMode | undefined;
  hasThirdPlaceMatch: boolean;
  setRules: StageSetRules;
  randomSeed?: number | undefined;
}): MatchDraftCreateSpec[] => {
  const {
    orderedSlots,
    participants,
    seedingMode = "SEEDED_SNAKE",
    hasThirdPlaceMatch,
    setRules,
    randomSeed
  } = params;

  let slots: Array<string | null>;

  if (orderedSlots) {
    slots = orderedSlots.map((id) => (id ? id : null));
  } else {
    const entrants = participants ?? [];
    if (entrants.length < 2) {
      throw new LeagueValidationError(
        "At least 2 participants are required to build a knockout bracket."
      );
    }

    const bracketSize = nextPowerOfTwo(entrants.length);
    const seedPosMap = standardSeedOrder(bracketSize); // position -> 1-based seed rank

    const seeded = entrants
      .filter((p) => p.seedNumber !== null)
      .sort(
        (a, b) =>
          (a.seedNumber ?? Number.MAX_SAFE_INTEGER) -
          (b.seedNumber ?? Number.MAX_SAFE_INTEGER)
      );
    const unseededRaw = entrants.filter((p) => p.seedNumber === null);
    const unseeded =
      seeded.length === 0
        ? unseededRaw
        : seededShuffle(unseededRaw, randomSeed);

    const orderedEntrants =
      seedingMode === "SEEDED_SNAKE"
        ? [...seeded, ...unseeded]
        : seededShuffle(entrants, randomSeed);

    slots = new Array<string | null>(bracketSize).fill(null);
    for (let pos = 0; pos < bracketSize; pos += 1) {
      const seedRank = seedPosMap[pos]!; // 1..bracketSize
      const entrant = orderedEntrants[seedRank - 1];
      slots[pos] = entrant ? entrant.id : null;
    }
  }

  const bracketSize = nextPowerOfTwo(Math.max(2, slots.length));
  while (slots.length < bracketSize) {
    slots.push(null);
  }
  const totalRounds = Math.round(Math.log2(bracketSize));

  // Build rounds from Final back or Round 1 forward
  const roundMatches: MatchDraftCreateSpec[][] = [];
  for (let round = 1; round <= totalRounds; round += 1) {
    const count = bracketSize / 2 ** round;
    const bestOfSets = resolveBestOfForMatch(
      "KNOCKOUT",
      round,
      totalRounds,
      setRules
    );
    const list: MatchDraftCreateSpec[] = [];
    for (let i = 0; i < count; i += 1) {
      list.push({
        tempId: `ko_r${round}_m${i + 1}`,
        stageType: "KNOCKOUT",
        roundNumber: round,
        matchOrder: i + 1,
        player1ParticipantId: round === 1 ? (slots[i * 2] ?? null) : null,
        player2ParticipantId: round === 1 ? (slots[i * 2 + 1] ?? null) : null,
        winnerParticipantId: null,
        bestOfSets,
        status: "PENDING",
        nextMatchTempId: null,
        nextMatchSlot: null,
        loserNextMatchTempId: null,
        loserNextMatchSlot: null
      });
    }
    roundMatches.push(list);
  }

  // Link nextMatchTempId & nextMatchSlot
  for (let rIdx = 0; rIdx < totalRounds - 1; rIdx += 1) {
    const current = roundMatches[rIdx]!;
    const next = roundMatches[rIdx + 1]!;
    for (let mIdx = 0; mIdx < current.length; mIdx += 1) {
      const match = current[mIdx]!;
      const parentIdx = Math.floor(mIdx / 2);
      const slot: 1 | 2 = mIdx % 2 === 0 ? 1 : 2;
      match.nextMatchTempId = next[parentIdx]!.tempId;
      match.nextMatchSlot = slot;
    }
  }

  // Third place match if >= 2 rounds and enabled
  let thirdPlaceMatch: MatchDraftCreateSpec | null = null;
  if (hasThirdPlaceMatch && totalRounds >= 2) {
    thirdPlaceMatch = {
      tempId: "ko_third_place",
      stageType: "THIRD_PLACE",
      roundNumber: totalRounds,
      matchOrder: 2,
      player1ParticipantId: null,
      player2ParticipantId: null,
      winnerParticipantId: null,
      bestOfSets: resolveBestOfForMatch(
        "THIRD_PLACE",
        totalRounds,
        totalRounds,
        setRules
      ),
      status: "PENDING",
      nextMatchTempId: null,
      nextMatchSlot: null,
      loserNextMatchTempId: null,
      loserNextMatchSlot: null
    };

    const semis = roundMatches[totalRounds - 2]!;
    semis[0]!.loserNextMatchTempId = thirdPlaceMatch.tempId;
    semis[0]!.loserNextMatchSlot = 1;
    semis[1]!.loserNextMatchTempId = thirdPlaceMatch.tempId;
    semis[1]!.loserNextMatchSlot = 2;
  }

  // Auto-resolve Round 1 BYEs and propagate into Round 2
  const r1 = roundMatches[0]!;
  for (const m of r1) {
    if (m.player1ParticipantId && !m.player2ParticipantId) {
      m.status = "BYE";
      m.winnerParticipantId = m.player1ParticipantId;
    } else if (!m.player1ParticipantId && m.player2ParticipantId) {
      m.status = "BYE";
      m.winnerParticipantId = m.player2ParticipantId;
    } else if (!m.player1ParticipantId && !m.player2ParticipantId) {
      m.status = "BYE";
      m.winnerParticipantId = null;
    }

    if (m.status === "BYE" && m.winnerParticipantId && m.nextMatchTempId) {
      const nextRoundMatch = roundMatches[1]?.find(
        (nm) => nm.tempId === m.nextMatchTempId
      );
      if (nextRoundMatch) {
        if (m.nextMatchSlot === 1) {
          nextRoundMatch.player1ParticipantId = m.winnerParticipantId;
        } else {
          nextRoundMatch.player2ParticipantId = m.winnerParticipantId;
        }
      }
    }
  }

  const allMatches = roundMatches.flat();
  if (thirdPlaceMatch) {
    allMatches.push(thirdPlaceMatch);
  }
  return allMatches;
};

export const buildKnockoutSlotsFromGroups = (params: {
  groups: Array<{ id: string; displayOrder: number }>;
  groupStandingsByGroupId: Record<string, TournamentGroupStandingRow[]>;
  advancingPerGroup: number;
}): Array<string | null> => {
  const orderedGroups = params.groups
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const rankings = orderedGroups.map((g, idx) => ({
    groupIndex: idx,
    rankedParticipantIds: (params.groupStandingsByGroupId[g.id] ?? []).map(
      (r) => r.participantId
    )
  }));

  const raw = orderQualifiersWithOppositeHalfCrossover(
    rankings,
    params.advancingPerGroup
  );
  return raw.map((id) => (id ? id : null));
};

export const buildProjectedKnockoutBracket = (params: {
  entryId: string;
  groups: TournamentGroupView[];
  advancingPerGroup: number;
  hasThirdPlaceMatch: boolean;
  setRules: StageSetRules;
}): {
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
} => {
  const orderedGroups = params.groups
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const totalQualifiers = orderedGroups.reduce(
    (sum, g) => sum + Math.min(params.advancingPerGroup, g.participants.length),
    0
  );
  if (totalQualifiers < 2) {
    return { knockoutMatches: [], thirdPlaceMatch: null };
  }

  const tokenMap = new Map<
    string,
    {
      source: KnockoutSlotSource;
      resolvedRow: TournamentGroupStandingRow | null;
    }
  >();

  const rankings = orderedGroups.map((g, gIdx) => {
    const qualCount = Math.min(params.advancingPerGroup, g.participants.length);
    const isGroupDone =
      g.matches.length > 0 &&
      g.matches.every(
        (m) => m.status === "COMPLETED" || m.status === "WALKOVER"
      ) &&
      !g.standings.some((row) => row.hasUnresolvedTie);

    const tokens: string[] = [];
    for (let rank = 1; rank <= qualCount; rank += 1) {
      const token = `${gIdx}:${rank}`;
      tokens.push(token);
      tokenMap.set(token, {
        source: {
          type: "GROUP_RANK",
          groupName: g.name,
          groupDisplayOrder: g.displayOrder,
          rank
        },
        resolvedRow: isGroupDone ? (g.standings[rank - 1] ?? null) : null
      });
    }

    return {
      groupIndex: gIdx,
      rankedParticipantIds: tokens
    };
  });

  const rawSlots = orderQualifiersWithOppositeHalfCrossover(
    rankings,
    params.advancingPerGroup
  );
  const draftSpecs = buildKnockoutBracket({
    orderedSlots: rawSlots.map((t) => (t ? t : null)),
    hasThirdPlaceMatch: params.hasThirdPlaceMatch,
    setRules: params.setRules
  });

  const nextFeederMap = new Map<string, MatchDraftCreateSpec>();
  const loserFeederMap = new Map<string, MatchDraftCreateSpec>();
  for (const spec of draftSpecs) {
    if (spec.nextMatchTempId && spec.nextMatchSlot) {
      nextFeederMap.set(`${spec.nextMatchTempId}:${spec.nextMatchSlot}`, spec);
    }
    if (spec.loserNextMatchTempId && spec.loserNextMatchSlot) {
      loserFeederMap.set(
        `${spec.loserNextMatchTempId}:${spec.loserNextMatchSlot}`,
        spec
      );
    }
  }

  const resolveSlotInfo = (
    spec: MatchDraftCreateSpec,
    slotNum: 1 | 2,
    participantToken: string | null
  ): {
    name: string | null;
    clubName: string | null;
    source: KnockoutSlotSource | null;
  } => {
    if (participantToken) {
      const info = tokenMap.get(participantToken);
      if (info) {
        const row = info.resolvedRow;
        const name = row
          ? row.partnerDisplayName
            ? `${row.displayName} / ${row.partnerDisplayName}`
            : row.displayName
          : null;
        return {
          name,
          clubName: row?.clubName ?? null,
          source: info.source
        };
      }
    }

    if (spec.stageType === "KNOCKOUT" && spec.roundNumber > 1) {
      const feeder = nextFeederMap.get(`${spec.tempId}:${slotNum}`);
      if (feeder && feeder.status !== "BYE") {
        return {
          name: null,
          clubName: null,
          source: {
            type: "MATCH_WINNER",
            roundNumber: feeder.roundNumber,
            matchOrder: feeder.matchOrder
          }
        };
      }
    } else if (spec.stageType === "THIRD_PLACE") {
      const feeder = loserFeederMap.get(`${spec.tempId}:${slotNum}`);
      if (feeder) {
        return {
          name: null,
          clubName: null,
          source: {
            type: "MATCH_LOSER",
            roundNumber: feeder.roundNumber,
            matchOrder: feeder.matchOrder
          }
        };
      }
    }

    return { name: null, clubName: null, source: null };
  };

  const projectedMatches: TournamentMatchView[] = draftSpecs.map((spec) => {
    const slot1 = resolveSlotInfo(spec, 1, spec.player1ParticipantId);
    const slot2 = resolveSlotInfo(spec, 2, spec.player2ParticipantId);
    return {
      id: `proj_${spec.tempId}`,
      tournamentCategoryEntryId: params.entryId,
      stageType: spec.stageType,
      roundNumber: spec.roundNumber,
      matchOrder: spec.matchOrder,
      groupId: null,
      player1Id: null,
      player2Id: null,
      winnerId: null,
      player1Name: slot1.name,
      player2Name: slot2.name,
      player1ClubName: slot1.clubName,
      player2ClubName: slot2.clubName,
      player1Source: slot1.source,
      player2Source: slot2.source,
      isProjected: true,
      bestOfSets: spec.bestOfSets,
      player1SetsWon: 0,
      player2SetsWon: 0,
      setScores: [],
      tableNumber: null,
      matchTime: null,
      status: spec.status,
      nextMatchId: spec.nextMatchTempId ? `proj_${spec.nextMatchTempId}` : null,
      nextMatchSlot: spec.nextMatchSlot,
      loserNextMatchId: spec.loserNextMatchTempId
        ? `proj_${spec.loserNextMatchTempId}`
        : null,
      loserNextMatchSlot: spec.loserNextMatchSlot,
      scoreboardSessionId: null
    };
  });

  return {
    knockoutMatches: projectedMatches.filter((m) => m.stageType === "KNOCKOUT"),
    thirdPlaceMatch:
      projectedMatches.find((m) => m.stageType === "THIRD_PLACE") ?? null
  };
};

export const attachProjectedSourcesToPersistedMatches = (params: {
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
  projectedKnockoutMatches: TournamentMatchView[];
  projectedThirdPlaceMatch: TournamentMatchView | null;
}): {
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
} => {
  const byKey = new Map<string, TournamentMatchView>();
  for (const pm of params.projectedKnockoutMatches) {
    byKey.set(`${pm.stageType}:${pm.roundNumber}:${pm.matchOrder}`, pm);
  }
  if (params.projectedThirdPlaceMatch) {
    const pm = params.projectedThirdPlaceMatch;
    byKey.set(`${pm.stageType}:${pm.roundNumber}:${pm.matchOrder}`, pm);
  }

  const enrich = (m: TournamentMatchView): TournamentMatchView => {
    const pm = byKey.get(`${m.stageType}:${m.roundNumber}:${m.matchOrder}`);
    return {
      ...m,
      player1Source: pm?.player1Source ?? null,
      player2Source: pm?.player2Source ?? null,
      isProjected: false
    };
  };

  return {
    knockoutMatches: params.knockoutMatches.map(enrich),
    thirdPlaceMatch: params.thirdPlaceMatch
      ? enrich(params.thirdPlaceMatch)
      : null
  };
};

export const validateAndNormalizeMatchScore = (params: {
  bestOfSets: number;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER";
  player1Id: string | null;
  player2Id: string | null;
  winnerId?: string | null | undefined;
  player1SetsWon?: number | undefined;
  player2SetsWon?: number | undefined;
  setScores?: SetScoreItem[] | undefined;
}): {
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER";
  winnerId: string | null;
  player1SetsWon: number;
  player2SetsWon: number;
  setScores: SetScoreItem[];
} => {
  const {
    bestOfSets,
    status,
    player1Id,
    player2Id,
    winnerId,
    player1SetsWon = 0,
    player2SetsWon = 0,
    setScores = []
  } = params;

  const setsToWin = Math.floor(bestOfSets / 2) + 1;

  if (status === "PENDING" || status === "IN_PROGRESS") {
    return {
      status,
      winnerId: null,
      player1SetsWon: Math.max(0, player1SetsWon),
      player2SetsWon: Math.max(0, player2SetsWon),
      setScores
    };
  }

  if (!player1Id || !player2Id) {
    throw new LeagueValidationError(
      "Both players must be assigned before recording a match result."
    );
  }

  if (status === "WALKOVER") {
    if (!winnerId || (winnerId !== player1Id && winnerId !== player2Id)) {
      throw new LeagueValidationError(
        "Walkover result must specify player1 or player2 as the winner."
      );
    }
    return {
      status: "WALKOVER",
      winnerId,
      player1SetsWon: winnerId === player1Id ? setsToWin : 0,
      player2SetsWon: winnerId === player2Id ? setsToWin : 0,
      setScores: []
    };
  }

  // COMPLETED validation
  if (setScores.length > 0) {
    if (setScores.length > bestOfSets) {
      throw new LeagueValidationError(
        `Set scores exceed Best-of-${bestOfSets} limit.`
      );
    }
    let p1Wins = 0;
    let p2Wins = 0;
    for (const s of setScores) {
      if (p1Wins >= setsToWin || p2Wins >= setsToWin) {
        throw new LeagueValidationError(
          "Extra sets cannot be logged after a player has already won the match."
        );
      }
      const max = Math.max(s.p1, s.p2);
      const min = Math.min(s.p1, s.p2);
      const diff = max - min;
      if (min < 0 || max < 11 || diff < 2 || (max > 11 && diff !== 2)) {
        throw new LeagueValidationError(
          `Invalid table tennis set score ${s.p1}-${s.p2}.`
        );
      }
      if (s.p1 > s.p2) p1Wins += 1;
      else p2Wins += 1;
    }

    if (p1Wins !== setsToWin && p2Wins !== setsToWin) {
      throw new LeagueValidationError(
        `In Best-of-${bestOfSets}, a completed match winner must win exactly ${setsToWin} sets.`
      );
    }

    const resolvedWinnerId = p1Wins === setsToWin ? player1Id : player2Id;
    return {
      status: "COMPLETED",
      winnerId: resolvedWinnerId,
      player1SetsWon: p1Wins,
      player2SetsWon: p2Wins,
      setScores
    };
  }

  // Set summary counts only (when set-by-set points omitted)
  const p1 = Math.trunc(player1SetsWon);
  const p2 = Math.trunc(player2SetsWon);
  if (
    p1 < 0 ||
    p2 < 0 ||
    p1 + p2 > bestOfSets ||
    (p1 !== setsToWin && p2 !== setsToWin) ||
    (p1 === setsToWin && p2 === setsToWin)
  ) {
    throw new LeagueValidationError(
      `In Best-of-${bestOfSets}, sets won must have one winner with ${setsToWin} sets and loser with < ${setsToWin} sets.`
    );
  }

  return {
    status: "COMPLETED",
    winnerId: p1 === setsToWin ? player1Id : player2Id,
    player1SetsWon: p1,
    player2SetsWon: p2,
    setScores: []
  };
};

export const collectDownstreamKnockoutMatchIds = (
  allMatches: TournamentMatchView[],
  rootMatchId: string
): {
  affectedMatchIds: string[];
  startedMatchIds: string[];
} => {
  const byId = new Map(allMatches.map((m) => [m.id, m]));
  const queue: string[] = [];
  const visited = new Set<string>();
  const affected: string[] = [];
  const started: string[] = [];

  const root = byId.get(rootMatchId);
  if (!root) {
    return { affectedMatchIds: [], startedMatchIds: [] };
  }
  if (root.nextMatchId) queue.push(root.nextMatchId);
  if (root.loserNextMatchId) queue.push(root.loserNextMatchId);

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const match = byId.get(id);
    if (!match) continue;
    affected.push(id);
    if (
      match.status === "IN_PROGRESS" ||
      match.status === "COMPLETED" ||
      match.status === "WALKOVER"
    ) {
      started.push(id);
    }
    if (match.nextMatchId) queue.push(match.nextMatchId);
    if (match.loserNextMatchId) queue.push(match.loserNextMatchId);
  }

  return { affectedMatchIds: affected, startedMatchIds: started };
};

export const computeFinalPlacements = (params: {
  format: TournamentFormat;
  hasThirdPlaceMatch: boolean;
  participants: TournamentParticipantView[];
  groupStandings: Record<string, TournamentGroupStandingRow[]>;
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
  pointSchemeRules: PointSchemeRules;
}): {
  previews: PlacementPreviewItem[];
  persistenceRows: SaveStageResultPersistenceRow[];
  participantPlacements: Array<{ participantId: string; finalPlacement: number }>;
} => {
  const {
    format,
    hasThirdPlaceMatch,
    participants,
    groupStandings,
    knockoutMatches,
    thirdPlaceMatch,
    pointSchemeRules
  } = params;

  const participantById = new Map(participants.map((p) => [p.id, p]));
  const placementByParticipant = new Map<string, number>();

  if (format === "ROUND_ROBIN_ONLY") {
    const groups = Object.values(groupStandings);
    if (groups.length === 1) {
      for (const row of groups[0]!) {
        placementByParticipant.set(row.participantId, row.rank);
      }
    } else {
      // Multi-group round robin without knockout: rank by group rank, then match points/sets ratio
      const merged = groups
        .flat()
        .sort(
          (a, b) =>
            a.rank - b.rank ||
            b.matchPoints - a.matchPoints ||
            (b.setsRatio ?? 0) - (a.setsRatio ?? 0) ||
            (b.pointsRatio ?? 0) - (a.pointsRatio ?? 0)
        );
      merged.forEach((row, idx) => {
        placementByParticipant.set(row.participantId, idx + 1);
      });
    }
  } else {
    const totalRounds = knockoutMatches.reduce(
      (max, m) => Math.max(max, m.roundNumber),
      0
    );

    const finalMatch = knockoutMatches.find(
      (m) => m.stageType === "KNOCKOUT" && m.roundNumber === totalRounds
    );

    if (finalMatch?.winnerId && finalMatch.player1Id && finalMatch.player2Id) {
      const loserId =
        finalMatch.winnerId === finalMatch.player1Id
          ? finalMatch.player2Id
          : finalMatch.player1Id;
      placementByParticipant.set(finalMatch.winnerId, 1);
      placementByParticipant.set(loserId, 2);
    }

    if (
      hasThirdPlaceMatch &&
      thirdPlaceMatch?.winnerId &&
      thirdPlaceMatch.player1Id &&
      thirdPlaceMatch.player2Id
    ) {
      const fourthId =
        thirdPlaceMatch.winnerId === thirdPlaceMatch.player1Id
          ? thirdPlaceMatch.player2Id
          : thirdPlaceMatch.player1Id;
      placementByParticipant.set(thirdPlaceMatch.winnerId, 3);
      placementByParticipant.set(fourthId, 4);
    }

    // Map losers from earlier knockout rounds
    for (const m of knockoutMatches) {
      if (m.stageType !== "KNOCKOUT" || !m.winnerId || !m.player1Id || !m.player2Id) {
        continue;
      }
      if (m.roundNumber === totalRounds) continue;
      if (
        hasThirdPlaceMatch &&
        totalRounds >= 2 &&
        m.roundNumber === totalRounds - 1
      ) {
        // Handled by third-place match
        continue;
      }
      const loserId = m.winnerId === m.player1Id ? m.player2Id : m.player1Id;
      const remainingRoundsAfter = totalRounds - m.roundNumber;
      const sharedPlacement = 2 ** remainingRoundsAfter + 1; // SF -> 3, QF -> 5, R16 -> 9
      if (!placementByParticipant.has(loserId)) {
        placementByParticipant.set(loserId, sharedPlacement);
      }
    }

    // Group-stage eliminated participants
    const koCount = Math.max(
      placementByParticipant.size,
      knockoutMatches.filter((m) => m.roundNumber === 1).length * 2
    );
    const eliminatedRank = koCount + 1;
    for (const p of participants) {
      if (!placementByParticipant.has(p.id)) {
        placementByParticipant.set(p.id, eliminatedRank);
      }
    }
  }

  const participantPlacements: Array<{
    participantId: string;
    finalPlacement: number;
  }> = [];
  const previews: PlacementPreviewItem[] = [];
  const persistenceRows: SaveStageResultPersistenceRow[] = [];

  for (const [participantId, placement] of placementByParticipant.entries()) {
    const p = participantById.get(participantId);
    if (!p) continue;
    const pointsAwarded = resolvePointsForPlacement(
      placement,
      false,
      pointSchemeRules
    );
    participantPlacements.push({ participantId, finalPlacement: placement });
    previews.push({
      leaguePlayerId: p.leaguePlayerId,
      displayName: p.displayName,
      partnerPlayerId: p.partnerPlayerId,
      partnerDisplayName: p.partnerDisplayName,
      placement,
      pointsAwarded,
      isWalkover: false
    });
    persistenceRows.push({
      leaguePlayerId: p.leaguePlayerId,
      partnerPlayerId: p.partnerPlayerId,
      placement,
      pointsAwarded,
      isWalkover: false
    });
  }

  previews.sort(
    (a, b) => a.placement - b.placement || a.displayName.localeCompare(b.displayName)
  );

  return {
    previews,
    persistenceRows,
    participantPlacements
  };
};
