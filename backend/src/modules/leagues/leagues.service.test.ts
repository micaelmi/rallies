import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { InsufficientBalanceError } from "../wallet/wallet.types.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { LeaguesService } from "./leagues.service.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  LEAGUE_MONTHLY_COIN_COST,
  LeagueNotFoundError,
  LeaguePlayerAlreadyLinkedError,
  LeagueResourceNotFoundError,
  LeagueValidationError,
  TOURNAMENT_CREATE_COIN_COST,
  UnauthorizedLeagueActionError,
  type LeagueDetail,
  type LeaguePlayerView,
  type LeagueProfilesLookup,
  type LeaguesRepository
} from "./leagues.types.js";

const now = new Date("2026-06-01T12:00:00.000Z");

const baseLeague: LeagueDetail = {
  id: "league_1",
  slug: "liga-teste",
  name: "Liga Teste",
  description: null,
  logoUrl: null,
  ownerId: "owner_1",
  visibility: "PUBLIC",
  monthlyCoinCost: 200,
  billingStatus: "ACTIVE",
  lastBilledAt: now,
  billingExpiresAt: new Date(now.getTime() + 30 * 86400_000),
  canManage: false,
  seasons: [
    {
      id: "season_1",
      leagueId: "league_1",
      name: "2026",
      isActive: true,
      categories: [
        {
          id: "cat_singles",
          seasonId: "season_1",
          code: "ELITE",
          name: "Elite",
          description: null,
          displayOrder: 1,
          awardsYearEndPrizes: true,
          matchFormat: "SINGLES",
          createdAt: now,
          updatedAt: now
        },
        {
          id: "cat_doubles",
          seasonId: "season_1",
          code: "DUPLAS",
          name: "Duplas",
          description: null,
          displayOrder: 2,
          awardsYearEndPrizes: true,
          matchFormat: "DOUBLES",
          createdAt: now,
          updatedAt: now
        }
      ],
      createdAt: now,
      updatedAt: now
    }
  ],
  pointSchemes: [
    {
      id: "ps_1",
      leagueId: "league_1",
      name: "Standard",
      isDefault: true,
      rules: DEFAULT_POINT_SCHEME_RULES,
      createdAt: now,
      updatedAt: now
    }
  ],
  stages: [
    {
      id: "stage_1",
      leagueId: "league_1",
      seasonId: "season_1",
      eventId: null,
      createdById: "owner_1",
      stageNumber: 1,
      name: "Etapa 1",
      location: "SP",
      startsAt: now,
      status: "DRAFT",
      mode: "MANUAL_RESULTS",
      categoryEntries: [],
      createdAt: now,
      updatedAt: now
    }
  ],
  members: [
    {
      id: "mem_1",
      leagueId: "league_1",
      userId: "owner_1",
      username: "owner",
      fullName: "Owner User",
      avatarUrl: null,
      role: "OWNER",
      createdAt: now,
      updatedAt: now
    },
    {
      id: "mem_2",
      leagueId: "league_1",
      userId: "admin_1",
      username: "admin",
      fullName: "Admin User",
      avatarUrl: null,
      role: "ADMIN",
      createdAt: now,
      updatedAt: now
    }
  ],
  playersCount: 3,
  createdAt: now,
  updatedAt: now
};

