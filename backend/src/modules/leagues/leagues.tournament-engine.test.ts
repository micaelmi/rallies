import { describe, expect, it } from "vitest";
import { DEFAULT_POINT_SCHEME_RULES } from "./leagues.types.js";
import {
  attachProjectedSourcesToPersistedMatches,
  buildKnockoutBracket,
  buildKnockoutSlotsFromGroups,
  buildProjectedKnockoutBracket,
  collectDownstreamKnockoutMatchIds,
  computeFinalPlacements,
  computeGroupStandings,
  generateGroupAssignments,
  generateRoundRobinMatches,
  validateAndNormalizeMatchScore
} from "./leagues.tournament-engine.js";
import {
  DEFAULT_STAGE_SET_RULES,
  type TournamentMatchView,
  type TournamentParticipantView
} from "./leagues.tournaments.types.js";

const makeParticipant = (
  idx: number,
  overrides: Partial<TournamentParticipantView> = {}
): TournamentParticipantView => ({
  id: `tp_${idx}`,
  tournamentCategoryEntryId: "entry_1",
  leaguePlayerId: `lp_${idx}`,
  displayName: `Player ${idx}`,
  clubName: `Club ${idx}`,
  partnerPlayerId: null,
  partnerDisplayName: null,
  partnerClubName: null,
  seedNumber: null,
  groupId: null,
  manualTiebreakOrder: null,
  finalPlacement: null,
  ...overrides
});

const makeMatch = (
  id: string,
  p1: string | null,
  p2: string | null,
  winnerId: string | null,
  setScores: Array<{ p1: number; p2: number }>,
  overrides: Partial<TournamentMatchView> = {}
): TournamentMatchView => {
  let p1Sets = 0;
  let p2Sets = 0;
  for (const s of setScores) {
    if (s.p1 > s.p2) p1Sets += 1;
    else p2Sets += 1;
  }
  return {
    id,
    tournamentCategoryEntryId: "entry_1",
    stageType: "GROUP",
    roundNumber: 1,
    matchOrder: 1,
    groupId: "grp_1",
    player1Id: p1,
    player2Id: p2,
    winnerId,
    player1Name: p1,
    player2Name: p2,
    player1ClubName: null,
    player2ClubName: null,
    bestOfSets: 3,
    player1SetsWon: p1Sets,
    player2SetsWon: p2Sets,
    setScores,
    tableNumber: null,
    matchTime: null,
    status: winnerId ? "COMPLETED" : "PENDING",
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    scoreboardSessionId: null,
    ...overrides
  };
};

