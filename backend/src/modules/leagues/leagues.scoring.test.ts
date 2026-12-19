import { describe, expect, it } from "vitest";
import {
  attachDuplicateHints,
  computeSeasonStandings,
  computeStageStandings,
  normalizePlayerName,
  resolvePointsForPlacement
} from "./leagues.scoring.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  type LeagueCategoryView,
  type LeaguePlayerView,
  type StageEntryForStandings,
  type TournamentResultView,
  type TournamentStageView
} from "./leagues.types.js";

const now = new Date("2026-06-01T12:00:00.000Z");

const makeCategory = (
  overrides: Partial<LeagueCategoryView> = {}
): LeagueCategoryView => ({
  id: "cat_elite",
  seasonId: "season_2026",
  code: "ELITE_M",
  name: "Absoluto Masculino",
  description: null,
  displayOrder: 1,
  awardsYearEndPrizes: true,
  matchFormat: "SINGLES",
  createdAt: now,
  updatedAt: now,
  ...overrides
});

const makeStage = (
  id: string,
  stageNumber: number,
  name: string,
  status: TournamentStageView["status"] = "COMPLETED"
): TournamentStageView => ({
  id,
  leagueId: "league_1",
  seasonId: "season_2026",
  eventId: null,
  createdById: "user_1",
  stageNumber,
  name,
  location: "São Paulo",
  startsAt: now,
  status,
  mode: "MANUAL_RESULTS",
  categoryEntries: [],
  createdAt: now,
  updatedAt: now
});

const makeResult = (
  overrides: Partial<TournamentResultView> & {
    leaguePlayerId: string;
    leaguePlayerName: string;
    placement: number;
    pointsAwarded: number;
  }
): TournamentResultView => ({
  id: `res_${overrides.leaguePlayerId}_${overrides.placement}`,
  tournamentCategoryEntryId: "entry_1",
  leaguePlayerClubName: "Clube Paulista",
  partnerPlayerId: null,
  partnerPlayerName: null,
  partnerPlayerClubName: null,
  isWalkover: false,
  createdAt: now,
  updatedAt: now,
  ...overrides
});