const createMockRepo = (
  overrides: Partial<LeaguesRepository> = {}
): LeaguesRepository =>
  ({
    createLeague: vi.fn(async () => baseLeague),
    findLeagueBySlugOrId: vi.fn(async () => baseLeague),
    searchPublicLeagues: vi.fn(async () => ({ items: [], page: 1, limit: 20, total: 0 })),
    listManagedLeagues: vi.fn(async () => []),
    updateLeague: vi.fn(async () => baseLeague),
    renewLeagueBilling: vi.fn(async (_id, params) => ({
      ...baseLeague,
      lastBilledAt: params.lastBilledAt,
      billingExpiresAt: params.billingExpiresAt
    })),
    findUserByIdentifier: vi.fn(async () => null),
    upsertLeagueMember: vi.fn(),
    removeLeagueMember: vi.fn(async () => true),
    createSeason: vi.fn(),
    updateSeason: vi.fn(),
    findSeasonById: vi.fn(async (_lId, sId) =>
      sId === "season_1" ? baseLeague.seasons[0]! : null
    ),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
    findCategoryById: vi.fn(async (_lId, cId) =>
      baseLeague.seasons[0]!.categories.find((c) => c.id === cId) ?? null
    ),
    createPointScheme: vi.fn(),
    updatePointScheme: vi.fn(),
    listPlayers: vi.fn(async () => []),
    findPlayersByIds: vi.fn(async (_lId: string, ids: string[]) =>
      ids.map((id) => ({
        id,
        leagueId: "league_1",
        displayName: `Player ${id}`,
        normalizedName: `player ${id}`,
        clubName: null,
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: null,
        userId: null,
        linkStatus: "UNLINKED",
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      }))
    ),
    createPlayer: vi.fn(),
    updatePlayer: vi.fn(),
    getMergePreview: vi.fn(),
    mergePlayers: vi.fn(),
    eventExists: vi.fn(async () => true),
    createStage: vi.fn(async () => baseLeague.stages[0]!),
    findStageById: vi.fn(async (_lId, tId) =>
      tId === "stage_1" ? baseLeague.stages[0]! : null
    ),
    updateStage: vi.fn(),
    getStageCategoryEntry: vi.fn(async () => null),
    saveStageCategoryResults: vi.fn(async (params) => ({
      id: "entry_1",
      tournamentId: params.tournamentId,
      categoryId: params.categoryId,
      status: params.status,
      pointSchemeSnapshot: params.pointSchemeSnapshot,
      results: []
    })),
    listSeasonCategoryEntriesForStandings: vi.fn(async () => ({
      stages: [],
      entries: []
    })),
    findAcceptedPlayerByUserId: vi.fn(async () => null),
    findPlayerById: vi.fn(async () => null),
    createPlayerInvite: vi.fn(),
    unlinkPlayer: vi.fn(),
    listInvitesForUser: vi.fn(async () => []),
    respondToInvite: vi.fn(),
    listAcceptedPlayerLeaguesForUser: vi.fn(async () => []),
    deleteLeague: vi.fn(async () => true),
    deleteSeason: vi.fn(async () => true),
    deleteStage: vi.fn(async () => true),
    deletePlayer: vi.fn(async () => true),
    ...overrides
  }) as unknown as LeaguesRepository;

const createMockWalletService = (
  consumeImpl?: WalletService["consumeCredits"]
): WalletService =>
  ({
    consumeCredits: vi.fn(
      consumeImpl ??
        (async () => ({
          wallet: { userId: "owner_1", balance: 800, currency: "RALLIES_COINS", updatedAt: now },
          entry: { id: "le_1", walletId: "w_1", type: "DEBIT", amount: 200, referenceType: "LEAGUE", referenceId: "ref", description: null, createdAt: now },
          alreadyProcessed: false
        }))
    )
  }) as unknown as WalletService;

