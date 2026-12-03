import { describe, expect, it } from "vitest";
import { DEFAULT_POINT_SCHEME_RULES } from "./leagues.types.js";
import {
  buildKnockoutBracket,
  buildKnockoutSlotsFromGroups,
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
    expect(r2.some((m) => m.player1ParticipantId === "tp_1")).toBe(true);
    expect(r2.some((m) => m.player1ParticipantId === "tp_2")).toBe(true);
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