describe("leagues.scoring", () => {
  it("normalizes player names with accents, casing, and extra whitespace", () => {
    expect(normalizePlayerName("  João   Pêdro  da Silva ")).toBe(
      "joao pedro da silva"
    );
  });

  it("attaches duplicate hints for matching or subset normalized names", () => {
    const players: LeaguePlayerView[] = [
      {
        id: "p1",
        leagueId: "l1",
        displayName: "João Silva",
        normalizedName: "joao silva",
        clubName: "Club A",
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: "BR",
        userId: null,
        linkStatus: "UNLINKED",
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "p2",
        leagueId: "l1",
        displayName: "Joao   Silva",
        normalizedName: "joao silva",
        clubName: "Club B",
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: "BR",
        userId: null,
        linkStatus: "UNLINKED",
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "p3",
        leagueId: "l1",
        displayName: "Maria Souza",
        normalizedName: "maria souza",
        clubName: "Club A",
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: "BR",
        userId: null,
        linkStatus: "UNLINKED",
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      }
    ];

    const withHints = attachDuplicateHints(players);
    expect(withHints[0]?.potentialDuplicates.map((d) => d.id)).toEqual(["p2"]);
    expect(withHints[2]?.potentialDuplicates).toEqual([]);
  });

  it("resolves placement points with W.O. = 0 and participation fallback", () => {
    expect(resolvePointsForPlacement(1, false, DEFAULT_POINT_SCHEME_RULES)).toBe(
      150
    );
    expect(resolvePointsForPlacement(3, false, DEFAULT_POINT_SCHEME_RULES)).toBe(
      50
    );
    expect(resolvePointsForPlacement(4, false, DEFAULT_POINT_SCHEME_RULES)).toBe(
      30
    );
    expect(resolvePointsForPlacement(9, false, DEFAULT_POINT_SCHEME_RULES)).toBe(
      10
    );
    expect(resolvePointsForPlacement(1, true, DEFAULT_POINT_SCHEME_RULES)).toBe(
      0
    );
  });

  it("handles shared 3rd and 5th placements on stage podium and excludes W.O. ghosts", () => {
    const category = makeCategory();
    const s1 = makeStage("stage_1", 1, "1ª Etapa");
    const entries: StageEntryForStandings[] = [
      {
        tournamentId: "stage_1",
        stageNumber: 1,
        tournamentName: "1ª Etapa",
        startsAt: now,
        tournamentStatus: "COMPLETED",
        entryId: "entry_1",
        entryStatus: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        results: [
          makeResult({ leaguePlayerId: "p1", leaguePlayerName: "Ana", placement: 1, pointsAwarded: 150 }),
          makeResult({ leaguePlayerId: "p2", leaguePlayerName: "Bia", placement: 2, pointsAwarded: 105 }),
          makeResult({ leaguePlayerId: "p3", leaguePlayerName: "Caio", placement: 3, pointsAwarded: 50 }),
          makeResult({ leaguePlayerId: "p4", leaguePlayerName: "Dani", placement: 3, pointsAwarded: 50 }),
          makeResult({ leaguePlayerId: "p5", leaguePlayerName: "Eva", placement: 5, pointsAwarded: 30 }),
          makeResult({ leaguePlayerId: "p6", leaguePlayerName: "Fábio", placement: 5, pointsAwarded: 30 }),
          makeResult({
            leaguePlayerId: "p_wo",
            leaguePlayerName: "Ghost WO",
            placement: 9,
            pointsAwarded: 0,
            isWalkover: true
          })
        ]
      }
    ];

    const res = computeStageStandings({
      leagueId: "league_1",
      leagueSlug: "liga-1",
      seasonId: "season_2026",
      seasonName: "2026",
      category,
      tournament: s1,
      stages: [s1],
      entries,
      search: "Caio"
    });

    expect(res.podium).toHaveLength(3);
    expect(res.podium[2]?.rank).toBe(3);
    expect(res.podium[2]?.entries.map((e) => e.displayName)).toEqual([
      "Caio",
      "Dani"
    ]);
    expect(res.rows.find((r) => r.playerId === "p_wo")).toBeUndefined();
    expect(res.rows.find((r) => r.playerId === "p3")?.matchesSearch).toBe(true);
    expect(res.rows.find((r) => r.playerId === "p3")?.isTied).toBe(true);
  });

  it("returns empty podium/rows when stage category is CANCELLED_NO_QUORUM", () => {
    const category = makeCategory();
    const s1 = makeStage("stage_1", 1, "1ª Etapa");
    const res = computeStageStandings({
      leagueId: "league_1",
      leagueSlug: "liga-1",
      seasonId: "season_2026",
      seasonName: "2026",
      category,
      tournament: s1,
      stages: [s1],
      entries: [
        {
          tournamentId: "stage_1",
          stageNumber: 1,
          tournamentName: "1ª Etapa",
          startsAt: now,
          tournamentStatus: "COMPLETED",
          entryId: "entry_1",
          entryStatus: "CANCELLED_NO_QUORUM",
          pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
          results: []
        }
      ]
    });

    expect(res.entryStatus).toBe("CANCELLED_NO_QUORUM");
    expect(res.podium).toEqual([]);
    expect(res.rows).toEqual([]);
  });

  it("applies all 5 season tie-breaker criteria in exact precedence order", () => {
    const category = makeCategory();
    const s1 = makeStage("s1", 1, "Etapa 1");
    const s2 = makeStage("s2", 2, "Etapa 2");
    const s3 = makeStage("s3", 3, "Etapa 3");

    // All players tie on Total Points = 200:
    // - p_high: 150 + 50 (highest = 150, 1st = 1, stages = 2)
    // - p_first: 100 + 100? Let's test 1st-place count with equal highest=150:
    //   p_one_first: 150 (1st) + 50 (3rd) = 200 -> 1st=1
    //   Wait: let's test tie-breaker 3 (1st places) separately with two players:
    //   p_a: stage1=100 (1st), stage2=100 (1st) -> total=200, highest=100, 1st=2, stages=2
    //   p_b: stage1=100 (2nd), stage2=100 (2nd) -> total=200, highest=100, 1st=0, stages=2
    // - tie-breaker 4 (stages attended):
    //   p_c: stage1=100 (2nd), stage2=50 (3rd), stage3=50 (3rd) -> total=200, highest=100, 1st=0, stages=3
    // - tie-breaker 5 (alphabetical):
    //   p_alpha vs p_zeta with identical stats (total=150, highest=150, 1st=1, stages=1)
    const entries: StageEntryForStandings[] = [
      {
        tournamentId: "s1",
        stageNumber: 1,
        tournamentName: "Etapa 1",
        startsAt: now,
        tournamentStatus: "COMPLETED",
        entryId: "e1",
        entryStatus: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        results: [
          makeResult({ leaguePlayerId: "p_high", leaguePlayerName: "High", placement: 1, pointsAwarded: 150 }),
          makeResult({ leaguePlayerId: "p_a", leaguePlayerName: "TwoFirsts", placement: 1, pointsAwarded: 100 }),
          makeResult({ leaguePlayerId: "p_b", leaguePlayerName: "NoFirsts", placement: 2, pointsAwarded: 100 }),
          makeResult({ leaguePlayerId: "p_c", leaguePlayerName: "ThreeStages", placement: 2, pointsAwarded: 100 }),
          makeResult({ leaguePlayerId: "p_zeta", leaguePlayerName: "Zeta", placement: 1, pointsAwarded: 150 }),
          makeResult({ leaguePlayerId: "p_alpha", leaguePlayerName: "Alpha", placement: 1, pointsAwarded: 150 })
        ]
      },
      {
        tournamentId: "s2",
        stageNumber: 2,
        tournamentName: "Etapa 2",
        startsAt: now,
        tournamentStatus: "COMPLETED",
        entryId: "e2",
        entryStatus: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        results: [
          makeResult({ leaguePlayerId: "p_high", leaguePlayerName: "High", placement: 3, pointsAwarded: 50 }),
          makeResult({ leaguePlayerId: "p_a", leaguePlayerName: "TwoFirsts", placement: 1, pointsAwarded: 100 }),
          makeResult({ leaguePlayerId: "p_b", leaguePlayerName: "NoFirsts", placement: 2, pointsAwarded: 100 }),
          makeResult({ leaguePlayerId: "p_c", leaguePlayerName: "ThreeStages", placement: 3, pointsAwarded: 50 })
        ]
      },
      {
        tournamentId: "s3",
        stageNumber: 3,
        tournamentName: "Etapa 3",
        startsAt: now,
        tournamentStatus: "COMPLETED",
        entryId: "e3",
        entryStatus: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        results: [
          makeResult({ leaguePlayerId: "p_c", leaguePlayerName: "ThreeStages", placement: 3, pointsAwarded: 50 }),
          // W.O. must not count as stage attended or add points
          makeResult({ leaguePlayerId: "p_b", leaguePlayerName: "NoFirsts", placement: 9, pointsAwarded: 0, isWalkover: true })
        ]
      }
    ];

    const res = computeSeasonStandings({
      leagueId: "league_1",
      leagueSlug: "liga-1",
      seasonId: "season_2026",
      seasonName: "2026",
      category,
      stages: [s1, s2, s3],
      entries
    });

    expect(res.rows.map((r) => r.playerId)).toEqual([
      "p_high",   // 200 pts, highest=150
      "p_a",      // 200 pts, highest=100, 1st=2
      "p_c",      // 200 pts, highest=100, 1st=0, stages=3
      "p_b",      // 200 pts, highest=100, 1st=0, stages=2 (W.O. ignored)
      "p_alpha",  // 150 pts, alphabetical before Zeta
      "p_zeta"    // 150 pts
    ]);

    // Alpha and Zeta share identical tie-breaker metrics (1-4), so they share rank 5
    expect(res.rows[4]?.rank).toBe(5);
    expect(res.rows[4]?.isTied).toBe(true);
    expect(res.rows[5]?.rank).toBe(5);
    expect(res.rows[5]?.isTied).toBe(true);
  });

  it("awards full points to both partners in DOUBLES categories across stage and season standings", () => {
    const doublesCat = makeCategory({
      id: "cat_doubles",
      code: "DUPLAS",
      name: "Duplas Mistas",
      matchFormat: "DOUBLES"
    });
    const s1 = makeStage("s1", 1, "Etapa 1");
    const s2 = makeStage("s2", 2, "Etapa 2");

    const entries: StageEntryForStandings[] = [
      {
        tournamentId: "s1",
        stageNumber: 1,
        tournamentName: "Etapa 1",
        startsAt: now,
        tournamentStatus: "COMPLETED",
        entryId: "e1",
        entryStatus: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        results: [
          makeResult({
            leaguePlayerId: "p_rafael",
            leaguePlayerName: "Rafael Mendes",
            partnerPlayerId: "p_camila",
            partnerPlayerName: "Camila Ferreira",
            partnerPlayerClubName: "Arena Carioca",
            placement: 1,
            pointsAwarded: 150
          })
        ]
      },
      {
        tournamentId: "s2",
        stageNumber: 2,
        tournamentName: "Etapa 2",
        startsAt: now,
        tournamentStatus: "COMPLETED",
        entryId: "e2",
        entryStatus: "ACTIVE",
        pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
        results: [
          makeResult({
            leaguePlayerId: "p_camila",
            leaguePlayerName: "Camila Ferreira",
            partnerPlayerId: "p_lucas",
            partnerPlayerName: "Lucas Sato",
            partnerPlayerClubName: "Nikkei Curitiba",
            placement: 2,
            pointsAwarded: 105
          })
        ]
      }
    ];

    const stageRes = computeStageStandings({
      leagueId: "league_1",
      leagueSlug: "liga-1",
      seasonId: "season_2026",
      seasonName: "2026",
      category: doublesCat,
      tournament: s1,
      stages: [s1, s2],
      entries,
      search: "Camila"
    });

    expect(stageRes.rows[0]?.displayName).toBe("Rafael Mendes / Camila Ferreira");
    expect(stageRes.rows[0]?.matchesSearch).toBe(true);
    expect(stageRes.podium[0]?.entries[0]?.partnerDisplayName).toBe(
      "Camila Ferreira"
    );

    const seasonRes = computeSeasonStandings({
      leagueId: "league_1",
      leagueSlug: "liga-1",
      seasonId: "season_2026",
      seasonName: "2026",
      category: doublesCat,
      stages: [s1, s2],
      entries
    });

    // Camila earned 150 (with Rafael) + 105 (with Lucas) = 255
    const camila = seasonRes.rows.find((r) => r.playerId === "p_camila");
    expect(camila?.totalPoints).toBe(255);
    expect(camila?.partnerNames).toEqual(["Rafael Mendes", "Lucas Sato"]);
    expect(seasonRes.rows.find((r) => r.playerId === "p_rafael")?.totalPoints).toBe(150);
    expect(seasonRes.rows.find((r) => r.playerId === "p_lucas")?.totalPoints).toBe(105);
  });
});