describe("LeaguesService", () => {
  it("charges 200 coins idempotently on createLeague and propagates 402 InsufficientBalanceError", async () => {
    const repo = createMockRepo();
    const wallet = createMockWalletService();
    const service = new LeaguesService(repo, wallet);
    const key = randomUUID();

    const created = await service.createLeague("owner_1", {
      name: "Liga Teste",
      visibility: "PUBLIC",
      idempotencyKey: key
    });

    expect(created.canManage).toBe(true);
    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "owner_1",
      LEAGUE_MONTHLY_COIN_COST,
      "LEAGUE_SUBSCRIPTION_CREATE",
      key,
      expect.stringContaining("Liga Teste")
    );

    const brokeWallet = createMockWalletService(async () => {
      throw new InsufficientBalanceError(50, 200);
    });
    const brokeService = new LeaguesService(repo, brokeWallet);
    await expect(
      brokeService.createLeague("owner_1", {
        name: "Liga Broke",
        visibility: "PUBLIC",
        idempotencyKey: randomUUID()
      })
    ).rejects.toBeInstanceOf(InsufficientBalanceError);
  });

  it("validates season before charging 100 coins on createStage", async () => {
    const repo = createMockRepo();
    const wallet = createMockWalletService();
    const service = new LeaguesService(repo, wallet);

    await expect(
      service.createStage(
        "league_1",
        { userId: "admin_1", role: "USER" },
        {
          seasonId: "missing_season",
          name: "Etapa Inválida",
          startsAt: now.toISOString(),
          mode: "MANUAL_RESULTS",
          idempotencyKey: randomUUID()
        }
      )
    ).rejects.toThrow("LEAGUE_RESOURCE_NOT_FOUND");
    expect(wallet.consumeCredits).not.toHaveBeenCalled();

    const key = randomUUID();
    await service.createStage(
      "league_1",
      { userId: "admin_1", role: "USER" },
      {
        seasonId: "season_1",
        name: "Etapa 2",
        startsAt: now.toISOString(),
        mode: "MANUAL_RESULTS",
        idempotencyKey: key
      }
    );

    expect(wallet.consumeCredits).toHaveBeenCalledWith(
      "admin_1",
      TOURNAMENT_CREATE_COIN_COST,
      "TOURNAMENT_CREATE",
      key,
      expect.stringContaining("Etapa 2")
    );
  });

  it("enforces PRIVATE league visibility and manager/owner permissions", async () => {
    const privateLeague: LeagueDetail = { ...baseLeague, visibility: "PRIVATE" };
    const repo = createMockRepo({
      findLeagueBySlugOrId: vi.fn(async () => privateLeague)
    });
    const service = new LeaguesService(repo, createMockWalletService());

    await expect(
      service.getLeague("liga-teste", { userId: "stranger", role: "USER" })
    ).rejects.toBeInstanceOf(LeagueNotFoundError);

    const asAdmin = await service.getLeague("liga-teste", {
      userId: "admin_1",
      role: "USER"
    });
    expect(asAdmin.canManage).toBe(true);

    await expect(
      service.renewLeague(
        "league_1",
        { userId: "admin_1", role: "USER" },
        randomUUID()
      )
    ).rejects.toBeInstanceOf(UnauthorizedLeagueActionError);
  });

  it("rejects duplicate canonical players in singles and doubles stage result submissions", async () => {
    const repo = createMockRepo();
    const service = new LeaguesService(repo, createMockWalletService());

    await expect(
      service.saveStageCategoryResults(
        "league_1",
        "stage_1",
        "cat_singles",
        { userId: "owner_1", role: "USER" },
        {
          status: "ACTIVE",
          pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
          publishStage: true,
          results: [
            { leaguePlayerId: "p1", placement: 1, isWalkover: false },
            { leaguePlayerId: "p1", placement: 2, isWalkover: false }
          ]
        }
      )
    ).rejects.toBeInstanceOf(LeagueValidationError);

    await expect(
      service.saveStageCategoryResults(
        "league_1",
        "stage_1",
        "cat_doubles",
        { userId: "owner_1", role: "USER" },
        {
          status: "ACTIVE",
          pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
          publishStage: true,
          results: [
            { leaguePlayerId: "p1", partnerPlayerId: "p2", placement: 1, isWalkover: false },
            { leaguePlayerId: "p3", partnerPlayerId: "p2", placement: 2, isWalkover: false }
          ]
        }
      )
    ).rejects.toBeInstanceOf(LeagueValidationError);
  });

  it("delegates merge preview and conflict resolution to repository", async () => {
    const mergePreviewMock = vi.fn(async () => ({
      sourcePlayer: {
        id: "p_src",
        leagueId: "league_1",
        displayName: "Joao",
        normalizedName: "joao",
        clubName: null,
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: null,
        userId: null,
        linkStatus: "UNLINKED" as const,
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      },
      targetPlayer: {
        id: "p_tgt",
        leagueId: "league_1",
        displayName: "João",
        normalizedName: "joao",
        clubName: null,
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: null,
        userId: null,
        linkStatus: "UNLINKED" as const,
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      },
      sourceResultCount: 1,
      targetResultCount: 1,
      conflicts: []
    }));
    const mergePlayersMock = vi.fn(async () => ({
      mergedIntoPlayer: {
        id: "p_tgt",
        leagueId: "league_1",
        displayName: "João",
        normalizedName: "joao",
        clubName: null,
        affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
        countryCode: null,
        userId: null,
        linkStatus: "UNLINKED" as const,
        linkedUsername: null,
        linkedFullName: null,
        linkedAvatarUrl: null,
        pendingInviteId: null,
        createdAt: now,
        updatedAt: now
      },
      deletedPlayerId: "p_src",
      reassignedCount: 1,
      resolvedConflictsCount: 1
    }));

    const repo = createMockRepo({
      getMergePreview: mergePreviewMock,
      mergePlayers: mergePlayersMock
    });
    const service = new LeaguesService(repo, createMockWalletService());

    await service.getMergePreview(
      "league_1",
      { userId: "owner_1", role: "USER" },
      "p_src",
      "p_tgt"
    );
    expect(mergePreviewMock).toHaveBeenCalledWith("league_1", "p_src", "p_tgt");

    const merged = await service.mergePlayers(
      "league_1",
      { userId: "owner_1", role: "USER" },
      {
        sourcePlayerId: "p_src",
        targetPlayerId: "p_tgt",
        conflictResolution: "KEEP_HIGHER_POINTS"
      }
    );
    expect(merged.resolvedConflictsCount).toBe(1);
    expect(mergePlayersMock).toHaveBeenCalledWith(
      "league_1",
      "p_src",
      "p_tgt",
      "KEEP_HIGHER_POINTS"
    );
  });

  it("rejects reserved league slugs on creation", async () => {
    const service = new LeaguesService(createMockRepo(), createMockWalletService());
    await expect(
      service.createLeague("owner_1", {
        name: "Invites League",
        slug: "invites",
        visibility: "PUBLIC",
        idempotencyKey: randomUUID()
      })
    ).rejects.toBeInstanceOf(LeagueValidationError);
    await expect(
      service.createLeague("owner_1", {
        name: "Profiles League",
        slug: "profiles",
        visibility: "PUBLIC",
        idempotencyKey: randomUUID()
      })
    ).rejects.toBeInstanceOf(LeagueValidationError);
  });

  it("strips @ on invite, enforces already-linked 409 conflict details, and avoids charging coins", async () => {
    const existingPlayer: LeaguePlayerView = {
      id: "lp_1",
      leagueId: "league_1",
      displayName: "Rafael",
      normalizedName: "rafael",
      clubName: null,
      affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
      countryCode: null,
      userId: null,
      linkStatus: "UNLINKED",
      linkedUsername: null,
      linkedFullName: null,
      linkedAvatarUrl: null,
      pendingInviteId: null,
      createdAt: now,
      updatedAt: now
    };
    const alreadyAccepted: LeaguePlayerView = {
      ...existingPlayer,
      id: "lp_existing",
      displayName: "Rafael Existing",
      userId: "user_rafael",
      linkStatus: "ACCEPTED",
      linkedUsername: "rafael_tt"
    };

    const profilesLookup: LeagueProfilesLookup = {
      resolveProfileIdentityByUsername: vi.fn(async (u) =>
        u === "rafael_tt"
          ? {
              userId: "user_rafael",
              username: "rafael_tt",
              fullName: "Rafael Silva",
              avatarUrl: null
            }
          : null
      ),
      resolveVisibleProfileOwnerByUsername: vi.fn()
    };

    const createInviteMock = vi.fn(async () => ({
      player: {
        ...existingPlayer,
        userId: "user_rafael",
        linkStatus: "PENDING" as const,
        linkedUsername: "rafael_tt",
        pendingInviteId: "inv_1"
      },
      invite: {
        id: "inv_1",
        leagueId: "league_1",
        leagueSlug: "liga-teste",
        leagueName: "Liga Teste",
        leagueLogoUrl: null,
        leaguePlayerId: "lp_1",
        playerDisplayName: "Rafael",
        playerClubName: null,
        invitedUserId: "user_rafael",
        invitedUsername: "rafael_tt",
        invitedByUserId: "owner_1",
        invitedByName: "Owner User",
        status: "PENDING" as const,
        respondedAt: null,
        createdAt: now,
        updatedAt: now
      }
    }));

    const wallet = createMockWalletService();
    const repoOk = createMockRepo({
      findPlayerById: vi.fn(async () => existingPlayer),
      findAcceptedPlayerByUserId: vi.fn(async () => null),
      createPlayerInvite: createInviteMock
    });

    const serviceOk = new LeaguesService(repoOk, wallet, profilesLookup);
    const invited = await serviceOk.invitePlayer(
      "league_1",
      "lp_1",
      { userId: "owner_1", role: "USER" },
      { username: "@rafael_tt" }
    );
    expect(invited.invite.id).toBe("inv_1");
    expect(wallet.consumeCredits).not.toHaveBeenCalled();

    const repoConflict = createMockRepo({
      findPlayerById: vi.fn(async () => existingPlayer),
      findAcceptedPlayerByUserId: vi.fn(async () => alreadyAccepted)
    });
    const serviceConflict = new LeaguesService(
      repoConflict,
      wallet,
      profilesLookup
    );

    await expect(
      serviceConflict.invitePlayer(
        "league_1",
        "lp_1",
        { userId: "owner_1", role: "USER" },
        { username: "rafael_tt" }
      )
    ).rejects.toMatchObject({
      code: "LEAGUE_PLAYER_USER_ALREADY_LINKED",
      statusCode: 409,
      details: {
        existingPlayerId: "lp_existing",
        existingPlayerName: "Rafael Existing",
        username: "rafael_tt"
      }
    });
    expect(LeaguePlayerAlreadyLinkedError).toBeDefined();
    expect(LeagueResourceNotFoundError).toBeDefined();
  });

  it("filters PRIVATE leagues and extracts Singles/Doubles podiums for profile league rankings", async () => {
    const profilesLookup: LeagueProfilesLookup = {
      resolveProfileIdentityByUsername: vi.fn(),
      resolveVisibleProfileOwnerByUsername: vi.fn(async (username) => ({
        userId: "user_rafael",
        username
      }))
    };

    const singlesCat = baseLeague.seasons[0]!.categories[0]!;
    const doublesCat = baseLeague.seasons[0]!.categories[1]!;

    const listAcceptedMock = vi.fn(async () => [
      {
        leaguePlayer: {
          id: "lp_rafael_pub",
          leagueId: "league_pub",
          displayName: "Rafael Pub",
          normalizedName: "rafael pub",
          clubName: "Nipo",
          affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
          countryCode: "BR",
          userId: "user_rafael",
          linkStatus: "ACCEPTED" as const,
          linkedUsername: "rafael_tt",
          linkedFullName: "Rafael",
          linkedAvatarUrl: null,
          pendingInviteId: null,
          createdAt: now,
          updatedAt: now
        },
        league: {
          id: "league_pub",
          slug: "liga-publica",
          name: "Liga Publica",
          logoUrl: null,
          visibility: "PUBLIC" as const,
          ownerId: "owner_1",
          managerUserIds: ["owner_1"]
        },
        season: baseLeague.seasons[0]!,
        stages: [
          {
            ...baseLeague.stages[0]!,
            id: "stage_pub_1",
            status: "COMPLETED" as const
          }
        ],
        entriesByCategory: {
          [singlesCat.id]: [
            {
              tournamentId: "stage_pub_1",
              stageNumber: 1,
              tournamentName: "Etapa 1",
              startsAt: now,
              tournamentStatus: "COMPLETED" as const,
              entryId: "entry_s1",
              entryStatus: "ACTIVE" as const,
              pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
              results: [
                {
                  id: "r_1",
                  tournamentCategoryEntryId: "entry_s1",
                  leaguePlayerId: "lp_rafael_pub",
                  leaguePlayerName: "Rafael Pub",
                  leaguePlayerClubName: "Nipo",
                  partnerPlayerId: null,
                  partnerPlayerName: null,
                  partnerPlayerClubName: null,
                  placement: 1,
                  pointsAwarded: 150,
                  isWalkover: false,
                  createdAt: now,
                  updatedAt: now
                }
              ]
            }
          ],
          [doublesCat.id]: [
            {
              tournamentId: "stage_pub_1",
              stageNumber: 1,
              tournamentName: "Etapa 1",
              startsAt: now,
              tournamentStatus: "COMPLETED" as const,
              entryId: "entry_d1",
              entryStatus: "ACTIVE" as const,
              pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
              results: [
                {
                  id: "r_2",
                  tournamentCategoryEntryId: "entry_d1",
                  leaguePlayerId: "lp_partner",
                  leaguePlayerName: "Lucas D.",
                  leaguePlayerClubName: "Nipo",
                  partnerPlayerId: "lp_rafael_pub",
                  partnerPlayerName: "Rafael Pub",
                  partnerPlayerClubName: "Nipo",
                  placement: 2,
                  pointsAwarded: 120,
                  isWalkover: false,
                  createdAt: now,
                  updatedAt: now
                }
              ]
            }
          ]
        }
      },
      {
        leaguePlayer: {
          id: "lp_rafael_priv",
          leagueId: "league_priv",
          displayName: "Rafael Priv",
          normalizedName: "rafael priv",
          clubName: null,
          affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
          countryCode: null,
          userId: "user_rafael",
          linkStatus: "ACCEPTED" as const,
          linkedUsername: "rafael_tt",
          linkedFullName: "Rafael",
          linkedAvatarUrl: null,
          pendingInviteId: null,
          createdAt: now,
          updatedAt: now
        },
        league: {
          id: "league_priv",
          slug: "liga-privada",
          name: "Liga Privada",
          logoUrl: null,
          visibility: "PRIVATE" as const,
          ownerId: "owner_1",
          managerUserIds: ["owner_1"]
        },
        season: baseLeague.seasons[0]!,
        stages: [
          {
            ...baseLeague.stages[0]!,
            id: "stage_priv_1",
            status: "COMPLETED" as const
          }
        ],
        entriesByCategory: {
          [singlesCat.id]: [
            {
              tournamentId: "stage_priv_1",
              stageNumber: 1,
              tournamentName: "Etapa Privada",
              startsAt: now,
              tournamentStatus: "COMPLETED" as const,
              entryId: "entry_priv_1",
              entryStatus: "ACTIVE" as const,
              pointSchemeSnapshot: DEFAULT_POINT_SCHEME_RULES,
              results: [
                {
                  id: "r_priv_1",
                  tournamentCategoryEntryId: "entry_priv_1",
                  leaguePlayerId: "lp_rafael_priv",
                  leaguePlayerName: "Rafael Priv",
                  leaguePlayerClubName: null,
                  partnerPlayerId: null,
                  partnerPlayerName: null,
                  partnerPlayerClubName: null,
                  placement: 1,
                  pointsAwarded: 150,
                  isWalkover: false,
                  createdAt: now,
                  updatedAt: now
                }
              ]
            }
          ]
        }
      }
    ]);

    const repo = createMockRepo({
      listAcceptedPlayerLeaguesForUser: listAcceptedMock
    });
    const service = new LeaguesService(
      repo,
      createMockWalletService(),
      profilesLookup
    );

    const anonResult = await service.getProfileLeagueRankings("rafael_tt");
    expect(anonResult.items).toHaveLength(2);
    expect(anonResult.items.every((c) => c.leagueSlug === "liga-publica")).toBe(
      true
    );
    const doublesCard = anonResult.items.find(
      (c) => c.matchFormat === "DOUBLES"
    );
    expect(doublesCard?.recentPodiums[0]?.partnerDisplayName).toBe("Lucas D.");

    const ownerResult = await service.getProfileLeagueRankings("rafael_tt", {
      userId: "user_rafael",
      role: "USER"
    });
    expect(ownerResult.items).toHaveLength(3);
    expect(ownerResult.items.some((c) => c.leagueSlug === "liga-privada")).toBe(
      true
    );
  });

  it("emits, resolves, and expires LEAGUE_PLAYER_INVITE notifications on invite, respond, and unlink", async () => {
    const profilesLookup: LeagueProfilesLookup = {
      resolveProfileIdentityByUsername: vi.fn(async () => ({
        userId: "user_rafael",
        username: "rafael_tt",
        fullName: "Rafael",
        avatarUrl: null
      })),
      resolveVisibleProfileOwnerByUsername: vi.fn()
    };

    const existingPlayer: LeaguePlayerView = {
      id: "lp_1",
      leagueId: "league_1",
      displayName: "Rafael",
      normalizedName: "rafael",
      clubName: "Pinheiros",
      affiliation: null,
        birthDate: null,
        gender: null,
        rating: null,
      countryCode: "BR",
      userId: null,
      linkedUsername: null,
      linkedFullName: null,
      linkedAvatarUrl: null,
      linkStatus: "UNLINKED",
      pendingInviteId: null,
      createdAt: now,
      updatedAt: now
    };

    const notifications = {
      emit: vi.fn(async () => null),
      emitMany: vi.fn(async () => 0),
      resolveByEntity: vi.fn(async () => 1),
      expireByEntity: vi.fn(async () => 1)
    };

    const repo = createMockRepo({
      findPlayerById: vi.fn(async () => existingPlayer),
      findAcceptedPlayerByUserId: vi.fn(async () => null),
      findPendingInviteIdsByPlayerId: vi.fn(async () => ["inv_prev"]),
      createPlayerInvite: vi.fn(async () => ({
        player: { ...existingPlayer, userId: "user_rafael", linkStatus: "PENDING" as const },
        invite: {
          id: "inv_new",
          leagueId: "league_1",
          leagueSlug: "liga-teste",
          leagueName: "Liga Teste",
          leagueLogoUrl: null,
          leaguePlayerId: "lp_1",
          playerDisplayName: "Rafael",
          playerClubName: "Pinheiros",
          invitedUserId: "user_rafael",
          invitedUsername: "rafael_tt",
          invitedByUserId: "owner_1",
          invitedByName: "Owner User",
          status: "PENDING" as const,
          respondedAt: null,
          createdAt: now,
          updatedAt: now
        }
      })),
      respondToInvite: vi.fn(async () => ({
        invite: {
          id: "inv_new",
          leagueId: "league_1",
          leagueSlug: "liga-teste",
          leagueName: "Liga Teste",
          leagueLogoUrl: null,
          leaguePlayerId: "lp_1",
          playerDisplayName: "Rafael",
          playerClubName: "Pinheiros",
          invitedUserId: "user_rafael",
          invitedUsername: "rafael_tt",
          invitedByUserId: "owner_1",
          invitedByName: "Owner User",
          status: "ACCEPTED" as const,
          respondedAt: now,
          createdAt: now,
          updatedAt: now
        },
        player: { ...existingPlayer, userId: "user_rafael", linkStatus: "ACCEPTED" as const }
      })),
      unlinkPlayer: vi.fn(async () => existingPlayer)
    });

    const service = new LeaguesService(
      repo,
      createMockWalletService(),
      profilesLookup,
      notifications
    );

    await service.invitePlayer(
      "league_1",
      "lp_1",
      { userId: "owner_1", role: "USER" },
      { username: "rafael_tt" }
    );

    expect(notifications.expireByEntity).toHaveBeenCalledWith(
      "LEAGUE_PLAYER_INVITE",
      "inv_prev"
    );
    expect(notifications.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_rafael",
        actorUserId: "owner_1",
        type: "LEAGUE_PLAYER_INVITE",
        actionStatus: "PENDING",
        entityType: "LEAGUE_PLAYER_INVITE",
        entityId: "inv_new"
      })
    );

    await service.respondToInvite(
      "inv_new",
      { userId: "user_rafael", role: "USER" },
      "ACCEPT"
    );
    expect(notifications.resolveByEntity).toHaveBeenCalledWith({
      entityType: "LEAGUE_PLAYER_INVITE",
      entityId: "inv_new",
      actionStatus: "ACCEPTED",
      userId: "user_rafael",
      markAsRead: true
    });

    await service.unlinkPlayer("league_1", "lp_1", {
      userId: "owner_1",
      role: "USER"
    });
    expect(notifications.expireByEntity).toHaveBeenCalledWith(
      "LEAGUE_PLAYER_INVITE",
      "inv_prev"
    );
  });
});