describe("leagues.tournament-engine", () => {
  it("balances groups via SEEDED_SNAKE and separates same-club unseeded players when possible", () => {
    const participants = [
      makeParticipant(1, { seedNumber: 1, clubName: "Nipo" }),
      makeParticipant(2, { seedNumber: 2, clubName: "Pinheiros" }),
      makeParticipant(3, { seedNumber: 3, clubName: "Corinthians" }),
      makeParticipant(4, { seedNumber: 4, clubName: "Santos" }),
      makeParticipant(5, { clubName: "Nipo" }),
      makeParticipant(6, { clubName: "Pinheiros" })
    ];

    const groups = generateGroupAssignments({
      participants,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "GROUPS_AND_KNOCKOUT",
      seedingMode: "SEEDED_SNAKE",
      randomSeed: 42
    });

    expect(groups).toHaveLength(2);
    // Snake: Seed 1 -> A, Seed 2 -> B, Seed 3 -> B, Seed 4 -> A
    expect(groups[0]!.participantIds).toContain("tp_1");
    expect(groups[0]!.participantIds).toContain("tp_4");
    expect(groups[1]!.participantIds).toContain("tp_2");
    expect(groups[1]!.participantIds).toContain("tp_3");
    // Unseeded tp_5 ("Nipo") avoids Group A which already has Seed 1 ("Nipo")
    expect(groups[1]!.participantIds).toContain("tp_5");
    expect(groups[0]!.participantIds).toContain("tp_6");
  });

  it("places fewer players in the first groups when participant count is uneven (10, 11, 12, 5 players)", () => {
    const makeList = (count: number, seededCount = 4) =>
      Array.from({ length: count }, (_, i) =>
        makeParticipant(i + 1, {
          seedNumber: i < seededCount ? i + 1 : null,
          clubName: `Club ${i + 1}`
        })
      );

    // 11 players, 3 per group -> Group A: 2, Group B/C/D: 3
    const groups11Snake = generateGroupAssignments({
      participants: makeList(11),
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "GROUPS_AND_KNOCKOUT",
      seedingMode: "SEEDED_SNAKE",
      randomSeed: 42
    });
    expect(groups11Snake.map((g) => g.participantIds.length)).toEqual([2, 3, 3, 3]);
    expect(groups11Snake[0]!.participantIds).toContain("tp_1");

    const groups11Random = generateGroupAssignments({
      participants: makeList(11, 0),
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "GROUPS_AND_KNOCKOUT",
      seedingMode: "RANDOM",
      randomSeed: 42
    });
    expect(groups11Random.map((g) => g.participantIds.length)).toEqual([2, 3, 3, 3]);

    // 10 players, 3 per group -> Groups A & B: 2, Groups C & D: 3
    const groups10 = generateGroupAssignments({
      participants: makeList(10),
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "GROUPS_AND_KNOCKOUT",
      seedingMode: "SEEDED_SNAKE",
      randomSeed: 42
    });
    expect(groups10.map((g) => g.participantIds.length)).toEqual([2, 2, 3, 3]);

    // 12 players, 3 per group -> all 4 groups have 3
    const groups12 = generateGroupAssignments({
      participants: makeList(12),
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "GROUPS_AND_KNOCKOUT",
      seedingMode: "SEEDED_SNAKE",
      randomSeed: 42
    });
    expect(groups12.map((g) => g.participantIds.length)).toEqual([3, 3, 3, 3]);

    // 5 players, 3 per group -> Group A: 2, Group B: 3
    const groups5 = generateGroupAssignments({
      participants: makeList(5, 2),
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "GROUPS_AND_KNOCKOUT",
      seedingMode: "SEEDED_SNAKE",
      randomSeed: 42
    });
    expect(groups5.map((g) => g.participantIds.length)).toEqual([2, 3]);
  });

  it("generates complete round-robin pairings without duplicate matchups", () => {
    const matches = generateRoundRobinMatches({
      groupTempId: "grp_a",
      participantIds: ["tp_1", "tp_2", "tp_3", "tp_4"],
      bestOfSets: 3
    });
    expect(matches).toHaveLength(6); // C(4,2) = 6
    const pairs = new Set(
      matches.map((m) =>
        [m.player1ParticipantId, m.player2ParticipantId].sort().join("-")
      )
    );
    expect(pairs.size).toBe(6);
  });

  it("resolves 2-way ties via head-to-head and 3-way circular ties via ITTF subset sets/points ratios", () => {
    const p1 = makeParticipant(1);
    const p2 = makeParticipant(2);
    const p3 = makeParticipant(3);

    // A beats B (2-0), B beats C (2-1), C beats A (2-1) -> all 1W-1L = 3 pts each
    // Sets in 3-way subset: A = 3W/2L (1.5), C = 3W/3L (1.0), B = 2W/3L (0.667)
    const circularMatches = [
      makeMatch("m1", "tp_1", "tp_2", "tp_1", [
        { p1: 11, p2: 5 },
        { p1: 11, p2: 6 }
      ]),
      makeMatch("m2", "tp_2", "tp_3", "tp_2", [
        { p1: 11, p2: 9 },
        { p1: 9, p2: 11 },
        { p1: 11, p2: 8 }
      ]),
      makeMatch("m3", "tp_3", "tp_1", "tp_3", [
        { p1: 11, p2: 9 },
        { p1: 5, p2: 11 },
        { p1: 11, p2: 9 }
      ])
    ];

    const standings = computeGroupStandings({
      participants: [p1, p2, p3],
      matches: circularMatches,
      advancingCount: 2
    });

    expect(standings.map((r) => r.participantId)).toEqual(["tp_1", "tp_3", "tp_2"]);
    expect(standings[0]!.advances).toBe(true);
    expect(standings[1]!.advances).toBe(true);
    expect(standings[2]!.advances).toBe(false);
    expect(standings.every((r) => !r.hasUnresolvedTie)).toBe(true);
  });

  it("flags exact 3-way mathematical deadlocks and honors manual tiebreak order", () => {
    const p1 = makeParticipant(1);
    const p2 = makeParticipant(2);
    const p3 = makeParticipant(3);

    // Identical 2-1, 11-9/9-11/11-9 in circular cycle
    const deadlockMatches = [
      makeMatch("m1", "tp_1", "tp_2", "tp_1", [
        { p1: 11, p2: 9 },
        { p1: 9, p2: 11 },
        { p1: 11, p2: 9 }
      ]),
      makeMatch("m2", "tp_2", "tp_3", "tp_2", [
        { p1: 11, p2: 9 },
        { p1: 9, p2: 11 },
        { p1: 11, p2: 9 }
      ]),
      makeMatch("m3", "tp_3", "tp_1", "tp_3", [
        { p1: 11, p2: 9 },
        { p1: 9, p2: 11 },
        { p1: 11, p2: 9 }
      ])
    ];

    const deadlocked = computeGroupStandings({
      participants: [p1, p2, p3],
      matches: deadlockMatches,
      advancingCount: 2
    });
    expect(deadlocked.every((r) => r.hasUnresolvedTie)).toBe(true);

    const resolved = computeGroupStandings({
      participants: [
        makeParticipant(1, { manualTiebreakOrder: 2 }),
        makeParticipant(2, { manualTiebreakOrder: 1 }),
        makeParticipant(3, { manualTiebreakOrder: 3 })
      ],
      matches: deadlockMatches,
      advancingCount: 2
    });
    expect(resolved.every((r) => !r.hasUnresolvedTie)).toBe(true);
    expect(resolved.map((r) => r.participantId)).toEqual(["tp_2", "tp_1", "tp_3"]);
  });

  it("builds crossover bracket keeping group 1st and 2nd on opposite halves and auto-advances 6-player BYEs", () => {
    // 2 groups x 2 qualifiers = 4 bracket slots, test opposite halves (A1 vs B2, B1 vs A2)
    const slots4 = buildKnockoutSlotsFromGroups({
      groups: [
        { id: "gA", displayOrder: 0 },
        { id: "gB", displayOrder: 1 }
      ],
      groupStandingsByGroupId: {
        gA: [
          { participantId: "A1" },
          { participantId: "A2" }
        ] as unknown as ReturnType<typeof computeGroupStandings>,
        gB: [
          { participantId: "B1" },
          { participantId: "B2" }
        ] as unknown as ReturnType<typeof computeGroupStandings>
      },
      advancingPerGroup: 2
    });
    expect(slots4).toHaveLength(4);
    const a1Half = slots4.indexOf("A1") < 2 ? "TOP" : "BOTTOM";
    const a2Half = slots4.indexOf("A2") < 2 ? "TOP" : "BOTTOM";
    expect(a1Half).not.toBe(a2Half);

    const bracket4 = buildKnockoutBracket({
      orderedSlots: slots4,
      hasThirdPlaceMatch: true,
      setRules: DEFAULT_STAGE_SET_RULES
    });
    expect(bracket4).toHaveLength(4); // 2 SF + 1 Final + 1 Third Place
    const third = bracket4.find((m) => m.stageType === "THIRD_PLACE")!;
    const semis = bracket4.filter((m) => m.roundNumber === 1);
    expect(semis.every((s) => s.loserNextMatchTempId === third.tempId)).toBe(
      true
    );

    // 6 entrants -> 8-slot bracket with 2 Round-1 BYEs auto-advancing into Quarterfinals/Semifinals
    const participants6 = Array.from({ length: 6 }, (_, i) =>
      makeParticipant(i + 1, { seedNumber: i < 2 ? i + 1 : null })
    );
    const bracket6 = buildKnockoutBracket({
      participants: participants6,
      seedingMode: "SEEDED_SNAKE",
      hasThirdPlaceMatch: false,
      setRules: DEFAULT_STAGE_SET_RULES,
      randomSeed: 7
    });
    const r1Byes = bracket6.filter(
      (m) => m.roundNumber === 1 && m.status === "BYE"
    );
    expect(r1Byes).toHaveLength(2);
    const r2 = bracket6.filter((m) => m.roundNumber === 2);
    // Seed 1 advances to top SF (slot 1), Seed 2 advances to bottom SF (slot 2) on opposite bracket ends
    expect(r2.some((m) => m.player1ParticipantId === "tp_1")).toBe(true);
    expect(r2.some((m) => m.player2ParticipantId === "tp_2")).toBe(true);

    // Unseeded participants preserve input order in SEEDED_SNAKE mode
    const unseeded6 = participants6.map((p) => ({ ...p, seedNumber: null }));
    const bracketUnseeded = buildKnockoutBracket({
      participants: unseeded6,
      seedingMode: "SEEDED_SNAKE",
      hasThirdPlaceMatch: false,
      setRules: DEFAULT_STAGE_SET_RULES,
      randomSeed: 99
    });
    const r2Unseeded = bracketUnseeded.filter((m) => m.roundNumber === 2);
    expect(r2Unseeded.some((m) => m.player1ParticipantId === "tp_1")).toBe(true);
    expect(r2Unseeded.some((m) => m.player2ParticipantId === "tp_2")).toBe(true);

    // ROUND_ROBIN_ONLY with 6 players always creates 1 single ranking group
    const rrGroups = generateGroupAssignments({
      participants: participants6,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      format: "ROUND_ROBIN_ONLY",
      seedingMode: "RANDOM"
    });
    expect(rrGroups).toHaveLength(1);
    expect(rrGroups[0]!.participantIds).toHaveLength(6);
  });

  it("projects knockout bracket with GROUP_RANK placeholders, BYEs, and progressive group resolution", () => {
    const makeGroup = (
      idx: number,
      letter: string,
      playerNames: string[],
      completed: boolean
    ) => {
      const gid = `grp_${letter}`;
      const participants = playerNames.map((name, pIdx) =>
        makeParticipant(idx * 10 + pIdx + 1, {
          id: `tp_${letter}_${pIdx + 1}`,
          leaguePlayerId: `lp_${letter}_${pIdx + 1}`,
          displayName: name,
          groupId: gid,
          seedNumber: pIdx + 1
        })
      );
      const matches = completed
        ? [
            makeMatch(
              `gm_${letter}_1`,
              participants[0]!.id,
              participants[1]!.id,
              participants[0]!.id,
              [
                { p1: 11, p2: 5 },
                { p1: 11, p2: 6 }
              ],
              { groupId: gid }
            )
          ]
        : [
            makeMatch(`gm_${letter}_1`, participants[0]!.id, participants[1]!.id, null, [], {
              groupId: gid,
              status: "PENDING"
            })
          ];
      const standings = computeGroupStandings({
        participants,
        matches,
        advancingCount: 2
      });
      return {
        id: gid,
        tournamentCategoryEntryId: "entry_1",
        name: `Group ${letter}`,
        displayOrder: idx,
        participants,
        matches,
        standings
      };
    };

    // 4 groups x 2 qualifiers -> 4 QF + 2 SF + 1 Final + 1 Third Place
    const fourGroups = [
      makeGroup(0, "A", ["Ana", "Bia"], false),
      makeGroup(1, "B", ["Caio", "Davi"], false),
      makeGroup(2, "C", ["Eva", "Fabi"], false),
      makeGroup(3, "D", ["Guto", "Hugo"], false)
    ];
    const proj4 = buildProjectedKnockoutBracket({
      entryId: "entry_1",
      groups: fourGroups,
      advancingPerGroup: 2,
      hasThirdPlaceMatch: true,
      setRules: DEFAULT_STAGE_SET_RULES
    });
    expect(proj4.knockoutMatches).toHaveLength(7);
    expect(proj4.thirdPlaceMatch).not.toBeNull();
    expect(proj4.knockoutMatches.every((m) => m.isProjected)).toBe(true);
    const qfs = proj4.knockoutMatches.filter((m) => m.roundNumber === 1);
    expect(qfs).toHaveLength(4);
    expect(qfs[0]!.player1Source).toEqual({
      type: "GROUP_RANK",
      groupName: "Group A",
      groupDisplayOrder: 0,
      rank: 1
    });
    expect(qfs[0]!.player1Name).toBeNull();
    const sfs = proj4.knockoutMatches.filter((m) => m.roundNumber === 2);
    expect(sfs[0]!.player1Source).toEqual({
      type: "MATCH_WINNER",
      roundNumber: 1,
      matchOrder: 1
    });
    expect(proj4.thirdPlaceMatch!.player1Source).toEqual({
      type: "MATCH_LOSER",
      roundNumber: 2,
      matchOrder: 1
    });

    // 3 groups x 2 qualifiers -> 8-slot bracket with 2 Round-1 BYEs auto-propagating Group A #1 and Group B #1 to SF
    // Plus partial completion: Group A is done, Groups B & C are still pending
    const threeGroups = [
      makeGroup(0, "A", ["Ana", "Bia"], true),
      makeGroup(1, "B", ["Caio", "Davi"], false),
      makeGroup(2, "C", ["Eva", "Fabi"], false)
    ];
    const proj3 = buildProjectedKnockoutBracket({
      entryId: "entry_1",
      groups: threeGroups,
      advancingPerGroup: 2,
      hasThirdPlaceMatch: false,
      setRules: DEFAULT_STAGE_SET_RULES
    });
    const r1Byes3 = proj3.knockoutMatches.filter(
      (m) => m.roundNumber === 1 && m.status === "BYE"
    );
    expect(r1Byes3).toHaveLength(2);
    const sfMatches3 = proj3.knockoutMatches.filter((m) => m.roundNumber === 2);
    // Group A #1 ("Ana") resolved in SF1 slot 1 because Group A finished
    expect(sfMatches3.some((m) => m.player1Name === "Ana")).toBe(true);
    // Group B #1 has source GROUP_RANK Group B rank 1 (bottom half slot 2), player2Name still null because Group B is pending
    expect(
      sfMatches3.some(
        (m) =>
          (m.player1Source?.type === "GROUP_RANK" &&
            m.player1Source.groupName === "Group B" &&
            m.player1Source.rank === 1 &&
            m.player1Name === null) ||
          (m.player2Source?.type === "GROUP_RANK" &&
            m.player2Source.groupName === "Group B" &&
            m.player2Source.rank === 1 &&
            m.player2Name === null)
      )
    ).toBe(true);

    // attachProjectedSourcesToPersistedMatches preserves GROUP_RANK sources onto persisted matches
    const attached = attachProjectedSourcesToPersistedMatches({
      knockoutMatches: proj3.knockoutMatches.map((m) => ({
        ...m,
        id: m.id.replace("proj_", "real_")
      })),
      thirdPlaceMatch: null,
      projectedKnockoutMatches: proj3.knockoutMatches,
      projectedThirdPlaceMatch: null
    });
    expect(attached.knockoutMatches[0]!.isProjected).toBe(false);
    expect(attached.knockoutMatches[0]!.player1Source).toEqual(
      proj3.knockoutMatches[0]!.player1Source
    );
  });

  it("validates table tennis set scores, downstream guard detection, and computes final placements/points", () => {
    expect(() =>
      validateAndNormalizeMatchScore({
        bestOfSets: 5,
        status: "COMPLETED",
        player1Id: "tp_1",
        player2Id: "tp_2",
        setScores: [
          { p1: 11, p2: 8 },
          { p1: 11, p2: 9 }
        ]
      })
    ).toThrow();

    expect(() =>
      validateAndNormalizeMatchScore({
        bestOfSets: 5,
        status: "COMPLETED",
        player1Id: "tp_1",
        player2Id: "tp_2",
        setScores: [
          { p1: 13, p2: 10 }, // invalid: > 11 must have 2-point diff
          { p1: 11, p2: 5 },
          { p1: 11, p2: 6 }
        ]
      })
    ).toThrow();

    const valid = validateAndNormalizeMatchScore({
      bestOfSets: 5,
      status: "COMPLETED",
      player1Id: "tp_1",
      player2Id: "tp_2",
      setScores: [
        { p1: 14, p2: 12 },
        { p1: 8, p2: 11 },
        { p1: 11, p2: 6 },
        { p1: 11, p2: 9 }
      ]
    });
    expect(valid.winnerId).toBe("tp_1");
    expect(valid.player1SetsWon).toBe(3);
    expect(valid.player2SetsWon).toBe(1);

    // Downstream detection + placements
    const sf1 = makeMatch("sf1", "tp_1", "tp_4", "tp_1", [{ p1: 11, p2: 5 }, { p1: 11, p2: 5 }, { p1: 11, p2: 5 }], {
      stageType: "KNOCKOUT",
      roundNumber: 1,
      nextMatchId: "final",
      nextMatchSlot: 1,
      loserNextMatchId: "third",
      loserNextMatchSlot: 1
    });
    const sf2 = makeMatch("sf2", "tp_2", "tp_3", "tp_2", [{ p1: 11, p2: 5 }, { p1: 11, p2: 5 }, { p1: 11, p2: 5 }], {
      stageType: "KNOCKOUT",
      roundNumber: 1,
      nextMatchId: "final",
      nextMatchSlot: 2,
      loserNextMatchId: "third",
      loserNextMatchSlot: 2
    });
    const third = makeMatch("third", "tp_4", "tp_3", "tp_3", [{ p1: 5, p2: 11 }, { p1: 5, p2: 11 }, { p1: 5, p2: 11 }], {
      stageType: "THIRD_PLACE",
      roundNumber: 2
    });
    const final = makeMatch("final", "tp_1", "tp_2", "tp_1", [{ p1: 11, p2: 7 }, { p1: 11, p2: 7 }, { p1: 11, p2: 7 }], {
      stageType: "KNOCKOUT",
      roundNumber: 2
    });

    const downstream = collectDownstreamKnockoutMatchIds(
      [sf1, sf2, final, third],
      "sf1"
    );
    expect(downstream.startedMatchIds).toEqual(expect.arrayContaining(["final", "third"]));

    const participants = [1, 2, 3, 4, 5].map((i) => makeParticipant(i));
    const placed = computeFinalPlacements({
      format: "GROUPS_AND_KNOCKOUT",
      hasThirdPlaceMatch: true,
      participants,
      groupStandings: {},
      knockoutMatches: [sf1, sf2, final],
      thirdPlaceMatch: third,
      pointSchemeRules: DEFAULT_POINT_SCHEME_RULES
    });

    const map = new Map(placed.previews.map((p) => [p.leaguePlayerId, p]));
    expect(map.get("lp_1")?.placement).toBe(1);
    expect(map.get("lp_1")?.pointsAwarded).toBe(150);
    expect(map.get("lp_2")?.placement).toBe(2);
    expect(map.get("lp_3")?.placement).toBe(3);
    expect(map.get("lp_4")?.placement).toBe(4);
    expect(map.get("lp_5")?.placement).toBe(5);
    expect(map.get("lp_5")?.pointsAwarded).toBe(30);
  });
});
