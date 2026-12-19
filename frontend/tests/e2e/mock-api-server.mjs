import crypto from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.MOCK_API_PORT ?? 4344);
const nowIso = "2026-07-21T12:00:00.000Z";

const profiles = new Map([
  [
    "e2e_player",
    {
      userId: "user_e2e_1",
      username: "e2e_player",
      fullName: "E2E Player",
      avatarUrl: null,
      city: "Sao Paulo",
      state: "SP",
      country: "Brazil",
      instagramUrl: "https://www.instagram.com/e2e_player",
      description: "Active table tennis competitor.",
      preferredLocale: "en",
      status: "ACTIVE",
      visibility: "PUBLIC",
      gripStyle: "SHAKEHAND",
      dominantHand: "RIGHT",
      playStyle: "OFFENSIVE",
      category: "Absoluto",
      hasNoRating: false,
      autoImportTournamentResults: true,
      showClubsOnProfile: true,
      ratings: [{ system: "CBTM", customSystemName: null, points: 1450 }],
      bestResults: [],
      isPlayerCardComplete: true,
      followersCount: 0,
      followingCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ],
  [
    "hugo_calderano",
    {
      userId: "user_seed_1",
      username: "hugo_calderano",
      fullName: "Hugo Calderano",
      avatarUrl: null,
      city: "Rio de Janeiro",
      state: "RJ",
      country: "Brazil",
      instagramUrl: "https://www.instagram.com/hugocalderano",
      description: "[Hugo Calderano]\n🏆 Shakehand | Right-handed | Elite / Pro\nBrazilian table tennis player.",
      preferredLocale: "pt-BR",
      status: "ACTIVE",
      visibility: "PUBLIC",
      gripStyle: "SHAKEHAND",
      dominantHand: "RIGHT",
      playStyle: "OFFENSIVE",
      category: "Elite",
      hasNoRating: false,
      autoImportTournamentResults: true,
      showClubsOnProfile: true,
      ratings: [{ system: "ITTF", customSystemName: null, points: 2800 }],
      bestResults: [],
      isPlayerCardComplete: true,
      followersCount: 0,
      followingCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ],
  [
    "taken_player",
    {
      userId: "user_seed_2",
      username: "taken_player",
      fullName: "Taken Player",
      avatarUrl: null,
      city: "Sao Paulo",
      state: "SP",
      country: "Brazil",
      instagramUrl: null,
      description: "Existing club regular",
      preferredLocale: "en",
      status: "ACTIVE",
      visibility: "PUBLIC",
      gripStyle: null,
      dominantHand: null,
      playStyle: null,
      category: null,
      hasNoRating: true,
      autoImportTournamentResults: true,
      showClubsOnProfile: true,
      ratings: [],
      bestResults: [],
      isPlayerCardComplete: false,
      followersCount: 0,
      followingCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ],
  [
    "private_player",
    {
      userId: "user_seed_3",
      username: "private_player",
      fullName: "Private Player",
      avatarUrl: null,
      city: "Curitiba",
      state: "PR",
      country: "Brazil",
      instagramUrl: null,
      description: "Pending private profile",
      preferredLocale: "en",
      status: "PENDING",
      visibility: "CLUB_MATES",
      gripStyle: null,
      dominantHand: null,
      playStyle: null,
      category: null,
      hasNoRating: true,
      autoImportTournamentResults: true,
      showClubsOnProfile: true,
      ratings: [],
      bestResults: [],
      isPlayerCardComplete: false,
      followersCount: 0,
      followingCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ]
]);

const walletPackages = [
  {
    id: "starter_pack",
    priceId: "price_e2e_starter",
    coinsAmount: 100,
    kind: "ONE_TIME",
    displayPriceCents: 1500,
    currency: "BRL"
  },
  {
    id: "pro_pack",
    priceId: "price_e2e_pro",
    coinsAmount: 350,
    kind: "ONE_TIME",
    displayPriceCents: 4200,
    currency: "BRL"
  },
  {
    id: "organizer_pack",
    priceId: "price_e2e_organizer",
    coinsAmount: 800,
    kind: "ONE_TIME",
    displayPriceCents: 8000,
    currency: "BRL"
  },
  {
    id: "club_pass_monthly",
    priceId: "price_e2e_club_pass",
    coinsAmount: 500,
    kind: "SUBSCRIPTION",
    displayPriceCents: 4500,
    currency: "BRL"
  }
];

function createDefaultBillingStatus() {
  return {
    hasCustomer: false,
    hasActiveSubscription: false,
    subscriptionStatus: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    customerEmail: "e2e@rallies.test",
    customerName: "Micael E2E"
  };
}

let walletBalance = 0;
let walletLedgerEntries = [];
let walletLedgerSeq = 0;
let walletBillingStatus = createDefaultBillingStatus();
let walletPayments = [];
let walletPaymentSeq = 0;
let activeE2eUserId = "user_e2e_1";
let activeE2eRole = "USER";
let activeE2eSignedIn = true;
const checkoutSessions = new Map();
const syncedSessionIds = new Set();
const clubsList = [];
const eventsList = [];
const clubAnnouncementsList = [];
let clubAnnouncementSeq = 0;

const normalizeLeagueName = (value = "") =>
  String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const cloneScheme = (scheme) => JSON.parse(JSON.stringify(scheme));

const DEFAULT_LEAGUE_SCHEME = {
  placements: { "1": 150, "2": 105, "3": 50, "5": 30 },
  participation: 10
};

let leaguesState = null;

function createDefaultLeaguesState() {
  const iso = "2026-07-21T12:00:00.000Z";
  return {
    seq: 100,
    leagues: [
      {
        id: "league_nipo",
        slug: "liga-nipo-brasileira",
        name: "Liga Nipo-Brasileira de Tênis de Mesa",
        description: "Circuito oficial multi-etapas com categorias individuais, duplas mistas e iniciante.",
        logoUrl: null,
        ownerId: "user_e2e_1",
        visibility: "PUBLIC",
        monthlyCoinCost: 300,
        billingStatus: "ACTIVE",
        lastBilledAt: iso,
        billingExpiresAt: "2026-08-20T12:00:00.000Z",
        createdAt: iso,
        updatedAt: iso,
        seasons: [
          {
            id: "season_2026",
            leagueId: "league_nipo",
            name: "2026",
            isActive: true,
            categories: [
              {
                id: "cat_elite",
                seasonId: "season_2026",
                code: "ELITE_M",
                name: "Absoluto Masculino",
                description: null,
                displayOrder: 1,
                awardsYearEndPrizes: true,
                matchFormat: "SINGLES"
              },
              {
                id: "cat_duplas",
                seasonId: "season_2026",
                code: "DUPLAS_MISTA",
                name: "Duplas Mistas",
                description: null,
                displayOrder: 2,
                awardsYearEndPrizes: true,
                matchFormat: "DOUBLES"
              },
              {
                id: "cat_iniciante",
                seasonId: "season_2026",
                code: "INICIANTE",
                name: "Iniciante",
                description: null,
                displayOrder: 3,
                awardsYearEndPrizes: false,
                matchFormat: "SINGLES"
              }
            ]
          }
        ],
        pointSchemes: [
          {
            id: "ps_default",
            leagueId: "league_nipo",
            name: "Standard",
            isDefault: true,
            rules: cloneScheme(DEFAULT_LEAGUE_SCHEME)
          }
        ],
        players: [
          { id: "lp_kenji", leagueId: "league_nipo", displayName: "Kenji Takahashi", normalizedName: "kenji takahashi", clubName: "Centro Paulista TM", affiliation: "FPTM", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_rafael", leagueId: "league_nipo", displayName: "Rafael Mendes", normalizedName: "rafael mendes", clubName: "Centro Paulista TM", affiliation: "FPTM", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_lucas", leagueId: "league_nipo", displayName: "Lucas Sato", normalizedName: "lucas sato", clubName: "Nikkei Curitiba TM", affiliation: "FTMP", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_thiago", leagueId: "league_nipo", displayName: "Thiago Costa", normalizedName: "thiago costa", clubName: "Ilha da Magia TT", affiliation: "FCATEME", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_camila", leagueId: "league_nipo", displayName: "Camila Ferreira", normalizedName: "camila ferreira", clubName: "Arena Carioca", affiliation: "FTERJ", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_beatriz", leagueId: "league_nipo", displayName: "Beatriz Oliveira", normalizedName: "beatriz oliveira", clubName: "Minas Top Spin", affiliation: "FTMMG", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_marina", leagueId: "league_nipo", displayName: "Marina Becker", normalizedName: "marina becker", clubName: "Sogipa Gaúcho", affiliation: "FTMRGS", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_gabriel", leagueId: "league_nipo", displayName: "Gabriel Souza", normalizedName: "gabriel souza", clubName: "Recife Universitário", affiliation: "FPETM", countryCode: "BR", userId: null, linkStatus: "UNLINKED" },
          { id: "lp_kenji_dup", leagueId: "league_nipo", displayName: "Kenji  Takahashi (Dup)", normalizedName: "kenji takahashi (dup)", clubName: "Centro Paulista TM", affiliation: "FPTM", countryCode: "BR", userId: null, linkStatus: "UNLINKED" }
        ],
        stages: [
          {
            id: "stage_1",
            leagueId: "league_nipo",
            seasonId: "season_2026",
            eventId: null,
            createdById: "user_e2e_1",
            stageNumber: 1,
            name: "1ª Etapa — São Paulo",
            location: "São Paulo, SP",
            startsAt: "2026-05-01T09:00:00.000Z",
            status: "COMPLETED",
            mode: "MANUAL_RESULTS",
            entries: {
              cat_elite: {
                id: "entry_s1_elite",
                tournamentId: "stage_1",
                categoryId: "cat_elite",
                status: "ACTIVE",
                pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
                updatedAt: iso,
                results: [
                  { id: "r1", tournamentCategoryEntryId: "entry_s1_elite", leaguePlayerId: "lp_kenji", partnerPlayerId: null, placement: 1, pointsAwarded: 150, isWalkover: false },
                  { id: "r2", tournamentCategoryEntryId: "entry_s1_elite", leaguePlayerId: "lp_rafael", partnerPlayerId: null, placement: 2, pointsAwarded: 105, isWalkover: false },
                  { id: "r3", tournamentCategoryEntryId: "entry_s1_elite", leaguePlayerId: "lp_lucas", partnerPlayerId: null, placement: 3, pointsAwarded: 50, isWalkover: false },
                  { id: "r4", tournamentCategoryEntryId: "entry_s1_elite", leaguePlayerId: "lp_thiago", partnerPlayerId: null, placement: 3, pointsAwarded: 50, isWalkover: false },
                  { id: "r5", tournamentCategoryEntryId: "entry_s1_elite", leaguePlayerId: "lp_gabriel", partnerPlayerId: null, placement: 9, pointsAwarded: 0, isWalkover: true }
                ]
              },
              cat_duplas: {
                id: "entry_s1_duplas",
                tournamentId: "stage_1",
                categoryId: "cat_duplas",
                status: "ACTIVE",
                pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
                updatedAt: iso,
                results: [
                  { id: "r6", tournamentCategoryEntryId: "entry_s1_duplas", leaguePlayerId: "lp_rafael", partnerPlayerId: "lp_camila", placement: 1, pointsAwarded: 150, isWalkover: false },
                  { id: "r7", tournamentCategoryEntryId: "entry_s1_duplas", leaguePlayerId: "lp_lucas", partnerPlayerId: "lp_beatriz", placement: 2, pointsAwarded: 105, isWalkover: false }
                ]
              },
              cat_iniciante: {
                id: "entry_s1_inic",
                tournamentId: "stage_1",
                categoryId: "cat_iniciante",
                status: "ACTIVE",
                pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
                updatedAt: iso,
                results: [
                  { id: "r8", tournamentCategoryEntryId: "entry_s1_inic", leaguePlayerId: "lp_gabriel", partnerPlayerId: null, placement: 1, pointsAwarded: 150, isWalkover: false }
                ]
              }
            }
          },
          {
            id: "stage_2",
            leagueId: "league_nipo",
            seasonId: "season_2026",
            eventId: null,
            createdById: "user_e2e_1",
            stageNumber: 2,
            name: "2ª Etapa — Campinas",
            location: "Campinas, SP",
            startsAt: "2026-06-15T09:00:00.000Z",
            status: "COMPLETED",
            mode: "MANUAL_RESULTS",
            entries: {
              cat_elite: {
                id: "entry_s2_elite",
                tournamentId: "stage_2",
                categoryId: "cat_elite",
                status: "ACTIVE",
                pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
                updatedAt: iso,
                results: [
                  { id: "r9", tournamentCategoryEntryId: "entry_s2_elite", leaguePlayerId: "lp_rafael", partnerPlayerId: null, placement: 1, pointsAwarded: 150, isWalkover: false },
                  { id: "r10", tournamentCategoryEntryId: "entry_s2_elite", leaguePlayerId: "lp_kenji_dup", partnerPlayerId: null, placement: 2, pointsAwarded: 105, isWalkover: false },
                  { id: "r11", tournamentCategoryEntryId: "entry_s2_elite", leaguePlayerId: "lp_kenji", partnerPlayerId: null, placement: 3, pointsAwarded: 50, isWalkover: false }
                ]
              },
              cat_iniciante: {
                id: "entry_s2_inic",
                tournamentId: "stage_2",
                categoryId: "cat_iniciante",
                status: "CANCELLED_NO_QUORUM",
                pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
                updatedAt: iso,
                results: []
              }
            }
          }
        ]
      }
    ],
    invites: [],
    bracketsByEntryKey: {}
  };
}

function getLeaguesState() {
  if (!leaguesState) {
    leaguesState = createDefaultLeaguesState();
  }
  return leaguesState;
}

let standaloneTournamentsState = null;

function createDefaultStandaloneTournamentsState() {
  const iso = "2026-07-21T12:00:00.000Z";
  return {
    seq: 500,
    tournaments: [
      {
        id: "st_copa_sp",
        name: "Copa São Paulo Aberta 2026",
        description: "Open standalone table tennis tournament with groups and knockout stages.",
        location: "São Paulo, SP",
        startsAt: "2026-09-12T10:00:00.000Z",
        status: "DRAFT",
        mode: "MANAGED_BRACKET",
        visibility: "PUBLIC",
        createdById: "user_e2e_1",
        createdAt: iso,
        updatedAt: iso,
        categories: [
          {
            id: "st_cat_open",
            tournamentId: "st_copa_sp",
            code: "OPEN_A",
            name: "Absoluto A",
            matchFormat: "SINGLES",
            displayOrder: 1,
            format: "GROUPS_AND_KNOCKOUT",
            seedingMode: "SEEDED_SNAKE",
            hasThirdPlaceMatch: true,
            playersPerGroup: 3,
            advancingPerGroup: 2,
            stageSetRules: {
              defaultBestOf: 5,
              groupStage: 3,
              knockout: 5,
              semifinal: 5,
              final: 5,
              thirdPlace: 5
            },
            pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
            engineStatus: "SETUP",
            publishedAt: null,
            updatedAt: iso,
            participants: [],
            groups: [],
            matches: []
          },
          {
            id: "st_cat_doubles",
            tournamentId: "st_copa_sp",
            code: "DOUBLES_OPEN",
            name: "Duplas Mistas",
            matchFormat: "DOUBLES",
            displayOrder: 2,
            format: "SINGLE_ELIMINATION",
            seedingMode: "SEEDED_SNAKE",
            hasThirdPlaceMatch: false,
            playersPerGroup: null,
            advancingPerGroup: null,
            stageSetRules: {
              defaultBestOf: 5,
              groupStage: 3,
              knockout: 5,
              semifinal: 5,
              final: 5,
              thirdPlace: 5
            },
            pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
            engineStatus: "SETUP",
            publishedAt: null,
            updatedAt: iso,
            participants: [],
            groups: [],
            matches: []
          }
        ]
      }
    ]
  };
}

function getStandaloneTournamentsState() {
  if (!standaloneTournamentsState) {
    standaloneTournamentsState = createDefaultStandaloneTournamentsState();
  }
  return standaloneTournamentsState;
}

function toMockStandaloneSummary(t) {
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    location: t.location,
    startsAt: t.startsAt,
    endsAt: t.endsAt ?? null,
    imageUrl: t.imageUrl ?? null,
    status: t.status,
    mode: t.mode,
    visibility: t.visibility,
    createdById: t.createdById,
    categoriesCount: t.categories.length,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt
  };
}

function toMockStandaloneCategory(c) {
  return {
    id: c.id,
    tournamentId: c.tournamentId,
    code: c.code,
    name: c.name,
    matchFormat: c.matchFormat,
    displayOrder: c.displayOrder,
    format: c.format,
    engineStatus: c.engineStatus,
    participantsCount: c.participants.length,
    publishedAt: c.publishedAt,
    updatedAt: c.updatedAt
  };
}

function toMockStandaloneDetail(t) {
  return {
    ...toMockStandaloneSummary(t),
    canManage: activeE2eSignedIn && (t.createdById === activeE2eUserId || activeE2eRole === "PLATFORM_ADMIN"),
    categories: t.categories.slice().sort((a, b) => a.displayOrder - b.displayOrder).map(toMockStandaloneCategory)
  };
}

function createVirtualLeagueForStandalone(entry) {
  const players = [];
  for (const p of entry.participants) {
    players.push({
      id: p.leaguePlayerId,
      displayName: p.displayName,
      clubName: p.clubName ?? null,
      userId: p.userId ?? null,
      avatarUrl: p.avatarUrl ?? null,
      linkedUsername: p.linkedUsername ?? null,
      linkStatus: p.linkStatus ?? "UNLINKED"
    });
    if (p.partnerDisplayName && p.partnerPlayerId) {
      players.push({
        id: p.partnerPlayerId,
        displayName: p.partnerDisplayName,
        clubName: p.partnerClubName ?? null,
        userId: p.partnerUserId ?? null,
        avatarUrl: p.partnerAvatarUrl ?? null,
        linkedUsername: p.partnerLinkedUsername ?? null,
        linkStatus: p.partnerLinkStatus ?? "UNLINKED"
      });
    }
  }
  return { players };
}

function toMockLeagueSummary(l) {
  return {
    id: l.id,
    slug: l.slug,
    name: l.name,
    description: l.description,
    logoUrl: l.logoUrl,
    ownerId: l.ownerId,
    visibility: l.visibility,
    monthlyCoinCost: l.monthlyCoinCost,
    billingStatus: l.billingStatus,
    billingExpiresAt: l.billingExpiresAt,
    seasonsCount: l.seasons.length,
    stagesCount: l.stages.length,
    playersCount: l.players.length,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt
  };
}

function toMockLeagueDetail(l) {
  return {
    id: l.id,
    slug: l.slug,
    name: l.name,
    description: l.description,
    logoUrl: l.logoUrl,
    ownerId: l.ownerId,
    visibility: l.visibility,
    monthlyCoinCost: l.monthlyCoinCost,
    billingStatus: l.billingStatus,
    lastBilledAt: l.lastBilledAt,
    billingExpiresAt: l.billingExpiresAt,
    canManage: activeE2eSignedIn && (l.ownerId === activeE2eUserId || activeE2eRole === "PLATFORM_ADMIN"),
    seasons: l.seasons,
    pointSchemes: l.pointSchemes,
    stages: l.stages.map((st) => ({
      id: st.id,
      leagueId: st.leagueId,
      seasonId: st.seasonId,
      eventId: st.eventId,
      createdById: st.createdById,
      stageNumber: st.stageNumber,
      name: st.name,
      location: st.location,
      startsAt: st.startsAt,
      status: st.status,
      mode: st.mode,
      categoryEntries: Object.values(st.entries).map((e) => ({
        id: e.id,
        tournamentId: e.tournamentId,
        categoryId: e.categoryId,
        status: e.status,
        pointSchemeSnapshot: e.pointSchemeSnapshot,
        resultsCount: e.results.length,
        updatedAt: e.updatedAt
      }))
    })),
    playersCount: l.players.length,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt
  };
}

function hydrateMockResult(l, r) {
  const p1 = l.players.find((p) => p.id === r.leaguePlayerId);
  const p2 = r.partnerPlayerId ? l.players.find((p) => p.id === r.partnerPlayerId) : null;
  return {
    ...r,
    leaguePlayerName: p1?.displayName ?? "Unknown",
    leaguePlayerClubName: p1?.clubName ?? null,
    partnerPlayerName: p2?.displayName ?? null,
    partnerPlayerClubName: p2?.clubName ?? null
  };
}

function matchesMockSearch(query, fields) {
  const nq = normalizeLeagueName(query);
  if (!nq) return false;
  const hay = normalizeLeagueName(fields.filter(Boolean).join(" "));
  return nq.split(" ").filter(Boolean).every((t) => hay.includes(t));
}

function computeMockStandings(l, query) {
  const season =
    (query.seasonId ? l.seasons.find((s) => s.id === query.seasonId) : l.seasons.find((s) => s.isActive) ?? l.seasons[0]) ?? null;
  const category =
    season ? (query.categoryId ? season.categories.find((c) => c.id === query.categoryId) : season.categories[0]) ?? null : null;

  if (!season || !category) {
    return {
      leagueId: l.id,
      leagueSlug: l.slug,
      seasonId: season?.id ?? null,
      seasonName: season?.name ?? null,
      category,
      viewMode: query.tournamentId ? "STAGE" : "SEASON",
      tournamentId: query.tournamentId ?? null,
      entryStatus: null,
      stages: [],
      podium: [],
      rows: []
    };
  }

  const seasonStages = l.stages.filter((st) => st.seasonId === season.id && st.status !== "CANCELLED");
  const stageColumns = seasonStages.map((st) => ({
    tournamentId: st.id,
    stageNumber: st.stageNumber,
    name: st.name,
    startsAt: st.startsAt,
    status: st.status,
    entryStatus: st.entries[category.id]?.status ?? null
  }));
  const isDoubles = category.matchFormat === "DOUBLES";
  const searchStr = query.search ?? "";

  if (query.tournamentId) {
    const st = seasonStages.find((s) => s.id === query.tournamentId);
    const entry = st?.entries[category.id];
    if (!entry || entry.status === "CANCELLED_NO_QUORUM") {
      return {
        leagueId: l.id,
        leagueSlug: l.slug,
        seasonId: season.id,
        seasonName: season.name,
        category,
        viewMode: "STAGE",
        tournamentId: query.tournamentId,
        entryStatus: entry?.status ?? null,
        stages: stageColumns,
        podium: [],
        rows: []
      };
    }

    const valid = entry.results
      .filter((r) => !r.isWalkover)
      .map((r) => hydrateMockResult(l, r))
      .sort((a, b) => a.placement - b.placement || b.pointsAwarded - a.pointsAwarded);

    const rows = valid.map((r) => ({
      rank: r.placement,
      isTied: valid.filter((x) => x.placement === r.placement).length > 1,
      playerId: r.leaguePlayerId,
      displayName: isDoubles && r.partnerPlayerName ? `${r.leaguePlayerName} / ${r.partnerPlayerName}` : r.leaguePlayerName,
      clubName: r.leaguePlayerClubName,
      partnerPlayerId: isDoubles ? r.partnerPlayerId : null,
      partnerDisplayName: isDoubles ? r.partnerPlayerName : null,
      partnerClubName: isDoubles ? r.partnerPlayerClubName : null,
      partnerNames: isDoubles && r.partnerPlayerName ? [r.partnerPlayerName] : [],
      totalPoints: r.pointsAwarded,
      highestStagePoints: r.pointsAwarded,
      firstPlaceCount: r.placement === 1 ? 1 : 0,
      stagesAttended: 1,
      matchesSearch: matchesMockSearch(searchStr, [r.leaguePlayerName, r.leaguePlayerClubName, r.partnerPlayerName, r.partnerPlayerClubName]),
      stageBreakdown: [{
        tournamentId: st.id,
        stageNumber: st.stageNumber,
        stageName: st.name,
        placement: r.placement,
        pointsAwarded: r.pointsAwarded,
        partnerPlayerId: isDoubles ? r.partnerPlayerId : null,
        partnerDisplayName: isDoubles ? r.partnerPlayerName : null
      }]
    }));

    const podium = [1, 2, 3]
      .map((rank) => ({
        rank,
        entries: valid
          .filter((r) => r.placement === rank)
          .map((r) => ({
            playerId: r.leaguePlayerId,
            displayName: r.leaguePlayerName,
            clubName: r.leaguePlayerClubName,
            partnerPlayerId: isDoubles ? r.partnerPlayerId : null,
            partnerDisplayName: isDoubles ? r.partnerPlayerName : null,
            partnerClubName: isDoubles ? r.partnerPlayerClubName : null,
            partnerNames: isDoubles && r.partnerPlayerName ? [r.partnerPlayerName] : [],
            placement: r.placement,
            points: r.pointsAwarded
          }))
      }))
      .filter((g) => g.entries.length > 0);

    return {
      leagueId: l.id,
      leagueSlug: l.slug,
      seasonId: season.id,
      seasonName: season.name,
      category,
      viewMode: "STAGE",
      tournamentId: st.id,
      entryStatus: entry.status,
      stages: stageColumns,
      podium,
      rows
    };
  }

  // Overall season standings
  const accMap = new Map();
  const credit = (pid, pname, pclub, partnerId, partnerName, st, placement, pts) => {
    let acc = accMap.get(pid);
    if (!acc) {
      acc = {
        playerId: pid,
        displayName: pname,
        clubName: pclub,
        totalPoints: 0,
        highestStagePoints: 0,
        firstPlaceCount: 0,
        stages: new Set(),
        partners: new Set(),
        stageBreakdown: []
      };
      accMap.set(pid, acc);
    }
    acc.totalPoints += pts;
    if (pts > acc.highestStagePoints) acc.highestStagePoints = pts;
    if (placement === 1) acc.firstPlaceCount += 1;
    acc.stages.add(st.id);
    if (partnerName) acc.partners.add(partnerName);
    acc.stageBreakdown.push({
      tournamentId: st.id,
      stageNumber: st.stageNumber,
      stageName: st.name,
      placement,
      pointsAwarded: pts,
      partnerPlayerId: partnerId,
      partnerDisplayName: partnerName
    });
  };

  for (const st of seasonStages) {
    if (st.status !== "COMPLETED") continue;
    const entry = st.entries[category.id];
    if (!entry || entry.status !== "ACTIVE") continue;
    for (const rawRow of entry.results) {
      if (rawRow.isWalkover) continue;
      const r = hydrateMockResult(l, rawRow);
      credit(r.leaguePlayerId, r.leaguePlayerName, r.leaguePlayerClubName, isDoubles ? r.partnerPlayerId : null, isDoubles ? r.partnerPlayerName : null, st, r.placement, r.pointsAwarded);
      if (isDoubles && r.partnerPlayerId && r.partnerPlayerName) {
        credit(r.partnerPlayerId, r.partnerPlayerName, r.partnerPlayerClubName, r.leaguePlayerId, r.leaguePlayerName, st, r.placement, r.pointsAwarded);
      }
    }
  }

  const sorted = Array.from(accMap.values()).sort((a, b) =>
    b.totalPoints - a.totalPoints ||
    b.highestStagePoints - a.highestStagePoints ||
    b.firstPlaceCount - a.firstPlaceCount ||
    b.stages.size - a.stages.size ||
    normalizeLeagueName(a.displayName).localeCompare(normalizeLeagueName(b.displayName))
  );

  const rows = sorted.map((item, idx) => {
    const partnerNames = Array.from(item.partners);
    return {
      rank: idx + 1,
      isTied: false,
      playerId: item.playerId,
      displayName: item.displayName,
      clubName: item.clubName,
      partnerPlayerId: null,
      partnerDisplayName: null,
      partnerClubName: null,
      partnerNames,
      totalPoints: item.totalPoints,
      highestStagePoints: item.highestStagePoints,
      firstPlaceCount: item.firstPlaceCount,
      stagesAttended: item.stages.size,
      matchesSearch: matchesMockSearch(searchStr, [item.displayName, item.clubName, ...partnerNames]),
      stageBreakdown: item.stageBreakdown
    };
  });

  const podium = [1, 2, 3]
    .map((rank) => ({
      rank,
      entries: rows
        .filter((r) => r.rank === rank)
        .map((r) => ({
          playerId: r.playerId,
          displayName: r.displayName,
          clubName: r.clubName,
          partnerPlayerId: null,
          partnerDisplayName: null,
          partnerClubName: null,
          partnerNames: r.partnerNames,
          placement: r.rank,
          points: r.totalPoints
        }))
    }))
    .filter((g) => g.entries.length > 0);

  return {
    leagueId: l.id,
    leagueSlug: l.slug,
    seasonId: season.id,
    seasonName: season.name,
    category,
    viewMode: "SEASON",
    tournamentId: null,
    entryStatus: null,
    stages: stageColumns,
    podium,
    rows
  };
}

function findMockProfileByUserId(userId) {
  if (!userId) return null;
  for (const profile of profiles.values()) {
    if (profile.userId === userId) return profile;
  }
  return null;
}

function enrichMockPlayer(state, p) {
  const prof = p.userId ? findMockProfileByUserId(p.userId) : null;
  const pendingInv = state.invites.find(
    (inv) => inv.leaguePlayerId === p.id && inv.status === "PENDING"
  );
  return {
    ...p,
    linkedUsername: prof?.username ?? null,
    linkedFullName: prof?.fullName ?? prof?.username ?? null,
    linkedAvatarUrl: prof?.avatarUrl ?? null,
    pendingInviteId: pendingInv?.id ?? null
  };
}

function hydrateMockInvite(state, inv) {
  const league = state.leagues.find((l) => l.id === inv.leagueId);
  const player = league?.players.find((p) => p.id === inv.leaguePlayerId);
  const invitedProf = findMockProfileByUserId(inv.invitedUserId);
  const invitedByProf = findMockProfileByUserId(inv.invitedByUserId);
  return {
    ...inv,
    leagueSlug: league?.slug ?? "",
    leagueName: league?.name ?? "",
    leagueLogoUrl: league?.logoUrl ?? null,
    playerDisplayName: player?.displayName ?? "",
    playerClubName: player?.clubName ?? null,
    invitedUsername: invitedProf?.username ?? null,
    invitedByName: invitedByProf?.fullName ?? invitedByProf?.username ?? null
  };
}

function computeMockProfileRankings(state, targetProfile) {
  const isOwner = activeE2eSignedIn && activeE2eUserId === targetProfile.userId;
  const items = [];
  for (const league of state.leagues) {
    const canViewPrivate =
      league.visibility === "PUBLIC" ||
      activeE2eRole === "PLATFORM_ADMIN" ||
      (activeE2eSignedIn &&
        (activeE2eUserId === targetProfile.userId ||
          activeE2eUserId === league.ownerId));
    if (!canViewPrivate) continue;

    const acceptedPlayer = league.players.find(
      (p) =>
        p.userId === targetProfile.userId && p.linkStatus === "ACCEPTED"
    );
    if (!acceptedPlayer) continue;

    const playerShowOnProfile = acceptedPlayer.showOnProfile !== false;
    if (!playerShowOnProfile && !isOwner) continue;

    const season =
      league.seasons.find((s) => s.isActive) ?? league.seasons[0] ?? null;
    if (!season) continue;

    for (const category of season.categories) {
      const standings = computeMockStandings(league, {
        seasonId: season.id,
        categoryId: category.id
      });
      const row = standings.rows.find((r) => r.playerId === acceptedPlayer.id);
      if (!row || row.stagesAttended === 0) continue;

      const recentPodiums = [];
      for (const st of league.stages) {
        if (st.seasonId !== season.id || st.status !== "COMPLETED") continue;
        const entry = st.entries[category.id];
        if (!entry || entry.status !== "ACTIVE") continue;
        for (const r of entry.results) {
          if (r.isWalkover || r.placement > 3) continue;
          const isPrimary = r.leaguePlayerId === acceptedPlayer.id;
          const isPartner = r.partnerPlayerId === acceptedPlayer.id;
          if (!isPrimary && !isPartner) continue;
          const hydrated = hydrateMockResult(league, r);
          recentPodiums.push({
            tournamentId: st.id,
            stageNumber: st.stageNumber,
            stageName: st.name,
            startsAt: st.startsAt,
            categoryId: category.id,
            categoryCode: category.code,
            categoryName: category.name,
            matchFormat: category.matchFormat,
            placement: r.placement,
            pointsAwarded: r.pointsAwarded,
            partnerDisplayName: isPrimary
              ? hydrated.partnerPlayerName
              : hydrated.leaguePlayerName
          });
        }
      }
      recentPodiums.sort(
        (a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()
      );

      items.push({
        leagueId: league.id,
        leagueSlug: league.slug,
        leagueName: league.name,
        leagueLogoUrl: league.logoUrl,
        seasonId: season.id,
        seasonName: season.name,
        leaguePlayerId: acceptedPlayer.id,
        playerDisplayName: acceptedPlayer.displayName,
        categoryId: category.id,
        categoryCode: category.code,
        categoryName: category.name,
        matchFormat: category.matchFormat,
        awardsYearEndPrizes: category.awardsYearEndPrizes,
        rank: row.rank,
        isTied: row.isTied,
        totalPoints: row.totalPoints,
        stagesAttended: row.stagesAttended,
        partnerNames: row.partnerNames,
        recentPodiums: recentPodiums.slice(0, 5),
        showOnProfile: acceptedPlayer.showOnProfile !== false
      });
    }
  }
  return {
    username: targetProfile.username,
    canManageVisibility: isOwner,
    items
  };
}
const eventTagsList = [
  { id: "tag_free", slug: "FREE", labelEn: "Free Entry", labelPtBr: "Entrada Gratuita", sortOrder: 1 },
  { id: "tag_paid", slug: "PAID_REGISTRATION", labelEn: "Paid Registration", labelPtBr: "Inscrição Paga", sortOrder: 2 },
  { id: "tag_official", slug: "OFFICIAL_TOURNAMENT", labelEn: "Official Tournament", labelPtBr: "Torneio Oficial", sortOrder: 3 },
  { id: "tag_community", slug: "COMMUNITY_OPEN", labelEn: "Community Open", labelPtBr: "Aberto à Comunidade", sortOrder: 4 },
  { id: "tag_prizes", slug: "PRIZES_INCLUDED", labelEn: "Prizes Included", labelPtBr: "Com Premiação", sortOrder: 5 },
  { id: "tag_watch", slug: "COME_TO_WATCH", labelEn: "Come to Watch", labelPtBr: "Venha Assistir", sortOrder: 6 },
  { id: "tag_singles", slug: "SINGLES", labelEn: "Singles", labelPtBr: "Individual", sortOrder: 7 },
  { id: "tag_doubles", slug: "DOUBLES", labelEn: "Doubles", labelPtBr: "Duplas", sortOrder: 8 },
  { id: "tag_beginner", slug: "BEGINNER_FRIENDLY", labelEn: "Beginner Friendly", labelPtBr: "Iniciantes Bem-vindos", sortOrder: 9 }
];

const resolveMockEventTags = (tagSlugs = []) =>
  tagSlugs
    .map((slug) => eventTagsList.find((tag) => tag.slug === slug))
    .filter(Boolean);

const createDefaultMockEvents = () => {
  const now = Date.now();
  const iso = (offsetMs) => new Date(now + offsetMs).toISOString();
  return [
    {
      id: "mock_event_promoted_1",
      clubId: null,
      title: "Rio Table Tennis Open",
      description: "Official coastal tournament with pro and amateur brackets.",
      imageUrl: "https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?auto=format&fit=crop&w=1200&q=80",
      city: "Rio de Janeiro",
      state: "RJ",
      country: "Brazil",
      address: "Rua Conde de Bonfim, 480",
      mapsUrl: "https://maps.google.com/?q=Rio+de+Janeiro",
      externalUrl: "https://rallies.example.com/rio-open",
      contactName: "Camila Ribeiro",
      contactPhone: "+55 21 99123-4567",
      contactEmail: "rio@example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage: "Hi! Interested in Rio Open.",
      startAt: iso(5 * 86400_000),
      endAt: iso(6 * 86400_000),
      registrationUrl: null,
      tags: resolveMockEventTags(["PAID_REGISTRATION", "OFFICIAL_TOURNAMENT", "PRIZES_INCLUDED"]),
      createdById: "user_e2e_2",
      status: "PUBLISHED",
      isBoosted: true,
      boostedUntil: iso(10 * 86400_000),
      createdAt: iso(-2 * 86400_000),
      updatedAt: iso(-2 * 86400_000)
    },
    {
      id: "mock_event_ongoing_1",
      clubId: null,
      title: "Porto Alegre Live Showdown",
      description: "Live community league round happening right now.",
      imageUrl: "https://images.unsplash.com/photo-1558365849-6ebd8b0454b2?auto=format&fit=crop&w=1200&q=80",
      city: "Porto Alegre",
      state: "RS",
      country: "Brazil",
      address: "Rua Jose de Alencar, 910",
      mapsUrl: null,
      externalUrl: null,
      contactName: "Fernanda Costa",
      contactPhone: "+55 51 98444-3322",
      contactEmail: null,
      whatsappEnabled: true,
      whatsappDefaultMessage: null,
      startAt: iso(-2 * 3600_000),
      endAt: iso(4 * 3600_000),
      registrationUrl: null,
      tags: resolveMockEventTags(["FREE", "COMMUNITY_OPEN", "COME_TO_WATCH"]),
      createdById: "user_e2e_2",
      status: "PUBLISHED",
      isBoosted: false,
      boostedUntil: null,
      createdAt: iso(-3 * 86400_000),
      updatedAt: iso(-3 * 86400_000)
    },
    {
      id: "mock_event_finished_1",
      clubId: null,
      title: "Recife Classic Results",
      description: "Recently concluded regional open championship.",
      imageUrl: "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80",
      city: "Recife",
      state: "PE",
      country: "Brazil",
      address: "Av. Boa Viagem, 1500",
      mapsUrl: null,
      externalUrl: "https://rallies.example.com/recife-results",
      contactName: null,
      contactPhone: null,
      contactEmail: null,
      whatsappEnabled: false,
      whatsappDefaultMessage: null,
      startAt: iso(-6 * 86400_000),
      endAt: iso(-5 * 86400_000),
      registrationUrl: null,
      tags: resolveMockEventTags(["FREE", "SINGLES"]),
      createdById: "user_e2e_2",
      status: "PUBLISHED",
      isBoosted: false,
      boostedUntil: null,
      createdAt: iso(-10 * 86400_000),
      updatedAt: iso(-5 * 86400_000)
    }
  ];
};
eventsList.push(...createDefaultMockEvents());
const supportTickets = [];
const adminAuditLogs = [];
const notificationsList = [];
let notificationSeq = 0;

const buildMockNotificationActor = (actorUserId) => {
  if (!actorUserId) return null;
  for (const profile of profiles.values()) {
    if (profile.userId === actorUserId) {
      return {
        id: actorUserId,
        fullName: profile.fullName ?? null,
        username: profile.username ?? null,
        avatarUrl: profile.avatarUrl ?? null
      };
    }
  }
  return {
    id: actorUserId,
    fullName: "Club Player",
    username: null,
    avatarUrl: null
  };
};

const emitMockNotification = (input) => {
  if (
    !input.userId ||
    (!input.allowSelf && input.actorUserId && input.actorUserId === input.userId)
  ) {
    return null;
  }
  const now = new Date().toISOString();
  if (input.dedupeKey) {
    const existing = notificationsList.find(
      (n) => n.userId === input.userId && n.dedupeKey === input.dedupeKey
    );
    if (existing) {
      existing.actorUserId = input.actorUserId ?? null;
      existing.actor = buildMockNotificationActor(input.actorUserId ?? null);
      existing.type = input.type;
      existing.actionStatus = input.actionStatus ?? "NONE";
      existing.entityType = input.entityType ?? null;
      existing.entityId = input.entityId ?? null;
      existing.payload = input.payload ?? {};
      existing.readAt = null;
      existing.actedAt = null;
      existing.updatedAt = now;
      return existing;
    }
  }
  notificationSeq += 1;
  const created = {
    id: `notif_e2e_${notificationSeq}`,
    userId: input.userId,
    actorUserId: input.actorUserId ?? null,
    actor: buildMockNotificationActor(input.actorUserId ?? null),
    type: input.type,
    actionStatus: input.actionStatus ?? "NONE",
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    dedupeKey: input.dedupeKey ?? null,
    payload: input.payload ?? {},
    readAt: null,
    actedAt: null,
    createdAt: now,
    updatedAt: now
  };
  notificationsList.unshift(created);
  return created;
};

const resolveMockNotificationsByEntity = (entityType, entityId, actionStatus, userId = null) => {
  const now = new Date().toISOString();
  for (const n of notificationsList) {
    if (
      n.entityType === entityType &&
      n.entityId === entityId &&
      n.actionStatus === "PENDING" &&
      (!userId || n.userId === userId)
    ) {
      n.actionStatus = actionStatus;
      n.actedAt = now;
      n.readAt = n.readAt ?? now;
      n.updatedAt = now;
    }
  }
};
const scoreboardRooms = new Map();
const scoreboardHistory = [];
const scoreboardFinishedBySession = new Map();
const scoreboardClients = new Map();

const computeMockServingSide = (pointsA, pointsB, initialServerSide) => {
  const otherServer = initialServerSide === "A" ? "B" : "A";
  const totalPoints = pointsA + pointsB;
  if (pointsA >= 10 && pointsB >= 10) {
    return (totalPoints - 20) % 2 === 0 ? initialServerSide : otherServer;
  }
  return Math.floor(totalPoints / 2) % 2 === 0 ? initialServerSide : otherServer;
};

const computeMockPointIndicators = (pointsA, pointsB, setsWonA, setsWonB, bestOf) => {
  const isDeuce = pointsA >= 10 && pointsB >= 10 && pointsA === pointsB;
  const setsToWin = Math.floor(bestOf / 2) + 1;
  let gamePointSide = null;
  if (pointsA >= 10 && pointsA - pointsB >= 1) gamePointSide = "A";
  else if (pointsB >= 10 && pointsB - pointsA >= 1) gamePointSide = "B";

  let matchPointSide = null;
  if (gamePointSide === "A" && setsWonA + 1 >= setsToWin) matchPointSide = "A";
  else if (gamePointSide === "B" && setsWonB + 1 >= setsToWin) matchPointSide = "B";

  return { isDeuce, gamePointSide, matchPointSide };
};

const encodeWsTextFrame = (text) => {
  const payload = Buffer.from(text, "utf8");
  if (payload.length < 126) {
    return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  }
  if (payload.length < 65536) {
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
    return Buffer.concat([header, payload]);
  }
  return payload;
};

const broadcastScoreboard = (sessionId, payload) => {
  const clients = scoreboardClients.get(sessionId);
  if (!clients) {
    return;
  }
  const frame = encodeWsTextFrame(JSON.stringify(payload));
  for (const socket of clients) {
    if (!socket.destroyed && socket.writable) {
      socket.write(frame);
    }
  }
};

const applyMockPoint = (room, scoringSide, pointsDelta) => {
  if (room.status === "FINISHED" || room.matchWinnerSide !== null) {
    return { setFinished: false, completedSet: null };
  }

  room.pointsA = scoringSide === "A" ? Math.max(0, room.pointsA + pointsDelta) : room.pointsA;
  room.pointsB = scoringSide === "B" ? Math.max(0, room.pointsB + pointsDelta) : room.pointsB;

  let setWinner = null;
  if (pointsDelta > 0) {
    if (room.pointsA >= 11 && room.pointsA - room.pointsB >= 2) setWinner = "A";
    else if (room.pointsB >= 11 && room.pointsB - room.pointsA >= 2) setWinner = "B";
  }

  if (setWinner) {
    const completedSet = {
      gameNumber: room.currentGameNumber,
      team1Points: room.pointsA,
      team2Points: room.pointsB
    };
    room.completedGames.push(completedSet);
    if (setWinner === "A") room.setsWonA += 1;
    else room.setsWonB += 1;

    const setsToWin = Math.floor(room.bestOf / 2) + 1;
    const matchWinnerSide =
      room.setsWonA >= setsToWin ? "A" : room.setsWonB >= setsToWin ? "B" : null;

    const nextInitial = room.initialServerSide === "A" ? "B" : "A";
    room.currentGameNumber = matchWinnerSide ? room.currentGameNumber : room.currentGameNumber + 1;
    if (!matchWinnerSide) {
      room.pointsA = 0;
      room.pointsB = 0;
      room.initialServerSide = nextInitial;
      room.currentServerSide = nextInitial;
      room.sidesSwapped = !room.sidesSwapped;
    }
    room.isDeuce = false;
    room.gamePointSide = null;
    room.matchPointSide = null;
    room.matchWinnerSide = matchWinnerSide;
    room.updatedAt = new Date().toISOString();
    broadcastScoreboard(room.sessionId, { type: "point_scored", room });
    broadcastScoreboard(room.sessionId, { type: "set_finished", set: completedSet, room });
    return { setFinished: true, completedSet };
  }

  const indicators = computeMockPointIndicators(
    room.pointsA,
    room.pointsB,
    room.setsWonA,
    room.setsWonB,
    room.bestOf
  );
  room.currentServerSide = computeMockServingSide(room.pointsA, room.pointsB, room.initialServerSide);
  room.isDeuce = indicators.isDeuce;
  room.gamePointSide = indicators.gamePointSide;
  room.matchPointSide = indicators.matchPointSide;
  room.updatedAt = new Date().toISOString();
  broadcastScoreboard(room.sessionId, { type: "point_scored", room });
  return { setFinished: false, completedSet: null };
};

const setCorsHeaders = (res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-user-id, x-locale"
  );
};

const sendJson = (res, statusCode, payload) => {
  setCorsHeaders(res);
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
};

const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
};

const toPublicProfile = (profile) => ({
  username: profile.username,
  fullName: profile.fullName ?? null,
  avatarUrl: profile.avatarUrl ?? null,
  city: profile.city ?? null,
  state: profile.state ?? null,
  country: profile.country ?? "Brazil",
  instagramUrl: profile.instagramUrl ?? null,
  description: profile.description ?? null,
  visibility: profile.visibility ?? "PUBLIC",
  gripStyle: profile.gripStyle ?? null,
  dominantHand: profile.dominantHand ?? null,
  playStyle: profile.playStyle ?? null,
  category: profile.category ?? null,
  hasNoRating: Boolean(profile.hasNoRating ?? false),
  ratings: profile.ratings ?? [],
  bestResults: profile.bestResults ?? [],
  followersCount: profile.followersCount ?? 0,
  followingCount: profile.followingCount ?? 0,
  isFollowing: false,
  createdAt: profile.createdAt,
  updatedAt: profile.updatedAt
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);

  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { status: "ok" });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/wallet/reset") {
    walletBalance = 0;
    walletLedgerEntries = [];
    walletLedgerSeq = 0;
    walletBillingStatus = createDefaultBillingStatus();
    walletPayments = [];
    walletPaymentSeq = 0;
    activeE2eUserId = "user_e2e_1";
    checkoutSessions.clear();
    syncedSessionIds.clear();
    sendJson(res, 200, { balance: walletBalance });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/community/reset") {
    walletBalance = 500;
    activeE2eUserId = "user_e2e_1";
    activeE2eRole = "USER";
    activeE2eSignedIn = true;
    clubsList.length = 0;
    clubAnnouncementsList.length = 0;
    clubAnnouncementSeq = 0;
    notificationsList.length = 0;
    notificationSeq = 0;
    eventsList.length = 0;
    eventsList.push(...createDefaultMockEvents());
    sendJson(res, 200, { balance: walletBalance, userId: activeE2eUserId });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/uploads/images") {
    const purpose = url.searchParams.get("purpose") ?? "event_banner";
    sendJson(res, 201, {
      url: `https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80&mock=${encodeURIComponent(purpose)}`,
      key: `mock_${purpose}_${Date.now()}.webp`,
      contentType: "image/webp",
      sizeBytes: 42000,
      width: 1200,
      height: 675
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/auth/switch-user") {
    const body = await readBody(req);
    activeE2eUserId = typeof body.userId === "string" ? body.userId : "user_e2e_1";
    sendJson(res, 200, { userId: activeE2eUserId });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/wallet/balance") {
    sendJson(res, 200, {
      userId: activeE2eUserId,
      balance: walletBalance,
      currency: "COINS",
      updatedAt: new Date().toISOString()
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/wallet/history") {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, {
        error: {
          code: "AUTHENTICATION_REQUIRED",
          messageKey: "errors.auth.authentication_required"
        }
      });
      return;
    }

    const limitParam = Number(url.searchParams.get("limit") ?? 20);
    const limit = Number.isInteger(limitParam)
      ? Math.max(1, Math.min(100, limitParam))
      : 20;
    const cursor = url.searchParams.get("cursor");

    const userEntries = walletLedgerEntries.filter(
      (entry) => entry.userId === activeE2eUserId
    );
    const ordered = [...userEntries].reverse();
    let startIndex = 0;
    if (cursor) {
      const idx = ordered.findIndex((entry) => entry.id === cursor);
      startIndex = idx >= 0 ? idx + 1 : ordered.length;
    }
    const slice = ordered.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < ordered.length;
    const nextCursor = hasMore ? slice[slice.length - 1]?.id ?? null : null;

    const toPublicEntry = (entry) => ({
      id: entry.id,
      walletId: entry.walletId,
      type: entry.type,
      amount: entry.amount,
      referenceType: entry.referenceType,
      referenceId: entry.referenceId,
      description: entry.description,
      createdAt: entry.createdAt
    });

    sendJson(res, 200, {
      items: slice.map(toPublicEntry),
      nextCursor
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/wallet/transfer") {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, {
        error: {
          code: "AUTHENTICATION_REQUIRED",
          messageKey: "errors.auth.authentication_required"
        }
      });
      return;
    }

    const body = await readBody(req);
    const rawUsername = String(body.recipientUsername ?? "")
      .trim()
      .replace(/^@+/, "");
    const amount = Number(body.amount);
    const idempotencyKey = String(body.idempotencyKey ?? "").trim();

    if (!rawUsername || !Number.isInteger(amount) || amount <= 0 || !idempotencyKey) {
      sendJson(res, 400, {
        error: {
          code: "VALIDATION_ERROR",
          messageKey: "errors.validation.invalid_request"
        }
      });
      return;
    }

    const recipientProfile =
      profiles.get(rawUsername) ?? profiles.get(rawUsername.toLowerCase());
    if (!recipientProfile) {
      sendJson(res, 404, {
        error: {
          code: "TRANSFER_RECIPIENT_NOT_FOUND",
          messageKey: "errors.wallet.recipient_not_found"
        }
      });
      return;
    }

    if (recipientProfile.userId === activeE2eUserId) {
      sendJson(res, 400, {
        error: {
          code: "SELF_TRANSFER_NOT_ALLOWED",
          messageKey: "errors.wallet.self_transfer_not_allowed"
        }
      });
      return;
    }

    const existingDebit = walletLedgerEntries.find(
      (entry) =>
        entry.userId === activeE2eUserId &&
        entry.type === "DEBIT" &&
        entry.referenceType === "TRANSFER_OUT" &&
        entry.referenceId === idempotencyKey
    );

    if (existingDebit) {
      if (existingDebit.amount !== amount) {
        sendJson(res, 409, {
          error: {
            code: "IDEMPOTENCY_COLLISION",
            messageKey: "errors.wallet.idempotency_collision"
          }
        });
        return;
      }

      sendJson(res, 200, {
        wallet: {
          userId: activeE2eUserId,
          balance: walletBalance,
          currency: "COINS",
          updatedAt: new Date().toISOString()
        },
        entry: {
          id: existingDebit.id,
          walletId: existingDebit.walletId,
          type: existingDebit.type,
          amount: existingDebit.amount,
          referenceType: existingDebit.referenceType,
          referenceId: existingDebit.referenceId,
          description: existingDebit.description,
          createdAt: existingDebit.createdAt
        },
        recipient: {
          username: recipientProfile.username,
          fullName: recipientProfile.fullName ?? null
        },
        alreadyProcessed: true
      });
      return;
    }

    if (walletBalance < amount) {
      sendJson(res, 409, {
        error: {
          code: "INSUFFICIENT_BALANCE",
          messageKey: "errors.wallet.insufficient_balance",
          details: { balance: walletBalance, required: amount }
        }
      });
      return;
    }

    let senderProfile = null;
    for (const p of profiles.values()) {
      if (p.userId === activeE2eUserId) {
        senderProfile = p;
        break;
      }
    }

    walletBalance -= amount;
    const timestamp = new Date().toISOString();
    walletLedgerSeq += 1;
    const debitEntry = {
      id: `ledger_e2e_${walletLedgerSeq}`,
      userId: activeE2eUserId,
      walletId: `wallet_${activeE2eUserId}`,
      type: "DEBIT",
      amount,
      referenceType: "TRANSFER_OUT",
      referenceId: idempotencyKey,
      description: `@${recipientProfile.username}`,
      createdAt: timestamp
    };
    walletLedgerEntries.push(debitEntry);

    walletLedgerSeq += 1;
    walletLedgerEntries.push({
      id: `ledger_e2e_${walletLedgerSeq}`,
      userId: recipientProfile.userId,
      walletId: `wallet_${recipientProfile.userId}`,
      type: "CREDIT",
      amount,
      referenceType: "TRANSFER_IN",
      referenceId: idempotencyKey,
      description: senderProfile ? `@${senderProfile.username}` : null,
      createdAt: timestamp
    });

    sendJson(res, 200, {
      wallet: {
        userId: activeE2eUserId,
        balance: walletBalance,
        currency: "COINS",
        updatedAt: timestamp
      },
      entry: {
        id: debitEntry.id,
        walletId: debitEntry.walletId,
        type: debitEntry.type,
        amount: debitEntry.amount,
        referenceType: debitEntry.referenceType,
        referenceId: debitEntry.referenceId,
        description: debitEntry.description,
        createdAt: debitEntry.createdAt
      },
      recipient: {
        username: recipientProfile.username,
        fullName: recipientProfile.fullName ?? null
      },
      alreadyProcessed: false
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/clubs") {
    const nameFilter = url.searchParams.get("name")?.toLowerCase() ?? "";
    const locFilter = url.searchParams.get("location")?.toLowerCase() ?? "";
    const filtered = clubsList.filter((club) => {
      if (club.status && club.status !== "ACTIVE") return false;
      if (nameFilter && !club.name.toLowerCase().includes(nameFilter)) return false;
      if (
        locFilter &&
        ![club.city, club.state, club.country].some((v) =>
          v?.toLowerCase().includes(locFilter)
        )
      ) {
        return false;
      }
      return true;
    });
    sendJson(res, 200, {
      items: filtered.map((club) => ({
        ...club,
        memberCount: (club.members ?? []).filter((m) => m.status === "ACTIVE").length
      })),
      page: 1,
      limit: 20,
      total: filtered.length
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/clubs") {
    const body = await readBody(req);
    if (walletBalance < 50) {
      sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
      return;
    }
    walletBalance -= 50;
    const now = new Date().toISOString();
    const clubId = `club_e2e_${clubsList.length + 1}`;
    const club = {
      id: clubId,
      name: body.name,
      slug: body.slug ?? `${clubId}-slug`,
      description: body.description,
      email: body.email,
      phone: null,
      instagramUrl: null,
      country: body.country,
      state: body.state ?? null,
      city: body.city ?? null,
      address: body.address,
      mapsUrl: null,
      maxMembers: null,
      ownerId: activeE2eUserId,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
      members: [
        {
          id: `member_${Date.now()}`,
          clubId,
          userId: activeE2eUserId,
          role: "OWNER",
          status: "ACTIVE",
          showOnProfile: true,
          joinedAt: now,
          createdAt: now,
          updatedAt: now
        }
      ]
    };
    clubsList.push(club);
    sendJson(res, 201, { ...club, memberCount: 1 });
    return;
  }

  const clubsProfileMatch = url.pathname.match(/^\/api\/v1\/clubs\/profiles\/([^/]+)$/);
  if (req.method === "GET" && clubsProfileMatch) {
    const targetUsername = decodeURIComponent(clubsProfileMatch[1]).replace(/^@+/, "");
    const targetProfile = profiles.get(targetUsername);
    if (
      !targetProfile ||
      (targetProfile.status !== "ACTIVE" &&
        (!activeE2eSignedIn || targetProfile.userId !== activeE2eUserId))
    ) {
      sendJson(res, 404, { error: { code: "PROFILE_NOT_FOUND" } });
      return;
    }
    const isOwner = activeE2eSignedIn && activeE2eUserId === targetProfile.userId;
    const showClubsOnProfile = targetProfile.showClubsOnProfile !== false;
    const items = [];
    if (showClubsOnProfile || isOwner) {
      for (const club of clubsList) {
        if (club.status !== "ACTIVE") continue;
        const member = club.members.find(
          (m) => m.userId === targetProfile.userId && m.status === "ACTIVE"
        );
        if (!member) continue;
        const visible = member.showOnProfile !== false;
        if (!visible && !isOwner) continue;
        items.push({
          clubId: club.id,
          clubSlug: club.slug,
          clubName: club.name,
          clubLogoUrl: club.logoUrl ?? null,
          city: club.city ?? null,
          state: club.state ?? null,
          country: club.country,
          role: member.role,
          joinedAt: member.joinedAt ?? null,
          showOnProfile: visible
        });
      }
    }
    sendJson(res, 200, {
      username: targetProfile.username,
      showClubsOnProfile,
      canManageVisibility: isOwner,
      items
    });
    return;
  }

  const clubMembershipVisibilityMatch = url.pathname.match(
    /^\/api\/v1\/clubs\/profiles\/me\/memberships\/([^/]+)$/
  );
  if (req.method === "PATCH" && clubMembershipVisibilityMatch) {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
      return;
    }
    const clubId = decodeURIComponent(clubMembershipVisibilityMatch[1]);
    const club = clubsList.find((c) => c.id === clubId);
    const member = club?.members.find(
      (m) => m.userId === activeE2eUserId && m.status === "ACTIVE"
    );
    if (!club || !member) {
      sendJson(res, 404, { error: { code: "CLUB_MEMBER_NOT_FOUND" } });
      return;
    }
    const body = await readBody(req);
    member.showOnProfile = Boolean(body.showOnProfile);
    member.updatedAt = new Date().toISOString();
    sendJson(res, 200, {
      clubId: club.id,
      showOnProfile: member.showOnProfile
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/clubs/memberships/me") {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
      return;
    }
    const roleOrder = { OWNER: 0, ADMIN: 1, MEMBER: 2 };
    const items = [];
    for (const club of clubsList) {
      if (club.status !== "ACTIVE") continue;
      const member = club.members.find(
        (m) => m.userId === activeE2eUserId && m.status === "ACTIVE"
      );
      const isOwner = club.ownerId === activeE2eUserId;
      if (!isOwner && !member) continue;
      items.push({
        id: club.id,
        name: club.name,
        slug: club.slug,
        description: club.description,
        logoUrl: club.logoUrl ?? null,
        backgroundImageUrl: club.backgroundImageUrl ?? null,
        backgroundColorHex: club.backgroundColorHex ?? null,
        country: club.country,
        state: club.state ?? null,
        city: club.city ?? null,
        address: club.address,
        tier: club.tier ?? "FREE",
        pendingTier: club.pendingTier ?? null,
        maxMembers: club.maxMembers ?? 5,
        monthlyCoinCost: club.monthlyCoinCost ?? 0,
        ownerId: club.ownerId,
        status: club.status,
        memberCount: club.members.filter((m) => m.status === "ACTIVE").length,
        createdAt: club.createdAt,
        updatedAt: club.updatedAt,
        myRole: isOwner ? "OWNER" : member.role,
        joinedAt: member?.joinedAt ?? club.createdAt
      });
    }
    items.sort((a, b) => (roleOrder[a.myRole] ?? 9) - (roleOrder[b.myRole] ?? 9));
    sendJson(res, 200, { items });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/clubs/announcements/feed") {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
      return;
    }
    const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
    const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") ?? 5) || 5));
    const myClubIds = new Set(
      clubsList
        .filter(
          (c) =>
            c.status === "ACTIVE" &&
            (c.ownerId === activeE2eUserId ||
              c.members.some((m) => m.userId === activeE2eUserId && m.status === "ACTIVE"))
        )
        .map((c) => c.id)
    );
    const filtered = clubAnnouncementsList
      .filter((a) => a.status === "PUBLISHED" && myClubIds.has(a.clubId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((a) => {
        const club = clubsList.find((c) => c.id === a.clubId);
        return {
          ...a,
          clubSlug: club?.slug ?? "",
          clubName: club?.name ?? "",
          clubLogoUrl: club?.logoUrl ?? null
        };
      });
    const start = (page - 1) * limit;
    sendJson(res, 200, {
      items: filtered.slice(start, start + limit),
      page,
      limit,
      total: filtered.length
    });
    return;
  }

  const clubAnnouncementsMatch = url.pathname.match(
    /^\/api\/v1\/clubs\/([^/]+)\/announcements$/
  );
  if (clubAnnouncementsMatch) {
    const clubIdOrSlug = decodeURIComponent(clubAnnouncementsMatch[1]);
    const club = clubsList.find((c) => c.id === clubIdOrSlug || c.slug === clubIdOrSlug);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    const member = activeE2eSignedIn
      ? club.members.find((m) => m.userId === activeE2eUserId && m.status === "ACTIVE")
      : null;
    const isManager =
      activeE2eSignedIn &&
      (activeE2eRole === "PLATFORM_ADMIN" ||
        club.ownerId === activeE2eUserId ||
        member?.role === "OWNER" ||
        member?.role === "ADMIN");
    const isActiveMember = Boolean(isManager || member);

    if (req.method === "GET") {
      if (club.status !== "ACTIVE" && !isManager) {
        sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
        return;
      }
      const statusParam = url.searchParams.get("status") ?? "PUBLISHED";
      if (!isManager && statusParam !== "PUBLISHED") {
        sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
        return;
      }
      const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? 20) || 20));
      const allowedStatuses =
        statusParam === "ALL" ? ["PUBLISHED", "ARCHIVED"] : [statusParam];
      const allowedVisibilities = isActiveMember
        ? ["MEMBERS_ONLY", "PUBLIC"]
        : ["PUBLIC"];
      const filtered = clubAnnouncementsList
        .filter(
          (a) =>
            a.clubId === club.id &&
            allowedStatuses.includes(a.status) &&
            allowedVisibilities.includes(a.visibility)
        )
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
      const start = (page - 1) * limit;
      sendJson(res, 200, {
        items: filtered.slice(start, start + limit),
        page,
        limit,
        total: filtered.length,
        canManage: isManager,
        isActiveMember
      });
      return;
    }

    if (req.method === "POST") {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      if (!isManager || club.status !== "ACTIVE") {
        sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
        return;
      }
      const sinceMs = Date.now() - 24 * 60 * 60 * 1000;
      const recentCount = clubAnnouncementsList.filter(
        (a) => a.clubId === club.id && new Date(a.createdAt).getTime() >= sinceMs
      ).length;
      if (recentCount >= 10) {
        sendJson(res, 429, {
          error: { code: "CLUB_ANNOUNCEMENT_RATE_LIMIT_EXCEEDED" }
        });
        return;
      }
      const body = await readBody(req);
      const isPinned = Boolean(body.isPinned);
      if (isPinned) {
        const pinnedCount = clubAnnouncementsList.filter(
          (a) => a.clubId === club.id && a.status === "PUBLISHED" && a.isPinned
        ).length;
        if (pinnedCount >= 3) {
          sendJson(res, 409, {
            error: { code: "CLUB_ANNOUNCEMENT_PIN_LIMIT_REACHED" }
          });
          return;
        }
      }
      clubAnnouncementSeq += 1;
      const now = new Date().toISOString();
      const authorProf = findMockProfileByUserId(activeE2eUserId);
      const created = {
        id: `cann_${clubAnnouncementSeq}`,
        clubId: club.id,
        createdById: activeE2eUserId,
        title: String(body.title ?? "").trim(),
        content: String(body.content ?? "").trim(),
        imageUrl: body.imageUrl ?? null,
        visibility: body.visibility === "PUBLIC" ? "PUBLIC" : "MEMBERS_ONLY",
        isPinned,
        status: "PUBLISHED",
        createdAt: now,
        updatedAt: now,
        author: {
          id: activeE2eUserId,
          fullName: authorProf?.fullName ?? authorProf?.username ?? "Manager",
          username: authorProf?.username ?? null,
          avatarUrl: authorProf?.avatarUrl ?? null
        }
      };
      clubAnnouncementsList.push(created);

      if (body.notifyMembers !== false) {
        const recipients = club.members
          .filter((m) => m.status === "ACTIVE" && m.userId !== activeE2eUserId)
          .map((m) => m.userId);
        for (const recipientId of recipients) {
          emitMockNotification({
            userId: recipientId,
            actorUserId: activeE2eUserId,
            type: "CLUB_ANNOUNCEMENT",
            actionStatus: "NONE",
            entityType: "CLUB_ANNOUNCEMENT",
            entityId: created.id,
            dedupeKey: `club_announcement:${created.id}:${recipientId}`,
            payload: {
              clubId: club.id,
              clubSlug: club.slug,
              clubName: club.name,
              announcementId: created.id,
              announcementTitle: created.title
            }
          });
        }
      }
      sendJson(res, 201, created);
      return;
    }
  }

  const clubAnnouncementItemMatch = url.pathname.match(
    /^\/api\/v1\/clubs\/([^/]+)\/announcements\/([^/]+)$/
  );
  if (clubAnnouncementItemMatch) {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
      return;
    }
    const clubIdOrSlug = decodeURIComponent(clubAnnouncementItemMatch[1]);
    const announcementId = decodeURIComponent(clubAnnouncementItemMatch[2]);
    const club = clubsList.find((c) => c.id === clubIdOrSlug || c.slug === clubIdOrSlug);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    const member = club.members.find(
      (m) => m.userId === activeE2eUserId && m.status === "ACTIVE"
    );
    const isManager =
      activeE2eRole === "PLATFORM_ADMIN" ||
      club.ownerId === activeE2eUserId ||
      member?.role === "OWNER" ||
      member?.role === "ADMIN";
    if (!isManager) {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
      return;
    }
    const idx = clubAnnouncementsList.findIndex(
      (a) => a.id === announcementId && a.clubId === club.id
    );
    if (idx < 0) {
      sendJson(res, 404, { error: { code: "CLUB_ANNOUNCEMENT_NOT_FOUND" } });
      return;
    }
    const existing = clubAnnouncementsList[idx];
    if (req.method === "PATCH") {
      const body = await readBody(req);
      const nextStatus = body.status ?? existing.status;
      const nextIsPinned =
        nextStatus === "ARCHIVED"
          ? false
          : body.isPinned !== undefined
            ? Boolean(body.isPinned)
            : existing.isPinned;
      const becomesNewlyPinned =
        nextStatus === "PUBLISHED" &&
        nextIsPinned &&
        !(existing.status === "PUBLISHED" && existing.isPinned);
      if (becomesNewlyPinned) {
        const pinnedCount = clubAnnouncementsList.filter(
          (a) =>
            a.clubId === club.id &&
            a.status === "PUBLISHED" &&
            a.isPinned &&
            a.id !== existing.id
        ).length;
        if (pinnedCount >= 3) {
          sendJson(res, 409, {
            error: { code: "CLUB_ANNOUNCEMENT_PIN_LIMIT_REACHED" }
          });
          return;
        }
      }
      const updated = {
        ...existing,
        ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
        ...(body.content !== undefined ? { content: String(body.content).trim() } : {}),
        ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
        ...(body.visibility !== undefined ? { visibility: body.visibility } : {}),
        isPinned: nextIsPinned,
        status: nextStatus,
        updatedAt: new Date().toISOString()
      };
      clubAnnouncementsList[idx] = updated;
      sendJson(res, 200, updated);
      return;
    }
    if (req.method === "DELETE") {
      clubAnnouncementsList.splice(idx, 1);
      sendJson(res, 200, { deleted: true, announcementId: existing.id });
      return;
    }
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    url.pathname.endsWith("/plan")
  ) {
    const clubId = decodeURIComponent(
      url.pathname.replace("/api/v1/clubs/", "").replace(/\/plan$/, "")
    );
    const club = clubsList.find((c) => c.id === clubId || c.slug === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    if (club.ownerId !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
      return;
    }
    const body = await readBody(req);
    const targetTier = body.targetTier;
    const tierMeta = {
      FREE: { rank: 0, maxMembers: 5, cost: 0 },
      STANDARD: { rank: 1, maxMembers: 35, cost: 250 },
      SUPER: { rank: 2, maxMembers: 150, cost: 600 }
    };
    const currentTier = club.tier ?? "FREE";
    if (!tierMeta[targetTier]) {
      sendJson(res, 400, { error: { code: "VALIDATION_ERROR" } });
      return;
    }
    if (targetTier === currentTier) {
      club.pendingTier = null;
    } else if (tierMeta[targetTier].rank < tierMeta[currentTier].rank) {
      club.pendingTier = targetTier;
    } else {
      const charge =
        currentTier === "FREE"
          ? tierMeta[targetTier].cost
          : Math.max(0, tierMeta[targetTier].cost - tierMeta[currentTier].cost);
      if (walletBalance < charge) {
        sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
        return;
      }
      walletBalance -= charge;
      const now = new Date();
      club.tier = targetTier;
      club.pendingTier = null;
      club.maxMembers = tierMeta[targetTier].maxMembers;
      club.monthlyCoinCost = tierMeta[targetTier].cost;
      club.lastBilledAt = now.toISOString();
      club.nextBillingAt = new Date(now.getTime() + 30 * 86400_000).toISOString();
    }
    club.updatedAt = new Date().toISOString();
    sendJson(res, 200, {
      ...club,
      pendingTier: club.pendingTier ?? null,
      memberCount: club.members.filter((m) => m.status === "ACTIVE").length
    });
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    url.pathname.endsWith("/deactivate")
  ) {
    const clubId = decodeURIComponent(
      url.pathname.replace("/api/v1/clubs/", "").replace(/\/deactivate$/, "")
    );
    const club = clubsList.find((c) => c.id === clubId || c.slug === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    if (club.ownerId !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
      return;
    }
    club.status = "INACTIVE";
    club.pendingTier = null;
    club.nextBillingAt = null;
    club.members = club.members.filter((m) => m.role === "OWNER");
    club.updatedAt = new Date().toISOString();
    sendJson(res, 200, {
      ...club,
      pendingTier: null,
      memberCount: club.members.filter((m) => m.status === "ACTIVE").length
    });
    return;
  }

  if (
    req.method === "GET" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    !url.pathname.includes("/join") &&
    !url.pathname.includes("/members/")
  ) {
    const clubId = decodeURIComponent(url.pathname.replace("/api/v1/clubs/", ""));
    const club = clubsList.find((c) => c.id === clubId || c.slug === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    sendJson(res, 200, {
      ...club,
      memberCount: club.members.filter((m) => m.status === "ACTIVE").length
    });
    return;
  }

  if (
    req.method === "PATCH" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    !url.pathname.includes("/members/")
  ) {
    const clubId = decodeURIComponent(url.pathname.replace("/api/v1/clubs/", ""));
    const club = clubsList.find((c) => c.id === clubId || c.slug === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    if (club.ownerId !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
      return;
    }
    const body = await readBody(req);
    Object.assign(club, body, { updatedAt: new Date().toISOString() });
    sendJson(res, 200, {
      ...club,
      memberCount: club.members.filter((m) => m.status === "ACTIVE").length
    });
    return;
  }

  if (
    req.method === "DELETE" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    !url.pathname.includes("/members/")
  ) {
    const clubId = decodeURIComponent(url.pathname.replace("/api/v1/clubs/", ""));
    const club = clubsList.find((c) => c.id === clubId || c.slug === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    if (club.ownerId !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_CLUB_ACTION" } });
      return;
    }
    club.status = "ARCHIVED";
    club.updatedAt = new Date().toISOString();
    sendJson(res, 200, {
      ...club,
      memberCount: club.members.filter((m) => m.status === "ACTIVE").length
    });
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    url.pathname.endsWith("/join")
  ) {
    const clubId = decodeURIComponent(
      url.pathname.replace("/api/v1/clubs/", "").replace(/\/join$/, "")
    );
    const club = clubsList.find((c) => c.id === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    const existing = club.members.find((m) => m.userId === activeE2eUserId);
    const now = new Date().toISOString();
    let requestedMember;
    if (existing) {
      existing.status = "REQUESTED";
      existing.updatedAt = now;
      requestedMember = existing;
    } else {
      requestedMember = {
        id: `member_${club.members.length + 1}`,
        clubId,
        userId: activeE2eUserId,
        role: "MEMBER",
        status: "REQUESTED",
        joinedAt: null,
        createdAt: now,
        updatedAt: now
      };
      club.members.push(requestedMember);
    }

    const reqProfile = Array.from(profiles.values()).find(
      (p) => p.userId === activeE2eUserId
    );
    const managerIds = Array.from(
      new Set([
        club.ownerId,
        ...club.members
          .filter((m) => m.status === "ACTIVE" && (m.role === "OWNER" || m.role === "ADMIN"))
          .map((m) => m.userId)
      ])
    ).filter((id) => id !== activeE2eUserId);

    for (const managerId of managerIds) {
      emitMockNotification({
        userId: managerId,
        actorUserId: activeE2eUserId,
        type: "CLUB_JOIN_REQUEST",
        actionStatus: "PENDING",
        entityType: "CLUB_MEMBER",
        entityId: `${club.id}:${activeE2eUserId}`,
        dedupeKey: `club_join_req:${club.id}:${activeE2eUserId}`,
        payload: {
          clubId: club.id,
          clubSlug: club.slug,
          clubName: club.name,
          requesterUserId: activeE2eUserId,
          requesterName: reqProfile?.fullName ?? reqProfile?.username ?? activeE2eUserId,
          requesterUsername: reqProfile?.username ?? null
        }
      });
    }

    sendJson(res, 200, requestedMember);
    return;
  }

  if (
    req.method === "PUT" &&
    url.pathname.startsWith("/api/v1/clubs/") &&
    url.pathname.includes("/members/")
  ) {
    const parts = url.pathname.replace("/api/v1/clubs/", "").split("/members/");
    const clubId = decodeURIComponent(parts[0] ?? "");
    const targetUserId = decodeURIComponent(parts[1] ?? "");
    const club = clubsList.find((c) => c.id === clubId);
    if (!club) {
      sendJson(res, 404, { error: { code: "CLUB_NOT_FOUND" } });
      return;
    }
    const member = club.members.find((m) => m.userId === targetUserId);
    if (!member) {
      sendJson(res, 404, { error: { code: "CLUB_MEMBER_NOT_FOUND" } });
      return;
    }
    const wasRequested = member.status === "REQUESTED";
    const body = await readBody(req);
    const now = new Date().toISOString();
    if (body.action === "ACCEPT") {
      member.status = "ACTIVE";
      member.joinedAt = now;
    } else if (body.action === "REJECT") {
      member.status = "REMOVED";
    }
    if (body.role) member.role = body.role;
    if (body.status) member.status = body.status;
    member.updatedAt = now;

    if (wasRequested && (member.status === "ACTIVE" || member.status === "REMOVED")) {
      resolveMockNotificationsByEntity(
        "CLUB_MEMBER",
        `${club.id}:${targetUserId}`,
        member.status === "ACTIVE" ? "ACCEPTED" : "DECLINED"
      );
      emitMockNotification({
        userId: targetUserId,
        actorUserId: activeE2eUserId,
        type: member.status === "ACTIVE" ? "CLUB_JOIN_APPROVED" : "CLUB_JOIN_REJECTED",
        actionStatus: "NONE",
        entityType: "CLUB",
        entityId: club.id,
        payload: {
          clubId: club.id,
          clubSlug: club.slug,
          clubName: club.name
        }
      });
    }

    sendJson(res, 200, member);
    return;
  }

  const filterMockEvents = (searchParams) => {
    const nameFilter = searchParams.get("name")?.trim().toLowerCase() ?? "";
    const locFilter = searchParams.get("location")?.trim().toLowerCase() ?? "";
    const rawTags = searchParams.get("tags") ?? "";
    const requiredTags = rawTags
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    return eventsList.filter((e) => {
      if (e.status !== "PUBLISHED") return false;
      if (nameFilter && !e.title.toLowerCase().includes(nameFilter)) return false;
      if (
        locFilter &&
        ![e.city, e.state, e.country, e.address].some((v) =>
          v?.toLowerCase().includes(locFilter)
        )
      ) {
        return false;
      }
      if (requiredTags.length > 0) {
        const eventTagSlugs = new Set((e.tags ?? []).map((tag) => tag.slug));
        if (!requiredTags.every((slug) => eventTagSlugs.has(slug))) {
          return false;
        }
      }
      return true;
    });
  };

  if (req.method === "GET" && url.pathname === "/api/v1/events/tags") {
    sendJson(res, 200, { items: eventTagsList });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/events/marketplace") {
    const nowMs = Date.now();
    const filtered = filterMockEvents(url.searchParams);
    const promoted = filtered
      .filter(
        (e) =>
          e.isBoosted &&
          (!e.boostedUntil || Date.parse(e.boostedUntil) > nowMs)
      )
      .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
    const upcoming = filtered
      .filter((e) => Date.parse(e.startAt) > nowMs)
      .sort(
        (a, b) =>
          Number(b.isBoosted) - Number(a.isBoosted) ||
          Date.parse(a.startAt) - Date.parse(b.startAt)
      );
    const ongoing = filtered
      .filter(
        (e) => Date.parse(e.startAt) <= nowMs && Date.parse(e.endAt) >= nowMs
      )
      .sort(
        (a, b) =>
          Number(b.isBoosted) - Number(a.isBoosted) ||
          Date.parse(a.endAt) - Date.parse(b.endAt)
      );
    const finished = filtered
      .filter((e) => Date.parse(e.endAt) < nowMs)
      .sort((a, b) => Date.parse(b.endAt) - Date.parse(a.endAt));

    sendJson(res, 200, { promoted, upcoming, ongoing, finished });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/events/mine") {
    sendJson(res, 200, {
      items: eventsList.filter((e) => e.createdById === activeE2eUserId)
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/events") {
    const filtered = filterMockEvents(url.searchParams).sort(
      (a, b) => Number(b.isBoosted) - Number(a.isBoosted)
    );
    sendJson(res, 200, {
      items: filtered,
      page: 1,
      limit: 20,
      total: filtered.length
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/events") {
    const body = await readBody(req);
    const now = new Date().toISOString();
    const created = {
      id: `event_e2e_${eventsList.length + 1}`,
      clubId: body.clubId ?? null,
      title: body.title,
      description: body.description,
      imageUrl: body.imageUrl ?? null,
      city: body.city ?? null,
      state: body.state ?? null,
      country: body.country ?? null,
      address: body.address,
      mapsUrl: body.mapsUrl ?? null,
      externalUrl: body.externalUrl ?? null,
      contactName: body.contactName ?? null,
      contactPhone: body.contactPhone ?? null,
      contactEmail: body.contactEmail ?? null,
      whatsappEnabled: Boolean(body.whatsappEnabled),
      whatsappDefaultMessage: body.whatsappDefaultMessage ?? null,
      startAt: body.startDate,
      endAt: body.endDate,
      registrationUrl: body.registrationUrl ?? null,
      tags: resolveMockEventTags(body.tagSlugs ?? []),
      createdById: activeE2eUserId,
      status: "DRAFT",
      isBoosted: false,
      boostedUntil: null,
      createdAt: now,
      updatedAt: now
    };
    eventsList.push(created);
    sendJson(res, 201, created);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/events/") &&
    url.pathname.endsWith("/publish")
  ) {
    const eventId = decodeURIComponent(
      url.pathname.replace("/api/v1/events/", "").replace(/\/publish$/, "")
    );
    const event = eventsList.find((e) => e.id === eventId);
    if (!event) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    if (walletBalance < 80) {
      sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
      return;
    }
    walletBalance -= 80;
    event.status = "PUBLISHED";
    event.isBoosted = false;
    event.boostedUntil = null;
    event.publishedAt = new Date().toISOString();
    event.publishedStartAt = event.startAt;
    event.publishedEndAt = event.endAt;
    event.updatedAt = new Date().toISOString();
    sendJson(res, 200, event);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/events/") &&
    url.pathname.endsWith("/archive")
  ) {
    const eventId = decodeURIComponent(
      url.pathname.replace("/api/v1/events/", "").replace(/\/archive$/, "")
    );
    const event = eventsList.find((e) => e.id === eventId);
    if (!event) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    if (event.createdById !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_EVENT_ACTION" } });
      return;
    }
    if (event.status === "DRAFT") {
      sendJson(res, 409, { error: { code: "INVALID_EVENT_STATE" } });
      return;
    }
    event.status = "ARCHIVED";
    event.isBoosted = false;
    event.boostedUntil = null;
    event.updatedAt = new Date().toISOString();
    sendJson(res, 200, event);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/events/") &&
    url.pathname.endsWith("/boost")
  ) {
    const eventId = decodeURIComponent(
      url.pathname.replace("/api/v1/events/", "").replace(/\/boost$/, "")
    );
    const event = eventsList.find((e) => e.id === eventId);
    if (!event) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    if (event.isBoosted && (!event.boostedUntil || new Date(event.boostedUntil).getTime() > Date.now())) {
      sendJson(res, 409, { error: { code: "EVENT_ALREADY_BOOSTED" } });
      return;
    }
    if (walletBalance < 150) {
      sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
      return;
    }
    walletBalance -= 150;
    event.isBoosted = true;
    event.boostedUntil = new Date(Date.now() + 7 * 86400_000).toISOString();
    event.updatedAt = new Date().toISOString();
    sendJson(res, 200, event);
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/v1/events/")) {
    const eventId = decodeURIComponent(url.pathname.replace("/api/v1/events/", ""));
    const event = eventsList.find((e) => e.id === eventId);
    if (
      !event ||
      (event.status !== "PUBLISHED" &&
        event.createdById !== activeE2eUserId &&
        activeE2eRole !== "PLATFORM_ADMIN")
    ) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    const isManager =
      event.createdById === activeE2eUserId || activeE2eRole === "PLATFORM_ADMIN";
    sendJson(res, 200, isManager ? event : { ...event, boostedUntil: null });
    return;
  }

  if (req.method === "PATCH" && url.pathname.startsWith("/api/v1/events/")) {
    const eventId = decodeURIComponent(url.pathname.replace("/api/v1/events/", ""));
    const event = eventsList.find((e) => e.id === eventId);
    if (!event) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    if (event.createdById !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_EVENT_ACTION" } });
      return;
    }
    const body = await readBody(req);
    const { startDate, endDate, tagSlugs, ...rest } = body;
    Object.assign(event, rest, {
      ...(startDate ? { startAt: startDate } : {}),
      ...(endDate ? { endAt: endDate } : {}),
      ...(tagSlugs !== undefined ? { tags: resolveMockEventTags(tagSlugs) } : {}),
      updatedAt: new Date().toISOString()
    });
    sendJson(res, 200, event);
    return;
  }

  if (req.method === "DELETE" && url.pathname.startsWith("/api/v1/events/")) {
    const eventId = decodeURIComponent(url.pathname.replace("/api/v1/events/", ""));
    const idx = eventsList.findIndex((e) => e.id === eventId);
    if (idx === -1) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    const event = eventsList[idx];
    if (event.createdById !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_EVENT_ACTION" } });
      return;
    }
    if (event.status !== "DRAFT") {
      sendJson(res, 409, { error: { code: "INVALID_EVENT_STATE" } });
      return;
    }
    eventsList.splice(idx, 1);
    sendJson(res, 200, { id: eventId, deleted: true });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/billing/packages") {
    sendJson(res, 200, { packages: walletPackages });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/billing/status") {
    sendJson(res, 200, walletBillingStatus);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/billing/payments") {
    sendJson(res, 200, { items: walletPayments });
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/billing/payments/") &&
    url.pathname.endsWith("/refund-request")
  ) {
    const paymentId = decodeURIComponent(
      url.pathname
        .replace("/api/v1/billing/payments/", "")
        .replace(/\/refund-request$/, "")
    );
    const body = await readBody(req);
    const payment = walletPayments.find((item) => item.id === paymentId);
    if (!payment) {
      sendJson(res, 404, { error: { code: "BILLING_PAYMENT_NOT_FOUND" } });
      return;
    }
    if (payment.kind !== "ONE_TIME" || payment.status !== "PAID") {
      sendJson(res, 409, { error: { code: "REFUND_ALREADY_REQUESTED" } });
      return;
    }
    payment.status = "REFUND_REQUESTED";
    payment.refundRequestedAt = new Date().toISOString();
    payment.refundReason =
      typeof body?.reason === "string" && body.reason.trim().length > 0
        ? body.reason.trim()
        : null;
    payment.canRequestRefund = false;
    sendJson(res, 200, { payment });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/billing/checkout-sessions") {
    const body = await readBody(req);
    const pkg = walletPackages.find((entry) => entry.priceId === body.priceId);
    if (!pkg) {
      sendJson(res, 400, {
        error: { code: "INVALID_BILLING_PRICE", messageKey: "errors.billing.invalid_price" }
      });
      return;
    }
    if (pkg.kind === "SUBSCRIPTION" && walletBillingStatus.hasActiveSubscription) {
      sendJson(res, 409, {
        error: {
          code: "SUBSCRIPTION_ALREADY_ACTIVE",
          messageKey: "errors.billing.subscription_already_active"
        }
      });
      return;
    }
    const sessionId = `cs_e2e_${checkoutSessions.size + 1}_${Date.now()}`;
    checkoutSessions.set(sessionId, pkg);
    sendJson(res, 201, {
      sessionId,
      client_secret: `${sessionId}_secret_e2e`
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/billing/portal-session") {
    const body = await readBody(req);
    if (!walletBillingStatus.hasCustomer) {
      sendJson(res, 404, {
        error: {
          code: "BILLING_CUSTOMER_NOT_FOUND",
          messageKey: "errors.billing.customer_not_found"
        }
      });
      return;
    }
    const locale = typeof body?.locale === "string" ? body.locale : "auto";
    sendJson(res, 201, {
      url: `http://127.0.0.1:4344/e2e/stripe-portal?locale=${encodeURIComponent(locale)}`
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/e2e/stripe-portal") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<html><body><main data-testid="mock-stripe-portal">Stripe Portal (${url.searchParams.get("locale") ?? "auto"})</main></body></html>`);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/billing/checkout-sessions/") &&
    url.pathname.endsWith("/sync")
  ) {
    const sessionId = decodeURIComponent(
      url.pathname
        .replace("/api/v1/billing/checkout-sessions/", "")
        .replace(/\/sync$/, "")
    );
    const pkg = checkoutSessions.get(sessionId);
    if (!pkg) {
      sendJson(res, 404, {
        error: {
          code: "CHECKOUT_SESSION_NOT_FOUND",
          messageKey: "errors.billing.checkout_session_not_found"
        }
      });
      return;
    }

    if (syncedSessionIds.has(sessionId)) {
      sendJson(res, 200, { status: "already_processed", balance: walletBalance });
      return;
    }

    syncedSessionIds.add(sessionId);
    walletBalance += pkg.coinsAmount;
    walletBillingStatus.hasCustomer = true;
    if (pkg.kind === "SUBSCRIPTION") {
      walletBillingStatus.hasActiveSubscription = true;
      walletBillingStatus.subscriptionStatus = "active";
      walletBillingStatus.currentPeriodEnd = "2027-01-17T12:00:00.000Z";
      walletBillingStatus.cancelAtPeriodEnd = false;
    }
    walletPaymentSeq += 1;
    walletPayments.unshift({
      id: `pay_e2e_${walletPaymentSeq}`,
      kind: pkg.kind,
      status: "PAID",
      packageId: pkg.id,
      coinsAmount: pkg.coinsAmount,
      amountCents: pkg.displayPriceCents,
      currency: pkg.currency,
      receiptUrl: `https://pay.stripe.com/receipts/e2e_${walletPaymentSeq}`,
      refundRequestedAt: null,
      refundReason: null,
      refundedAt: null,
      canRequestRefund: pkg.kind === "ONE_TIME",
      createdAt: new Date().toISOString()
    });
    walletLedgerSeq += 1;
    walletLedgerEntries.push({
      id: `ledger_e2e_${walletLedgerSeq}`,
      userId: activeE2eUserId,
      walletId: `wallet_${activeE2eUserId}`,
      type: "CREDIT",
      amount: pkg.coinsAmount,
      referenceType:
        pkg.kind === "SUBSCRIPTION"
          ? "STRIPE_SUBSCRIPTION"
          : "STRIPE_PURCHASE",
      referenceId: sessionId,
      description: null,
      createdAt: new Date().toISOString()
    });
    sendJson(res, 200, { status: "credited", balance: walletBalance });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/profiles/me") {
    let foundProfile = null;
    for (const p of profiles.values()) {
      if (p.userId === activeE2eUserId) {
        foundProfile = p;
        break;
      }
    }
    if (!foundProfile) {
      sendJson(res, 404, {
        error: {
          code: "PROFILE_NOT_FOUND",
          messageKey: "errors.profiles.profile_not_found"
        }
      });
      return;
    }
    sendJson(res, 200, foundProfile);
    return;
  }

  if (req.method === "PATCH" && url.pathname === "/api/v1/profiles/me") {
    let foundKey = null;
    let foundProfile = null;
    for (const [key, p] of profiles.entries()) {
      if (p.userId === activeE2eUserId) {
        foundKey = key;
        foundProfile = p;
        break;
      }
    }
    if (!foundProfile || !foundKey) {
      sendJson(res, 404, {
        error: {
          code: "PROFILE_NOT_FOUND",
          messageKey: "errors.profiles.profile_not_found"
        }
      });
      return;
    }
    const body = await readBody(req);
    const nextUsername = typeof body.username === "string" ? body.username.trim() : foundProfile.username;
    if (nextUsername !== foundProfile.username && profiles.has(nextUsername)) {
      sendJson(res, 409, {
        error: {
          code: "PROFILE_USERNAME_ALREADY_EXISTS",
          messageKey: "errors.profiles.username_conflict"
        }
      });
      return;
    }
    const updated = {
      ...foundProfile,
      ...body,
      username: nextUsername,
      updatedAt: new Date().toISOString()
    };
    if (nextUsername !== foundKey) {
      profiles.delete(foundKey);
    }
    profiles.set(nextUsername, updated);
    sendJson(res, 200, updated);
    return;
  }

  if (req.method === "PATCH" && url.pathname.startsWith("/api/v1/profiles/")) {
    const targetUsername = decodeURIComponent(url.pathname.replace("/api/v1/profiles/", ""));
    const existing = profiles.get(targetUsername);
    if (!existing) {
      sendJson(res, 404, {
        error: {
          code: "PROFILE_NOT_FOUND",
          messageKey: "errors.profiles.profile_not_found"
        }
      });
      return;
    }
    if (existing.userId !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_PROFILE_ACTION" } });
      return;
    }
    const body = await readBody(req);
    const nextUsername = typeof body.username === "string" ? body.username.trim() : existing.username;
    if (nextUsername !== existing.username && profiles.has(nextUsername)) {
      sendJson(res, 409, {
        error: {
          code: "PROFILE_USERNAME_ALREADY_EXISTS",
          messageKey: "errors.profiles.username_conflict"
        }
      });
      return;
    }
    const updated = {
      ...existing,
      ...body,
      username: nextUsername,
      updatedAt: new Date().toISOString()
    };
    if (nextUsername !== targetUsername) {
      profiles.delete(targetUsername);
    }
    profiles.set(nextUsername, updated);
    sendJson(res, 200, updated);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/profiles") {
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
    const limit = Math.max(1, Number(url.searchParams.get("limit") ?? 20));
    const excludeSelf = url.searchParams.get("excludeSelf") === "true";
    const allMatched = Array.from(profiles.values())
      .filter((p) => p.status === "ACTIVE" && p.visibility !== "CLUB_MATES")
      .filter((p) => !(excludeSelf && activeE2eUserId && p.userId === activeE2eUserId))
      .filter(
        (p) =>
          !q ||
          p.username.toLowerCase().includes(q) ||
          (p.fullName ?? "").toLowerCase().includes(q)
      );
    const items = allMatched
      .slice((page - 1) * limit, page * limit)
      .map((p) => ({
        username: p.username,
        fullName: p.fullName ?? null,
        avatarUrl: p.avatarUrl ?? null,
        city: p.city ?? null,
        state: p.state ?? null,
        country: p.country ?? "Brazil",
        gripStyle: p.gripStyle ?? null,
        dominantHand: p.dominantHand ?? null,
        playStyle: p.playStyle ?? null,
        category: p.category ?? null,
        hasNoRating: Boolean(p.hasNoRating ?? true),
        ratings: p.ratings ?? [],
        topResult: null
      }));
    const total = allMatched.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    sendJson(res, 200, {
      items,
      page,
      limit,
      total,
      pagination: {
        page,
        limit,
        total,
        totalPages
      }
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/profiles/username-availability") {
    const raw = (url.searchParams.get("username") ?? "").trim().replace(/^@+/, "");
    const normalized = raw.toLowerCase();
    const exists = Array.from(profiles.keys()).some(
      (key) => key.toLowerCase() === normalized
    );
    sendJson(res, 200, { available: !exists });
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/v1/profiles/")) {
    const username = decodeURIComponent(url.pathname.replace("/api/v1/profiles/", ""));
    const profile = profiles.get(username);

    if (!profile || profile.status !== "ACTIVE") {
      sendJson(res, 404, {
        error: {
          code: "PROFILE_NOT_FOUND",
          messageKey: "errors.profiles.profile_not_found"
        }
      });
      return;
    }

    sendJson(res, 200, toPublicProfile(profile));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/profiles") {
    const body = await readBody(req);
    const username = typeof body.username === "string" ? body.username.trim() : "";

    if (!username || !/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      sendJson(res, 400, {
        error: {
          code: "VALIDATION_ERROR",
          messageKey: "errors.validation.invalid_request"
        }
      });
      return;
    }

    if (profiles.has(username)) {
      sendJson(res, 409, {
        error: {
          code: "PROFILE_USERNAME_ALREADY_EXISTS",
          messageKey: "errors.profiles.username_conflict"
        }
      });
      return;
    }

    const timestamp = new Date().toISOString();
    const created = {
      userId: req.headers["x-user-id"] ?? `user_e2e_${profiles.size + 1}`,
      username,
      fullName: body.fullName ?? null,
      avatarUrl: body.avatarUrl ?? null,
      city: body.city ?? null,
      state: body.state ?? null,
      country: body.country ?? "Brazil",
      instagramUrl: body.instagramUrl ?? null,
      description: body.description ?? null,
      preferredLocale: body.preferredLocale ?? "en",
      visibility: body.visibility ?? "PUBLIC",
      gripStyle: body.gripStyle ?? null,
      dominantHand: body.dominantHand ?? null,
      playStyle: body.playStyle ?? null,
      category: body.category ?? null,
      hasNoRating: Boolean(body.hasNoRating ?? false),
      ratings: Array.isArray(body.ratings) ? body.ratings : [],
      bestResults: Array.isArray(body.bestResults) ? body.bestResults : [],
      autoImportTournamentResults:
        typeof body.autoImportTournamentResults === "boolean"
          ? body.autoImportTournamentResults
          : true,
      showClubsOnProfile:
        typeof body.showClubsOnProfile === "boolean"
          ? body.showClubsOnProfile
          : true,
      status: "ACTIVE",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    profiles.set(username, created);
    sendJson(res, 201, created);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/scoreboard/reset") {
    scoreboardRooms.clear();
    scoreboardHistory.length = 0;
    scoreboardFinishedBySession.clear();
    for (const clients of scoreboardClients.values()) {
      for (const socket of clients) {
        socket.destroy();
      }
    }
    scoreboardClients.clear();
    sendJson(res, 200, { reset: true });
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/scoreboard/history/") &&
    url.pathname.endsWith("/archive")
  ) {
    const matchId = decodeURIComponent(
      url.pathname.replace("/api/v1/scoreboard/history/", "").replace(/\/archive$/, "")
    );
    const index = scoreboardHistory.findIndex((item) => item.id === matchId);
    if (index === -1) {
      sendJson(res, 404, { error: { code: "MATCH_NOT_FOUND" } });
      return;
    }
    scoreboardHistory.splice(index, 1);
    sendJson(res, 200, { matchId, archived: true });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/scoreboard/history") {
    sendJson(res, 200, {
      items: scoreboardHistory,
      page: 1,
      limit: 20,
      total: scoreboardHistory.length
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/scoreboard/sessions") {
    const body = await readBody(req);
    const sessionId = `room_e2e_${scoreboardRooms.size + 1}_${Date.now()}`;
    const timestamp = new Date().toISOString();
    const isPrivate = Boolean(body.isPrivate);
    if (!isPrivate && !body.tournamentMatchId) {
      if (walletBalance < 20) {
        sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
        return;
      }
      walletBalance -= 20;
    }
    const room = {
      sessionId,
      ownerId: activeE2eUserId,
      matchFormat: body.matchFormat ?? "SINGLES",
      bestOf: body.bestOf ?? 5,
      isPrivate,
      broadcastUnlocked: !isPrivate,
      status: "LIVE",
      playerAIds: body.playerAIds ?? ["player_a_1"],
      playerBIds: body.playerBIds ?? ["player_b_1"],
      playerANames: body.playerANames ?? ["Player A"],
      playerBNames: body.playerBNames ?? ["Player B"],
      currentGameNumber: 1,
      pointsA: 0,
      pointsB: 0,
      setsWonA: 0,
      setsWonB: 0,
      completedGames: [],
      initialServerSide: "A",
      currentServerSide: "A",
      sidesSwapped: false,
      canControl: true,
      isDeuce: false,
      gamePointSide: null,
      matchPointSide: null,
      matchWinnerSide: null,
      updatedAt: timestamp
    };
    scoreboardRooms.set(sessionId, room);
    sendJson(res, 201, room);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/scoreboard/sessions/") &&
    url.pathname.endsWith("/points")
  ) {
    const sessionId = decodeURIComponent(
      url.pathname.replace("/api/v1/scoreboard/sessions/", "").replace(/\/points$/, "")
    );
    const room = scoreboardRooms.get(sessionId);
    if (!room) {
      sendJson(res, 404, { error: { code: "ROOM_NOT_FOUND" } });
      return;
    }
    const body = await readBody(req);
    const outcome = applyMockPoint(room, body.scoringSide, body.pointsDelta);
    sendJson(res, 200, { room, ...outcome });
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/scoreboard/sessions/") &&
    url.pathname.endsWith("/broadcast-unlock")
  ) {
    const sessionId = decodeURIComponent(
      url.pathname
        .replace("/api/v1/scoreboard/sessions/", "")
        .replace(/\/broadcast-unlock$/, "")
    );
    const room = scoreboardRooms.get(sessionId);
    if (!room) {
      sendJson(res, 404, { error: { code: "ROOM_NOT_FOUND" } });
      return;
    }
    if (!room.broadcastUnlocked) {
      if (walletBalance < 20) {
        sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
        return;
      }
      walletBalance -= 20;
      room.isPrivate = false;
      room.broadcastUnlocked = true;
      room.updatedAt = new Date().toISOString();
      broadcastScoreboard(sessionId, { type: "broadcast_unlocked", room });
    }
    sendJson(res, 200, room);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/scoreboard/sessions/") &&
    url.pathname.endsWith("/switch-sides")
  ) {
    const sessionId = decodeURIComponent(
      url.pathname
        .replace("/api/v1/scoreboard/sessions/", "")
        .replace(/\/switch-sides$/, "")
    );
    const room = scoreboardRooms.get(sessionId);
    if (!room) {
      sendJson(res, 404, { error: { code: "ROOM_NOT_FOUND" } });
      return;
    }
    if (room.status !== "FINISHED" && room.matchWinnerSide === null) {
      room.sidesSwapped = !room.sidesSwapped;
      room.updatedAt = new Date().toISOString();
      broadcastScoreboard(sessionId, { type: "room_state", room });
    }
    sendJson(res, 200, room);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/scoreboard/sessions/") &&
    url.pathname.endsWith("/switch-server")
  ) {
    const sessionId = decodeURIComponent(
      url.pathname
        .replace("/api/v1/scoreboard/sessions/", "")
        .replace(/\/switch-server$/, "")
    );
    const room = scoreboardRooms.get(sessionId);
    if (!room) {
      sendJson(res, 404, { error: { code: "ROOM_NOT_FOUND" } });
      return;
    }
    if (room.status !== "FINISHED" && room.matchWinnerSide === null) {
      room.initialServerSide = room.initialServerSide === "A" ? "B" : "A";
      room.currentServerSide = computeMockServingSide(
        room.pointsA,
        room.pointsB,
        room.initialServerSide
      );
      room.updatedAt = new Date().toISOString();
      broadcastScoreboard(sessionId, { type: "room_state", room });
    }
    sendJson(res, 200, room);
    return;
  }

  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/v1/scoreboard/sessions/") &&
    url.pathname.endsWith("/finish")
  ) {
    const sessionId = decodeURIComponent(
      url.pathname.replace("/api/v1/scoreboard/sessions/", "").replace(/\/finish$/, "")
    );
    const room = scoreboardRooms.get(sessionId);
    if (!room) {
      sendJson(res, 404, { error: { code: "ROOM_NOT_FOUND" } });
      return;
    }
    room.status = "FINISHED";
    const setsWonA = Number(room.setsWonA ?? 0);
    const setsWonB = Number(room.setsWonB ?? 0);
    if (room.completedGames.length === 0 || (setsWonA === 0 && setsWonB === 0)) {
      const finishResult = {
        matchId: null,
        saved: false,
        sessionId,
        finalScoreA: 0,
        finalScoreB: 0,
        games: []
      };
      broadcastScoreboard(sessionId, {
        type: "match_finished",
        match: finishResult
      });
      scoreboardFinishedBySession.set(sessionId, finishResult);
      scoreboardRooms.delete(sessionId);
      sendJson(res, 200, finishResult);
      return;
    }

    const matchId = `match_e2e_${scoreboardHistory.length + 1}`;
    const participants = [
      ...room.playerANames.map((displayName, idx) => ({
        id: `part_a_${idx + 1}`,
        team: 1,
        position: idx + 1,
        participantType: "GUEST",
        userId: room.playerAIds[idx] ?? null,
        displayName
      })),
      ...room.playerBNames.map((displayName, idx) => ({
        id: `part_b_${idx + 1}`,
        team: 2,
        position: idx + 1,
        participantType: "GUEST",
        userId: room.playerBIds[idx] ?? null,
        displayName
      }))
    ];
    const saved = {
      id: matchId,
      format: room.matchFormat,
      bestOf: room.bestOf,
      status: "FINISHED",
      createdAt: new Date().toISOString(),
      participants,
      games: [...room.completedGames]
    };
    scoreboardHistory.unshift(saved);
    const finishResult = {
      matchId,
      saved: true,
      sessionId,
      finalScoreA: setsWonA,
      finalScoreB: setsWonB,
      games: [...room.completedGames]
    };
    broadcastScoreboard(sessionId, {
      type: "match_finished",
      match: finishResult
    });
    scoreboardFinishedBySession.set(sessionId, finishResult);
    scoreboardRooms.delete(sessionId);
    sendJson(res, 200, finishResult);
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/v1/scoreboard/sessions/")) {
    const sessionId = decodeURIComponent(
      url.pathname.replace("/api/v1/scoreboard/sessions/", "")
    );
    const room = scoreboardRooms.get(sessionId);
    if (!room) {
      sendJson(res, 404, { error: { code: "ROOM_NOT_FOUND" } });
      return;
    }
    sendJson(res, 200, room);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/support-admin/reset") {
    activeE2eRole = "USER";
    activeE2eSignedIn = true;
    supportTickets.length = 0;
    adminAuditLogs.length = 0;
    notificationsList.length = 0;
    const modClub = clubsList.find((club) => club.id === "club_mod_e2e_1");
    if (modClub) {
      modClub.status = "ACTIVE";
      modClub.updatedAt = new Date().toISOString();
    } else {
      clubsList.push({
        id: "club_mod_e2e_1",
        name: "Clube Paulistano de Tênis de Mesa",
        slug: "clube-paulistano",
        description: "E2E club for admin moderation testing.",
        email: "paulistano@rallies.gg",
        address: "Rua Augusta 100",
        city: "São Paulo",
        state: "SP",
        country: "Brazil",
        ownerId: "user_seed_1",
        members: [],
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    sendJson(res, 200, { reset: true });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/auth/role") {
    const body = await readBody(req);
    activeE2eRole = body.role === "PLATFORM_ADMIN" ? "PLATFORM_ADMIN" : "USER";
    sendJson(res, 200, { role: activeE2eRole });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/auth/state") {
    const body = await readBody(req);
    if (typeof body.signedIn === "boolean") {
      activeE2eSignedIn = body.signedIn;
    }
    if (body.role === "PLATFORM_ADMIN" || body.role === "USER") {
      activeE2eRole = body.role;
    }
    sendJson(res, 200, { signedIn: activeE2eSignedIn, role: activeE2eRole });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/identity/me") {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
      return;
    }
    sendJson(res, 200, {
      userId: activeE2eUserId,
      clerkUserId: "clerk_e2e_1",
      email: "hugo@rallies.gg",
      role: activeE2eRole
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/support/tickets") {
    const body = await readBody(req);
    const clean = (val) =>
      String(val ?? "")
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<\/?[^>]+>/g, "")
        .trim();
    const now = new Date().toISOString();
    const ticket = {
      id: `ticket_e2e_${supportTickets.length + 1}`,
      createdById: activeE2eUserId,
      type: body.type ?? "SUPPORT",
      subject: clean(body.subject),
      message: clean(body.message),
      status: "OPEN",
      adminNote: null,
      answeredById: null,
      answeredAt: null,
      createdAt: now,
      updatedAt: now
    };
    supportTickets.unshift(ticket);
    sendJson(res, 201, ticket);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/support/tickets/my") {
    const items = supportTickets.filter(
      (ticket) => ticket.createdById === activeE2eUserId && ticket.status !== "CANCELLED"
    );
    sendJson(res, 200, {
      items,
      page: 1,
      limit: 20,
      total: items.length
    });
    return;
  }

  if (req.method === "DELETE" && url.pathname.startsWith("/api/v1/support/tickets/")) {
    const ticketId = decodeURIComponent(
      url.pathname.replace("/api/v1/support/tickets/", "")
    );
    const ticket = supportTickets.find((item) => item.id === ticketId);
    if (!ticket) {
      sendJson(res, 404, { error: { code: "SUPPORT_TICKET_NOT_FOUND" } });
      return;
    }
    if (ticket.createdById !== activeE2eUserId) {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_SUPPORT_ACTION" } });
      return;
    }
    ticket.status = "CANCELLED";
    ticket.updatedAt = new Date().toISOString();
    sendJson(res, 200, ticket);
    return;
  }

function getMockBracketEntry(state, league, stage, categoryId, ensure = false) {
  const key = `${stage.id}:${categoryId}`;
  let b = state.bracketsByEntryKey[key];
  if (!b && ensure) {
    const existingEntry = stage.entries[categoryId];
    const defaultScheme =
      league.pointSchemes.find((ps) => ps.isDefault)?.rules ?? DEFAULT_LEAGUE_SCHEME;
    b = {
      entryId: existingEntry?.id ?? `entry_${++state.seq}`,
      format: null,
      seedingMode: "SEEDED_SNAKE",
      hasThirdPlaceMatch: false,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      stageSetRules: {
        defaultBestOf: 5,
        groupStage: 3,
        knockout: 5,
        semifinal: 5,
        final: 5,
        thirdPlace: 5
      },
      pointSchemeSnapshot: existingEntry?.pointSchemeSnapshot
        ? cloneScheme(existingEntry.pointSchemeSnapshot)
        : cloneScheme(defaultScheme),
      engineStatus: "SETUP",
      publishedAt: null,
      participants: [],
      groups: [],
      matches: []
    };
    state.bracketsByEntryKey[key] = b;
  }
  return b ?? null;
}

function formatMockParticipantMatchName(league, participant) {
  if (!participant) return null;
  const p1 = league.players.find((p) => p.id === participant.leaguePlayerId);
  const p2 = participant.partnerPlayerId
    ? league.players.find((p) => p.id === participant.partnerPlayerId)
    : null;
  if (!p1) return null;
  return p2 ? `${p1.displayName} / ${p2.displayName}` : p1.displayName;
}

function hydrateMockParticipant(league, entryId, p) {
  const p1 = league.players.find((pl) => pl.id === p.leaguePlayerId);
  const p2 = p.partnerPlayerId
    ? league.players.find((pl) => pl.id === p.partnerPlayerId)
    : null;
  return {
    id: p.id,
    tournamentCategoryEntryId: entryId,
    leaguePlayerId: p.leaguePlayerId,
    displayName: p1?.displayName ?? "Unknown",
    clubName: p1?.clubName ?? null,
    partnerPlayerId: p.partnerPlayerId ?? null,
    partnerDisplayName: p2?.displayName ?? null,
    partnerClubName: p2?.clubName ?? null,
    userId: p1?.userId ?? null,
    linkedUsername: p1?.linkedUsername ?? null,
    linkStatus: p1?.linkStatus ?? "UNLINKED",
    partnerUserId: p2?.userId ?? null,
    partnerLinkedUsername: p2?.linkedUsername ?? null,
    partnerLinkStatus: p2?.linkStatus ?? "UNLINKED",
    seedNumber: p.seedNumber ?? null,
    groupId: p.groupId ?? null,
    manualTiebreakOrder: p.manualTiebreakOrder ?? null,
    finalPlacement: p.finalPlacement ?? null
  };
}

function computeMockGroupStandings(league, entryId, groupParticipants, groupMatches, advancingCount) {
  const accMap = new Map();
  for (const p of groupParticipants) {
    const view = hydrateMockParticipant(league, entryId, p);
    accMap.set(p.id, {
      participant: p,
      view,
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

  const finishedMatches = groupMatches.filter(
    (m) => (m.status === "COMPLETED" || m.status === "WALKOVER") && m.player1Id && m.player2Id && m.winnerId
  );

  for (const m of finishedMatches) {
    const a1 = accMap.get(m.player1Id);
    const a2 = accMap.get(m.player2Id);
    if (!a1 || !a2) continue;
    a1.matchesPlayed += 1;
    a2.matchesPlayed += 1;
    a1.setsWon += m.player1SetsWon;
    a1.setsLost += m.player2SetsWon;
    a2.setsWon += m.player2SetsWon;
    a2.setsLost += m.player1SetsWon;
    for (const s of m.setScores ?? []) {
      a1.pointsWon += s.p1;
      a1.pointsLost += s.p2;
      a2.pointsWon += s.p2;
      a2.pointsLost += s.p1;
    }
    if (m.winnerId === m.player1Id) {
      a1.wins += 1;
      a1.matchPoints += 2;
      a2.losses += 1;
      if (m.status === "WALKOVER") a2.walkoverLosses += 1;
      else a2.matchPoints += 1;
    } else {
      a2.wins += 1;
      a2.matchPoints += 2;
      a1.losses += 1;
      if (m.status === "WALKOVER") a1.walkoverLosses += 1;
      else a1.matchPoints += 1;
    }
  }

  const list = Array.from(accMap.values());
  if (finishedMatches.length === 0) {
    return list
      .sort(
        (a, b) =>
          (a.participant.seedNumber ?? 999) - (b.participant.seedNumber ?? 999) ||
          a.view.displayName.localeCompare(b.view.displayName)
      )
      .map((acc, idx) => ({
        participantId: acc.participant.id,
        leaguePlayerId: acc.participant.leaguePlayerId,
        displayName: acc.view.displayName,
        clubName: acc.view.clubName,
        partnerPlayerId: acc.view.partnerPlayerId,
        partnerDisplayName: acc.view.partnerDisplayName,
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

  const ratio = (w, l) => (l === 0 ? (w > 0 ? 9999 : null) : Number((w / l).toFixed(4)));
  const computeSubsetMetric = (subsetIds, targetId) => {
    let mp = 0, sw = 0, sl = 0, pw = 0, pl = 0;
    for (const m of finishedMatches) {
      if (!subsetIds.has(m.player1Id) || !subsetIds.has(m.player2Id)) continue;
      const isP1 = m.player1Id === targetId;
      if (!isP1 && m.player2Id !== targetId) continue;
      if (m.winnerId === targetId) mp += 2;
      else if (m.status !== "WALKOVER") mp += 1;
      sw += isP1 ? m.player1SetsWon : m.player2SetsWon;
      sl += isP1 ? m.player2SetsWon : m.player1SetsWon;
      for (const s of m.setScores ?? []) {
        pw += isP1 ? s.p1 : s.p2;
        pl += isP1 ? s.p2 : s.p1;
      }
    }
    return { mp, sr: ratio(sw, sl) ?? 0, pr: ratio(pw, pl) ?? 0 };
  };

  list.sort((a, b) => {
    if (b.matchPoints !== a.matchPoints) return b.matchPoints - a.matchPoints;
    const tiedIds = new Set(list.filter((x) => x.matchPoints === a.matchPoints).map((x) => x.participant.id));
    if (tiedIds.size >= 2) {
      const ma = computeSubsetMetric(tiedIds, a.participant.id);
      const mb = computeSubsetMetric(tiedIds, b.participant.id);
      if (mb.mp !== ma.mp) return mb.mp - ma.mp;
      if (mb.sr !== ma.sr) return mb.sr - ma.sr;
      if (mb.pr !== ma.pr) return mb.pr - ma.pr;
    }
    if (a.participant.manualTiebreakOrder != null && b.participant.manualTiebreakOrder != null) {
      return a.participant.manualTiebreakOrder - b.participant.manualTiebreakOrder;
    }
    return (a.participant.seedNumber ?? 999) - (b.participant.seedNumber ?? 999);
  });

  return list.map((acc, idx) => {
    const samePts = list.filter((x) => x.matchPoints === acc.matchPoints);
    let hasUnresolvedTie = false;
    let tiebreakMethod = samePts.length === 1 ? "POINTS" : "HEAD_TO_HEAD";
    if (samePts.length >= 2) {
      const subsetIds = new Set(samePts.map((x) => x.participant.id));
      const myM = computeSubsetMetric(subsetIds, acc.participant.id);
      const exactTied = samePts.filter((x) => {
        const xm = computeSubsetMetric(subsetIds, x.participant.id);
        return xm.mp === myM.mp && xm.sr === myM.sr && xm.pr === myM.pr;
      });
      if (exactTied.length >= 2) {
        if (exactTied.every((x) => x.participant.manualTiebreakOrder != null)) {
          tiebreakMethod = "MANUAL";
        } else {
          hasUnresolvedTie = true;
          tiebreakMethod = "DEADLOCK";
        }
      }
    }
    return {
      participantId: acc.participant.id,
      leaguePlayerId: acc.participant.leaguePlayerId,
      displayName: acc.view.displayName,
      clubName: acc.view.clubName,
      partnerPlayerId: acc.view.partnerPlayerId,
      partnerDisplayName: acc.view.partnerDisplayName,
      rank: idx + 1,
      matchesPlayed: acc.matchesPlayed,
      wins: acc.wins,
      losses: acc.losses,
      walkoverLosses: acc.walkoverLosses,
      matchPoints: acc.matchPoints,
      setsWon: acc.setsWon,
      setsLost: acc.setsLost,
      pointsWon: acc.pointsWon,
      pointsLost: acc.pointsLost,
      setsRatio: ratio(acc.setsWon, acc.setsLost),
      pointsRatio: ratio(acc.pointsWon, acc.pointsLost),
      advances: idx < advancingCount,
      hasUnresolvedTie,
      tiebreakMethod
    };
  });
}

function hydrateMockMatch(league, entry, m) {
  const p1Part = m.player1Id ? entry.participants.find((p) => p.id === m.player1Id) : null;
  const p2Part = m.player2Id ? entry.participants.find((p) => p.id === m.player2Id) : null;
  const p1 = p1Part ? league.players.find((pl) => pl.id === p1Part.leaguePlayerId) : null;
  const p2 = p2Part ? league.players.find((pl) => pl.id === p2Part.leaguePlayerId) : null;
  return {
    ...m,
    tournamentCategoryEntryId: entry.entryId,
    player1Name: formatMockParticipantMatchName(league, p1Part),
    player2Name: formatMockParticipantMatchName(league, p2Part),
    player1ClubName: p1?.clubName ?? null,
    player2ClubName: p2?.clubName ?? null,
    tableNumber: m.tableNumber ?? null,
    matchTime: m.matchTime ?? null
  };
}

function resolveMockBestOf(setRules, stageType, roundNumber, totalKnockoutRounds) {
  if (stageType === "GROUP") return setRules.groupStage ?? setRules.defaultBestOf ?? 5;
  if (stageType === "THIRD_PLACE") return setRules.thirdPlace ?? setRules.knockout ?? setRules.defaultBestOf ?? 5;
  if (roundNumber === totalKnockoutRounds) return setRules.final ?? setRules.knockout ?? setRules.defaultBestOf ?? 5;
  if (totalKnockoutRounds >= 2 && roundNumber === totalKnockoutRounds - 1) {
    return setRules.semifinal ?? setRules.knockout ?? setRules.defaultBestOf ?? 5;
  }
  return setRules.knockout ?? setRules.defaultBestOf ?? 5;
}

function buildMockKnockoutMatches(state, entry, round1Slots) {
  const n = round1Slots.length;
  const totalRounds = Math.max(1, Math.log2(n));
  const rounds = [];
  for (let r = 1; r <= totalRounds; r += 1) {
    const count = n / 2 ** r;
    const roundMatches = [];
    const bestOfSets = resolveMockBestOf(entry.stageSetRules, "KNOCKOUT", r, totalRounds);
    for (let i = 1; i <= count; i += 1) {
      state.seq += 1;
      roundMatches.push({
        id: `tmatch_${state.seq}`,
        stageType: "KNOCKOUT",
        roundNumber: r,
        matchOrder: i,
        groupId: null,
        player1Id: r === 1 ? (round1Slots[(i - 1) * 2] ?? null) : null,
        player2Id: r === 1 ? (round1Slots[(i - 1) * 2 + 1] ?? null) : null,
        winnerId: null,
        bestOfSets,
        player1SetsWon: 0,
        player2SetsWon: 0,
        setScores: [],
        status: "PENDING",
        nextMatchId: null,
        nextMatchSlot: null,
        loserNextMatchId: null,
        loserNextMatchSlot: null,
        scoreboardSessionId: null
      });
    }
    rounds.push(roundMatches);
  }
  for (let r = 0; r < rounds.length - 1; r += 1) {
    for (let i = 0; i < rounds[r].length; i += 1) {
      const m = rounds[r][i];
      const next = rounds[r + 1][Math.floor(i / 2)];
      m.nextMatchId = next.id;
      m.nextMatchSlot = (i % 2) + 1;
    }
  }
  const all = rounds.flat();
  if (entry.hasThirdPlaceMatch && totalRounds >= 2) {
    const sfMatches = rounds[totalRounds - 2];
    state.seq += 1;
    const thirdMatch = {
      id: `tmatch_${state.seq}`,
      stageType: "THIRD_PLACE",
      roundNumber: totalRounds,
      matchOrder: 2,
      groupId: null,
      player1Id: null,
      player2Id: null,
      winnerId: null,
      bestOfSets: resolveMockBestOf(entry.stageSetRules, "THIRD_PLACE", totalRounds, totalRounds),
      player1SetsWon: 0,
      player2SetsWon: 0,
      setScores: [],
      status: "PENDING",
      nextMatchId: null,
      nextMatchSlot: null,
      loserNextMatchId: null,
      loserNextMatchSlot: null,
      scoreboardSessionId: null
    };
    if (sfMatches[0]) {
      sfMatches[0].loserNextMatchId = thirdMatch.id;
      sfMatches[0].loserNextMatchSlot = 1;
    }
    if (sfMatches[1]) {
      sfMatches[1].loserNextMatchId = thirdMatch.id;
      sfMatches[1].loserNextMatchSlot = 2;
    }
    all.push(thirdMatch);
  }
  const byId = new Map(all.map((m) => [m.id, m]));
  for (const m of rounds[0]) {
    if (m.player1Id && !m.player2Id) {
      m.status = "BYE";
      m.winnerId = m.player1Id;
      if (m.nextMatchId && byId.has(m.nextMatchId)) {
        const next = byId.get(m.nextMatchId);
        if (m.nextMatchSlot === 1) next.player1Id = m.winnerId;
        else next.player2Id = m.winnerId;
      }
    } else if (!m.player1Id && m.player2Id) {
      m.status = "BYE";
      m.winnerId = m.player2Id;
      if (m.nextMatchId && byId.has(m.nextMatchId)) {
        const next = byId.get(m.nextMatchId);
        if (m.nextMatchSlot === 1) next.player1Id = m.winnerId;
        else next.player2Id = m.winnerId;
      }
    }
  }
  return all;
}

function buildMockProjectedKnockout(entryId, hydratedGroups, advancingPerGroup, hasThirdPlaceMatch, stageSetRules) {
  const orderedGroups = hydratedGroups.slice().sort((a, b) => a.displayOrder - b.displayOrder);
  const totalSlotsNeeded = orderedGroups.reduce(
    (sum, g) => sum + Math.min(advancingPerGroup, g.participants.length),
    0
  );
  if (totalSlotsNeeded < 2) {
    return { knockoutMatches: [], thirdPlaceMatch: null };
  }

  const tokenMap = new Map();
  const rankings = orderedGroups.map((g, gIdx) => {
    const qualCount = Math.min(advancingPerGroup, g.participants.length);
    const isGroupDone =
      g.matches.length > 0 &&
      g.matches.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER") &&
      !g.standings.some((row) => row.hasUnresolvedTie);
    const tokens = [];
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
    return { groupIndex: gIdx, rankedParticipantIds: tokens };
  });

  let bracketSize = 2;
  while (bracketSize < totalSlotsNeeded) bracketSize *= 2;
  const halfSize = bracketSize / 2;
  let seedOrder = [1, 2];
  while (seedOrder.length < bracketSize) {
    const sum = seedOrder.length * 2 + 1;
    const next = [];
    for (const s of seedOrder) next.push(s, sum - s);
    seedOrder = next;
  }
  const orderedSeedPositions = Array.from({ length: bracketSize }, (_, i) => i).sort(
    (a, b) => seedOrder[a] - seedOrder[b]
  );
  const assignedBySlot = new Array(bracketSize).fill(null);
  const winnerHalfByGroup = new Map();
  for (const g of rankings) {
    const firstId = g.rankedParticipantIds[0];
    if (!firstId) continue;
    const pos = orderedSeedPositions.find((p) => assignedBySlot[p] === null);
    if (pos !== undefined) {
      assignedBySlot[pos] = firstId;
      winnerHalfByGroup.set(g.groupIndex, pos < halfSize ? "TOP" : "BOTTOM");
    }
  }
  for (let rankIdx = 1; rankIdx < advancingPerGroup; rankIdx += 1) {
    for (const g of rankings) {
      const id = g.rankedParticipantIds[rankIdx];
      if (!id) continue;
      const targetHalf = winnerHalfByGroup.get(g.groupIndex) === "TOP" ? "BOTTOM" : "TOP";
      const candidates = orderedSeedPositions.filter((pos) => {
        if (assignedBySlot[pos] !== null) return false;
        if (rankIdx === 1) return targetHalf === "TOP" ? pos < halfSize : pos >= halfSize;
        return true;
      });
      const fallback = orderedSeedPositions.filter((pos) => assignedBySlot[pos] === null);
      const pool = candidates.length > 0 ? candidates : fallback;
      const chosen =
        pool.find((pos) => {
          const oppPos = pos % 2 === 0 ? pos + 1 : pos - 1;
          return !assignedBySlot[oppPos] || assignedBySlot[oppPos] !== g.rankedParticipantIds[0];
        }) ?? pool[0];
      if (chosen !== undefined) assignedBySlot[chosen] = id;
    }
  }

  const totalRounds = Math.max(1, Math.log2(bracketSize));
  const rounds = [];
  for (let r = 1; r <= totalRounds; r += 1) {
    const count = bracketSize / 2 ** r;
    const roundMatches = [];
    const bestOfSets = resolveMockBestOf(stageSetRules, "KNOCKOUT", r, totalRounds);
    for (let i = 1; i <= count; i += 1) {
      roundMatches.push({
        id: `proj_ko_r${r}_m${i}`,
        tournamentCategoryEntryId: entryId,
        stageType: "KNOCKOUT",
        roundNumber: r,
        matchOrder: i,
        groupId: null,
        player1Token: r === 1 ? assignedBySlot[(i - 1) * 2] ?? null : null,
        player2Token: r === 1 ? assignedBySlot[(i - 1) * 2 + 1] ?? null : null,
        bestOfSets,
        status: "PENDING",
        nextMatchId: null,
        nextMatchSlot: null,
        loserNextMatchId: null,
        loserNextMatchSlot: null
      });
    }
    rounds.push(roundMatches);
  }
  const nextFeederMap = new Map();
  const loserFeederMap = new Map();
  for (let r = 0; r < rounds.length - 1; r += 1) {
    for (let i = 0; i < rounds[r].length; i += 1) {
      const m = rounds[r][i];
      const next = rounds[r + 1][Math.floor(i / 2)];
      m.nextMatchId = next.id;
      m.nextMatchSlot = (i % 2) + 1;
      nextFeederMap.set(`${next.id}:${m.nextMatchSlot}`, m);
    }
  }
  const allSpecs = rounds.flat();
  if (hasThirdPlaceMatch && totalRounds >= 2) {
    const sfMatches = rounds[totalRounds - 2];
    const thirdSpec = {
      id: "proj_ko_third_place",
      tournamentCategoryEntryId: entryId,
      stageType: "THIRD_PLACE",
      roundNumber: totalRounds,
      matchOrder: 2,
      groupId: null,
      player1Token: null,
      player2Token: null,
      bestOfSets: resolveMockBestOf(stageSetRules, "THIRD_PLACE", totalRounds, totalRounds),
      status: "PENDING",
      nextMatchId: null,
      nextMatchSlot: null,
      loserNextMatchId: null,
      loserNextMatchSlot: null
    };
    if (sfMatches[0]) {
      sfMatches[0].loserNextMatchId = thirdSpec.id;
      sfMatches[0].loserNextMatchSlot = 1;
      loserFeederMap.set(`${thirdSpec.id}:1`, sfMatches[0]);
    }
    if (sfMatches[1]) {
      sfMatches[1].loserNextMatchId = thirdSpec.id;
      sfMatches[1].loserNextMatchSlot = 2;
      loserFeederMap.set(`${thirdSpec.id}:2`, sfMatches[1]);
    }
    allSpecs.push(thirdSpec);
  }
  const byId = new Map(allSpecs.map((m) => [m.id, m]));
  for (const m of rounds[0]) {
    let winnerToken = null;
    if (m.player1Token && !m.player2Token) {
      m.status = "BYE";
      winnerToken = m.player1Token;
    } else if (!m.player1Token && m.player2Token) {
      m.status = "BYE";
      winnerToken = m.player2Token;
    } else if (!m.player1Token && !m.player2Token) {
      m.status = "BYE";
    }
    if (m.status === "BYE" && winnerToken && m.nextMatchId && byId.has(m.nextMatchId)) {
      const next = byId.get(m.nextMatchId);
      if (m.nextMatchSlot === 1) next.player1Token = winnerToken;
      else next.player2Token = winnerToken;
    }
  }

  const resolveSlot = (spec, slotNum, token) => {
    if (token && tokenMap.has(token)) {
      const info = tokenMap.get(token);
      const row = info.resolvedRow;
      const name = row
        ? row.partnerDisplayName
          ? `${row.displayName} / ${row.partnerDisplayName}`
          : row.displayName
        : null;
      return { name, clubName: row?.clubName ?? null, source: info.source };
    }
    if (spec.stageType === "KNOCKOUT" && spec.roundNumber > 1) {
      const feeder = nextFeederMap.get(`${spec.id}:${slotNum}`);
      if (feeder && feeder.status !== "BYE") {
        return {
          name: null,
          clubName: null,
          source: { type: "MATCH_WINNER", roundNumber: feeder.roundNumber, matchOrder: feeder.matchOrder }
        };
      }
    } else if (spec.stageType === "THIRD_PLACE") {
      const feeder = loserFeederMap.get(`${spec.id}:${slotNum}`);
      if (feeder) {
        return {
          name: null,
          clubName: null,
          source: { type: "MATCH_LOSER", roundNumber: feeder.roundNumber, matchOrder: feeder.matchOrder }
        };
      }
    }
    return { name: null, clubName: null, source: null };
  };

  const hydrated = allSpecs.map((spec) => {
    const s1 = resolveSlot(spec, 1, spec.player1Token);
    const s2 = resolveSlot(spec, 2, spec.player2Token);
    return {
      id: spec.id,
      tournamentCategoryEntryId: entryId,
      stageType: spec.stageType,
      roundNumber: spec.roundNumber,
      matchOrder: spec.matchOrder,
      groupId: null,
      player1Id: null,
      player2Id: null,
      winnerId: null,
      player1Name: s1.name,
      player2Name: s2.name,
      player1ClubName: s1.clubName,
      player2ClubName: s2.clubName,
      player1Source: s1.source,
      player2Source: s2.source,
      isProjected: true,
      bestOfSets: spec.bestOfSets,
      player1SetsWon: 0,
      player2SetsWon: 0,
      setScores: [],
      tableNumber: null,
      matchTime: null,
      status: spec.status,
      nextMatchId: spec.nextMatchId,
      nextMatchSlot: spec.nextMatchSlot,
      loserNextMatchId: spec.loserNextMatchId,
      loserNextMatchSlot: spec.loserNextMatchSlot,
      scoreboardSessionId: null
    };
  });

  return {
    knockoutMatches: hydrated.filter((m) => m.stageType === "KNOCKOUT"),
    thirdPlaceMatch: hydrated.find((m) => m.stageType === "THIRD_PLACE") ?? null
  };
}

function attachMockProjectedSources(knockoutMatches, thirdPlaceMatch, projected) {
  const byKey = new Map();
  for (const pm of projected.knockoutMatches) {
    byKey.set(`${pm.stageType}:${pm.roundNumber}:${pm.matchOrder}`, pm);
  }
  if (projected.thirdPlaceMatch) {
    const pm = projected.thirdPlaceMatch;
    byKey.set(`${pm.stageType}:${pm.roundNumber}:${pm.matchOrder}`, pm);
  }
  const enrich = (m) => {
    const pm = byKey.get(`${m.stageType}:${m.roundNumber}:${m.matchOrder}`);
    return {
      ...m,
      player1Source: pm?.player1Source ?? null,
      player2Source: pm?.player2Source ?? null,
      isProjected: false
    };
  };
  return {
    knockoutMatches: knockoutMatches.map(enrich),
    thirdPlaceMatch: thirdPlaceMatch ? enrich(thirdPlaceMatch) : null
  };
}

function collectMockDownstreamMatchIds(matches, rootMatchId) {
  const byId = new Map(matches.map((m) => [m.id, m]));
  const root = byId.get(rootMatchId);
  if (!root) return { affectedMatchIds: [], startedMatchIds: [] };
  const visited = new Set();
  const queue = [];
  if (root.nextMatchId) queue.push(root.nextMatchId);
  if (root.loserNextMatchId) queue.push(root.loserNextMatchId);
  while (queue.length > 0) {
    const id = queue.shift();
    if (!id || visited.has(id)) continue;
    visited.add(id);
    const m = byId.get(id);
    if (!m) continue;
    if (m.nextMatchId) queue.push(m.nextMatchId);
    if (m.loserNextMatchId) queue.push(m.loserNextMatchId);
  }
  const affectedMatchIds = Array.from(visited);
  const startedMatchIds = affectedMatchIds.filter((id) => {
    const s = byId.get(id)?.status;
    return s === "IN_PROGRESS" || s === "COMPLETED" || s === "WALKOVER";
  });
  return { affectedMatchIds, startedMatchIds };
}

function computeMockPlacementsAndPreview(league, entry, groupStandingsMap) {
  const placementByPart = new Map();
  const koMatches = entry.matches.filter((m) => m.stageType === "KNOCKOUT");
  const thirdPlaceMatch = entry.matches.find((m) => m.stageType === "THIRD_PLACE") ?? null;
  if (entry.format === "ROUND_ROBIN_ONLY") {
    const groups = Object.values(groupStandingsMap);
    if (groups.length === 1) {
      for (const r of groups[0]) placementByPart.set(r.participantId, r.rank);
    } else {
      const merged = groups.flat().sort((a, b) => a.rank - b.rank || b.matchPoints - a.matchPoints);
      merged.forEach((r, idx) => placementByPart.set(r.participantId, idx + 1));
    }
  } else {
    const totalRounds = koMatches.reduce((max, m) => Math.max(max, m.roundNumber), 0);
    const finalMatch = koMatches.find((m) => m.roundNumber === totalRounds);
    if (finalMatch?.winnerId && finalMatch.player1Id && finalMatch.player2Id) {
      const loser = finalMatch.winnerId === finalMatch.player1Id ? finalMatch.player2Id : finalMatch.player1Id;
      placementByPart.set(finalMatch.winnerId, 1);
      placementByPart.set(loser, 2);
    }
    if (entry.hasThirdPlaceMatch && thirdPlaceMatch?.winnerId && thirdPlaceMatch.player1Id && thirdPlaceMatch.player2Id) {
      const fourth = thirdPlaceMatch.winnerId === thirdPlaceMatch.player1Id ? thirdPlaceMatch.player2Id : thirdPlaceMatch.player1Id;
      placementByPart.set(thirdPlaceMatch.winnerId, 3);
      placementByPart.set(fourth, 4);
    }
    for (const m of koMatches) {
      if (!m.winnerId || !m.player1Id || !m.player2Id) continue;
      if (m.roundNumber === totalRounds) continue;
      if (entry.hasThirdPlaceMatch && totalRounds >= 2 && m.roundNumber === totalRounds - 1) continue;
      const loser = m.winnerId === m.player1Id ? m.player2Id : m.player1Id;
      const shared = 2 ** (totalRounds - m.roundNumber) + 1;
      if (!placementByPart.has(loser)) placementByPart.set(loser, shared);
    }
    const koCount = Math.max(placementByPart.size, koMatches.filter((m) => m.roundNumber === 1).length * 2);
    for (const p of entry.participants) {
      if (!placementByPart.has(p.id)) placementByPart.set(p.id, koCount + 1);
    }
  }
  const rules = entry.pointSchemeSnapshot ?? DEFAULT_LEAGUE_SCHEME;
  const resolvePoints = (placement) => {
    if (rules.placements?.[String(placement)] != null) return rules.placements[String(placement)];
    const keys = Object.keys(rules.placements ?? {}).map(Number).filter((k) => !Number.isNaN(k) && k <= placement).sort((a, b) => b - a);
    if (placement <= 8 && keys.length > 0) return rules.placements[String(keys[0])];
    return rules.participation ?? 10;
  };
  return entry.participants
    .map((p) => {
      const p1 = league.players.find((pl) => pl.id === p.leaguePlayerId);
      const p2 = p.partnerPlayerId ? league.players.find((pl) => pl.id === p.partnerPlayerId) : null;
      const placement = placementByPart.get(p.id) ?? 9;
      return {
        participantId: p.id,
        leaguePlayerId: p.leaguePlayerId,
        displayName: p1?.displayName ?? "Unknown",
        partnerPlayerId: p.partnerPlayerId ?? null,
        partnerDisplayName: p2?.displayName ?? null,
        placement,
        pointsAwarded: resolvePoints(placement),
        isWalkover: false
      };
    })
    .sort((a, b) => a.placement - b.placement);
}

function hydrateMockBracketResponse(league, stage, category, entry) {
  const advancingCount = entry.format === "GROUPS_AND_KNOCKOUT" ? (entry.advancingPerGroup ?? 2) : 0;
  const groupStandingsMap = {};
  const hydratedGroups = entry.groups
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((g) => {
      const gParts = entry.participants.filter((p) => p.groupId === g.id);
      const gMatches = entry.matches.filter((m) => m.stageType === "GROUP" && m.groupId === g.id);
      const standings = computeMockGroupStandings(league, entry.entryId, gParts, gMatches, advancingCount);
      groupStandingsMap[g.id] = standings;
      return {
        id: g.id,
        tournamentCategoryEntryId: entry.entryId,
        name: g.name,
        displayOrder: g.displayOrder,
        participants: gParts.map((p) => hydrateMockParticipant(league, entry.entryId, p)),
        matches: gMatches.map((m) => hydrateMockMatch(league, entry, m)),
        standings
      };
    });

  const persistedKnockoutMatches = entry.matches
    .filter((m) => m.stageType === "KNOCKOUT")
    .sort((a, b) => a.roundNumber - b.roundNumber || a.matchOrder - b.matchOrder)
    .map((m) => hydrateMockMatch(league, entry, m));
  const thirdRaw = entry.matches.find((m) => m.stageType === "THIRD_PLACE") ?? null;
  const persistedThirdPlaceMatch = thirdRaw ? hydrateMockMatch(league, entry, thirdRaw) : null;

  const isGroupsWithKnockout = entry.format === "GROUPS_AND_KNOCKOUT" && hydratedGroups.length > 0;
  const isKnockoutProjected = isGroupsWithKnockout && persistedKnockoutMatches.length === 0;
  const projected = isGroupsWithKnockout
    ? buildMockProjectedKnockout(
        entry.entryId,
        hydratedGroups,
        entry.advancingPerGroup ?? 2,
        Boolean(entry.hasThirdPlaceMatch),
        entry.stageSetRules
      )
    : null;

  let knockoutMatches = persistedKnockoutMatches;
  let thirdPlaceMatch = persistedThirdPlaceMatch;
  if (isKnockoutProjected && projected) {
    knockoutMatches = projected.knockoutMatches;
    thirdPlaceMatch = projected.thirdPlaceMatch;
  } else if (isGroupsWithKnockout && projected) {
    const enriched = attachMockProjectedSources(
      persistedKnockoutMatches,
      persistedThirdPlaceMatch,
      projected
    );
    knockoutMatches = enriched.knockoutMatches;
    thirdPlaceMatch = enriched.thirdPlaceMatch;
  }

  const groupMatches = entry.matches.filter((m) => m.stageType === "GROUP");
  const allGroupMatchesCompleted =
    groupMatches.length > 0 && groupMatches.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER");
  const hasUnresolvedGroupTies = Object.values(groupStandingsMap).some((rows) =>
    rows.some((r) => r.hasUnresolvedTie)
  );
  const allKnockoutDone =
    !isKnockoutProjected &&
    knockoutMatches.length > 0 &&
    knockoutMatches.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER" || m.status === "BYE") &&
    (!thirdPlaceMatch || thirdPlaceMatch.status === "COMPLETED" || thirdPlaceMatch.status === "WALKOVER");

  const readyToPublish =
    entry.format === "ROUND_ROBIN_ONLY"
      ? allGroupMatchesCompleted && !hasUnresolvedGroupTies
      : allKnockoutDone && (!thirdPlaceMatch || !hasUnresolvedGroupTies);

  const placementPreview = computeMockPlacementsAndPreview(league, entry, groupStandingsMap).map((item) => ({
    leaguePlayerId: item.leaguePlayerId,
    displayName: item.displayName,
    partnerPlayerId: item.partnerPlayerId,
    partnerDisplayName: item.partnerDisplayName,
    placement: item.placement,
    pointsAwarded: item.pointsAwarded,
    isWalkover: item.isWalkover
  }));

  return {
    leagueId: league.id,
    leagueSlug: league.slug,
    stage: {
      id: stage.id,
      leagueId: stage.leagueId,
      seasonId: stage.seasonId,
      eventId: stage.eventId,
      createdById: stage.createdById,
      stageNumber: stage.stageNumber,
      name: stage.name,
      location: stage.location,
      startsAt: stage.startsAt,
      status: stage.status,
      mode: stage.mode,
      categoryEntries: Object.values(stage.entries).map((e) => ({
        id: e.id,
        tournamentId: e.tournamentId,
        categoryId: e.categoryId,
        status: e.status,
        pointSchemeSnapshot: e.pointSchemeSnapshot,
        resultsCount: e.results.length,
        updatedAt: e.updatedAt
      }))
    },
    category,
    canManage:
      activeE2eSignedIn && (league.ownerId === activeE2eUserId || activeE2eRole === "PLATFORM_ADMIN"),
    config: {
      entryId: entry.entryId,
      format: entry.format,
      seedingMode: entry.seedingMode,
      hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
      playersPerGroup: entry.playersPerGroup,
      advancingPerGroup: entry.advancingPerGroup,
      stageSetRules: entry.stageSetRules,
      pointSchemeSnapshot: entry.pointSchemeSnapshot,
      engineStatus: entry.engineStatus,
      publishedAt: entry.publishedAt
    },
    participants: entry.participants.map((p) => hydrateMockParticipant(league, entry.entryId, p)),
    groups: hydratedGroups,
    knockoutMatches,
    thirdPlaceMatch,
    isKnockoutProjected,
    allGroupMatchesCompleted,
    hasUnresolvedGroupTies,
    readyToPublish,
    placementPreview
  };
}

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/notifications/reset") {
    const body = await readBody(req).catch(() => ({}));
    notificationsList.length = 0;
    notificationSeq = 0;
    activeE2eUserId = typeof body.userId === "string" ? body.userId : "user_e2e_1";
    activeE2eRole = "USER";
    activeE2eSignedIn = true;
    sendJson(res, 200, { reset: true });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/notifications/seed") {
    const body = await readBody(req).catch(() => ({}));
    const items = Array.isArray(body.items) ? body.items : [body];
    const created = [];
    for (const item of items) {
      if (item && item.type === "CLUB_JOIN_REQUEST" && item.payload?.clubId && item.payload?.requesterUserId) {
        const club = clubsList.find((c) => c.id === item.payload.clubId);
        if (club) {
          const reqUserId = String(item.payload.requesterUserId);
          const existingMember = club.members.find((m) => m.userId === reqUserId);
          const now = new Date().toISOString();
          if (existingMember) {
            existingMember.status = "REQUESTED";
            existingMember.updatedAt = now;
          } else {
            club.members.push({
              id: `member_${club.members.length + 1}`,
              clubId: club.id,
              userId: reqUserId,
              role: "MEMBER",
              status: "REQUESTED",
              joinedAt: null,
              createdAt: now,
              updatedAt: now
            });
          }
        }
      }
      const n = emitMockNotification({
        userId: item.userId ?? activeE2eUserId,
        actorUserId: item.actorUserId ?? null,
        type: item.type ?? "NEW_FOLLOWER",
        actionStatus: item.actionStatus ?? "NONE",
        entityType: item.entityType ?? null,
        entityId: item.entityId ?? null,
        dedupeKey: item.dedupeKey ?? null,
        payload: item.payload ?? {}
      });
      if (n) created.push(n);
    }
    sendJson(res, 201, { items: created });
    return;
  }

  if (url.pathname === "/api/v1/notifications" || url.pathname.startsWith("/api/v1/notifications/")) {
    if (!activeE2eSignedIn) {
      sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
      return;
    }
    const subPath = url.pathname.replace(/^\/api\/v1\/notifications\/?/, "");

    if (req.method === "GET" && subPath === "") {
      const unreadOnly = url.searchParams.get("unreadOnly") === "true";
      const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? "20") || 20));
      const userItems = notificationsList
        .filter((n) => n.userId === activeE2eUserId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const unreadCount = userItems.filter((n) => n.readAt === null).length;
      const filtered = unreadOnly ? userItems.filter((n) => n.readAt === null) : userItems;
      const start = (page - 1) * limit;
      sendJson(res, 200, {
        items: filtered.slice(start, start + limit),
        unreadCount,
        page,
        limit,
        total: filtered.length
      });
      return;
    }

    if (req.method === "GET" && subPath === "unread-count") {
      const unreadCount = notificationsList.filter(
        (n) => n.userId === activeE2eUserId && n.readAt === null
      ).length;
      sendJson(res, 200, { unreadCount });
      return;
    }

    if (req.method === "POST" && subPath === "read-all") {
      const now = new Date().toISOString();
      let updatedCount = 0;
      for (const n of notificationsList) {
        if (n.userId === activeE2eUserId && n.readAt === null) {
          n.readAt = now;
          n.updatedAt = now;
          updatedCount += 1;
        }
      }
      sendJson(res, 200, { updatedCount });
      return;
    }

    const readMatch = subPath.match(/^([^/]+)\/read$/);
    if (req.method === "PATCH" && readMatch) {
      const id = decodeURIComponent(readMatch[1]);
      const item = notificationsList.find((n) => n.id === id && n.userId === activeE2eUserId);
      if (!item) {
        sendJson(res, 404, { error: { code: "NOTIFICATION_NOT_FOUND" } });
        return;
      }
      if (!item.readAt) {
        const now = new Date().toISOString();
        item.readAt = now;
        item.updatedAt = now;
      }
      sendJson(res, 200, item);
      return;
    }

    if (req.method === "DELETE" && subPath && !subPath.includes("/")) {
      const id = decodeURIComponent(subPath);
      const idx = notificationsList.findIndex((n) => n.id === id && n.userId === activeE2eUserId);
      if (idx < 0) {
        sendJson(res, 404, { error: { code: "NOTIFICATION_NOT_FOUND" } });
        return;
      }
      notificationsList.splice(idx, 1);
      sendJson(res, 200, { deleted: true });
      return;
    }
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/leagues/reset") {
    const body = await readBody(req).catch(() => ({}));
    leaguesState = createDefaultLeaguesState();
    notificationsList.length = 0;
    notificationSeq = 0;
    scoreboardFinishedBySession.clear();
    walletBalance = typeof body.walletBalance === "number" ? body.walletBalance : 1000;
    activeE2eUserId = "user_e2e_1";
    activeE2eRole = "USER";
    activeE2eSignedIn = true;
    const e2eProf = profiles.get("e2e_player");
    if (e2eProf) {
      e2eProf.autoImportTournamentResults =
        typeof body.autoImportTournamentResults === "boolean"
          ? body.autoImportTournamentResults
          : true;
      e2eProf.showClubsOnProfile =
        typeof body.showClubsOnProfile === "boolean"
          ? body.showClubsOnProfile
          : true;
    }
    sendJson(res, 200, { ok: true, walletBalance });
    return;
  }

  if (url.pathname === "/api/v1/leagues" || url.pathname.startsWith("/api/v1/leagues/")) {
    const state = getLeaguesState();
    const subPath = url.pathname.replace(/^\/api\/v1\/leagues\/?/, "");

    if (req.method === "GET" && subPath === "") {
      const nameQuery = (url.searchParams.get("name") ?? "").trim().toLowerCase();
      const filtered = state.leagues
        .filter((l) => l.visibility === "PUBLIC")
        .filter((l) => !nameQuery || l.name.toLowerCase().includes(nameQuery) || (l.description ?? "").toLowerCase().includes(nameQuery))
        .map(toMockLeagueSummary);
      sendJson(res, 200, { items: filtered, page: 1, limit: 20, total: filtered.length });
      return;
    }

    if (req.method === "GET" && subPath === "mine") {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const items = state.leagues.filter((l) => l.ownerId === activeE2eUserId).map(toMockLeagueSummary);
      sendJson(res, 200, { items });
      return;
    }

    if (req.method === "GET" && subPath === "invites/me") {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const statusFilter = url.searchParams.get("status") ?? "PENDING";
      const items = state.invites
        .filter((inv) => inv.invitedUserId === activeE2eUserId)
        .filter((inv) => statusFilter === "ALL" || inv.status === "PENDING")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((inv) => hydrateMockInvite(state, inv));
      sendJson(res, 200, { items });
      return;
    }

    const respondMatch = subPath.match(/^invites\/([^/]+)\/respond$/);
    if (req.method === "POST" && respondMatch) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const inviteId = decodeURIComponent(respondMatch[1]);
      const inv = state.invites.find((item) => item.id === inviteId);
      if (!inv) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      if (inv.invitedUserId !== activeE2eUserId) {
        sendJson(res, 403, { error: { code: "LEAGUE_FORBIDDEN" } });
        return;
      }
      const body = await readBody(req);
      const action = body.action;
      const leagueObj = state.leagues.find((l) => l.id === inv.leagueId);
      const playerObj = leagueObj?.players.find((p) => p.id === inv.leaguePlayerId);
      if (!leagueObj || !playerObj) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }

      const now = new Date().toISOString();
      if (action === "ACCEPT") {
        const dup = leagueObj.players.find(
          (p) =>
            p.id !== playerObj.id &&
            p.userId === activeE2eUserId &&
            p.linkStatus === "ACCEPTED"
        );
        if (dup) {
          const prof = findMockProfileByUserId(activeE2eUserId);
          sendJson(res, 409, {
            error: {
              code: "LEAGUE_PLAYER_USER_ALREADY_LINKED",
              details: {
                existingPlayerId: dup.id,
                existingPlayerName: dup.displayName,
                username: prof?.username ?? activeE2eUserId
              }
            }
          });
          return;
        }
        inv.status = "ACCEPTED";
        inv.respondedAt = now;
        inv.updatedAt = now;
        for (const other of state.invites) {
          if (other.id !== inv.id && other.leaguePlayerId === playerObj.id && other.status === "PENDING") {
            other.status = "CANCELLED";
            other.updatedAt = now;
          }
        }
        playerObj.userId = activeE2eUserId;
        playerObj.linkStatus = "ACCEPTED";
      } else {
        inv.status = "DECLINED";
        inv.respondedAt = now;
        inv.updatedAt = now;
        playerObj.userId = null;
        playerObj.linkStatus = "DECLINED";
      }

      resolveMockNotificationsByEntity(
        "LEAGUE_PLAYER_INVITE",
        inviteId,
        action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
        activeE2eUserId
      );

      sendJson(res, 200, {
        invite: hydrateMockInvite(state, inv),
        player: enrichMockPlayer(state, playerObj)
      });
      return;
    }

    const rankingsMatch = subPath.match(/^profiles\/([^/]+)\/rankings$/);
    if (req.method === "GET" && rankingsMatch) {
      const targetUsername = decodeURIComponent(rankingsMatch[1]).replace(/^@+/, "");
      const targetProfile = profiles.get(targetUsername);
      if (
        !targetProfile ||
        (targetProfile.status !== "ACTIVE" &&
          (!activeE2eSignedIn || targetProfile.userId !== activeE2eUserId))
      ) {
        sendJson(res, 404, { error: { code: "PROFILE_NOT_FOUND" } });
        return;
      }
      sendJson(res, 200, computeMockProfileRankings(state, targetProfile));
      return;
    }

    const linkVisibilityMatch = subPath.match(/^profiles\/me\/links\/([^/]+)$/);
    if (req.method === "PATCH" && linkVisibilityMatch) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const leaguePlayerId = decodeURIComponent(linkVisibilityMatch[1]);
      let foundPlayer = null;
      for (const lg of state.leagues) {
        const pl = lg.players.find((p) => p.id === leaguePlayerId);
        if (pl) {
          foundPlayer = pl;
          break;
        }
      }
      if (!foundPlayer || foundPlayer.userId !== activeE2eUserId) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      foundPlayer.showOnProfile = Boolean(body.showOnProfile);
      sendJson(res, 200, {
        leaguePlayerId: foundPlayer.id,
        showOnProfile: foundPlayer.showOnProfile
      });
      return;
    }

    if (req.method === "POST" && subPath === "") {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const body = await readBody(req);
      if (walletBalance < 300) {
        sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE", messageKey: "errors.wallet.insufficient_balance", details: { balance: walletBalance, required: 300 } } });
        return;
      }
      walletBalance -= 300;
      state.seq += 1;
      const now = new Date().toISOString();
      const id = `league_${state.seq}`;
      const slug = body.slug || `${normalizeLeagueName(body.name).replace(/[^a-z0-9]+/g, "-")}-${state.seq}`;
      const seasonId = `season_${state.seq}`;
      const newLeague = {
        id,
        slug,
        name: body.name,
        description: body.description ?? null,
        logoUrl: body.logoUrl ?? null,
        ownerId: activeE2eUserId,
        visibility: body.visibility ?? "PUBLIC",
        monthlyCoinCost: 300,
        billingStatus: "ACTIVE",
        lastBilledAt: now,
        billingExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
        createdAt: now,
        updatedAt: now,
        seasons: [{ id: seasonId, leagueId: id, name: body.initialSeasonName ?? "2026", isActive: true, categories: [] }],
        pointSchemes: [{ id: `ps_${state.seq}`, leagueId: id, name: "Standard", isDefault: true, rules: body.defaultPointSchemeRules ?? cloneScheme(DEFAULT_LEAGUE_SCHEME) }],
        players: [],
        stages: []
      };
      state.leagues.unshift(newLeague);
      sendJson(res, 201, toMockLeagueDetail(newLeague));
      return;
    }

    const parts = subPath.split("/").map(decodeURIComponent);
    const league = state.leagues.find((l) => l.id === parts[0] || l.slug === parts[0]);
    if (!league) {
      sendJson(res, 404, { error: { code: "LEAGUE_NOT_FOUND" } });
      return;
    }

    if (req.method === "GET" && parts.length === 1) {
      sendJson(res, 200, toMockLeagueDetail(league));
      return;
    }

    if (req.method === "PATCH" && parts.length === 1) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const body = await readBody(req);
      if (body.name !== undefined) league.name = String(body.name).trim();
      if (body.description !== undefined) league.description = body.description;
      if (body.visibility !== undefined) league.visibility = body.visibility;
      if (body.logoUrl !== undefined) league.logoUrl = body.logoUrl;
      league.updatedAt = new Date().toISOString();
      sendJson(res, 200, toMockLeagueDetail(league));
      return;
    }

    if (req.method === "DELETE" && parts.length === 1) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      state.leagues = state.leagues.filter((l) => l.id !== league.id);
      state.invites = state.invites.filter((inv) => inv.leagueId !== league.id);
      sendJson(res, 200, { deleted: true, id: league.id });
      return;
    }

    if (req.method === "GET" && parts.length === 2 && parts[1] === "standings") {
      sendJson(
        res,
        200,
        computeMockStandings(league, {
          seasonId: url.searchParams.get("seasonId") ?? undefined,
          categoryId: url.searchParams.get("categoryId") ?? undefined,
          tournamentId: url.searchParams.get("tournamentId") ?? undefined,
          search: url.searchParams.get("search") ?? undefined
        })
      );
      return;
    }

    if (req.method === "POST" && parts.length === 2 && parts[1] === "renew") {
      if (walletBalance < 300) {
        sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
        return;
      }
      walletBalance -= 300;
      league.billingStatus = "ACTIVE";
      league.lastBilledAt = new Date().toISOString();
      league.billingExpiresAt = new Date(Date.now() + 30 * 86400_000).toISOString();
      sendJson(res, 200, toMockLeagueDetail(league));
      return;
    }

    if (req.method === "POST" && parts.length === 2 && parts[1] === "seasons") {
      const body = await readBody(req);
      state.seq += 1;
      if (body.isActive) {
        league.seasons.forEach((s) => { s.isActive = false; });
      }
      const season = { id: `season_${state.seq}`, leagueId: league.id, name: body.name, isActive: Boolean(body.isActive), categories: [] };
      league.seasons.unshift(season);
      sendJson(res, 201, season);
      return;
    }

    if (req.method === "PATCH" && parts.length === 3 && parts[1] === "seasons") {
      const season = league.seasons.find((s) => s.id === parts[2]);
      if (!season) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      if (body.name !== undefined) season.name = String(body.name).trim();
      if (body.isActive === true) {
        league.seasons.forEach((s) => { s.isActive = s.id === season.id; });
      } else if (body.isActive === false) {
        season.isActive = false;
      }
      sendJson(res, 200, season);
      return;
    }

    if (req.method === "DELETE" && parts.length === 3 && parts[1] === "seasons") {
      const season = league.seasons.find((s) => s.id === parts[2]);
      if (!season) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      league.seasons = league.seasons.filter((s) => s.id !== season.id);
      league.stages = league.stages.filter((st) => st.seasonId !== season.id);
      sendJson(res, 200, { deleted: true, id: season.id });
      return;
    }

    if (req.method === "POST" && parts.length === 4 && parts[1] === "seasons" && parts[3] === "categories") {
      const season = league.seasons.find((s) => s.id === parts[2]);
      if (!season) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      state.seq += 1;
      const cat = {
        id: `cat_${state.seq}`,
        seasonId: season.id,
        code: String(body.code).toUpperCase(),
        name: body.name,
        description: body.description ?? null,
        displayOrder: body.displayOrder ?? season.categories.length + 1,
        awardsYearEndPrizes: body.awardsYearEndPrizes ?? true,
        matchFormat: body.matchFormat ?? "SINGLES"
      };
      season.categories.push(cat);
      sendJson(res, 201, cat);
      return;
    }

    if (req.method === "PATCH" && parts.length === 5 && parts[1] === "seasons" && parts[3] === "categories") {
      const season = league.seasons.find((s) => s.id === parts[2]);
      const cat = season?.categories.find((c) => c.id === parts[4]);
      if (!cat) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      if (body.code !== undefined) cat.code = String(body.code).toUpperCase();
      if (body.name !== undefined) cat.name = String(body.name).trim();
      if (body.description !== undefined) cat.description = body.description;
      if (body.displayOrder !== undefined) cat.displayOrder = body.displayOrder;
      if (body.awardsYearEndPrizes !== undefined) cat.awardsYearEndPrizes = body.awardsYearEndPrizes;
      if (body.matchFormat !== undefined) cat.matchFormat = body.matchFormat;
      sendJson(res, 200, cat);
      return;
    }

    if (req.method === "DELETE" && parts.length === 5 && parts[1] === "seasons" && parts[3] === "categories") {
      const season = league.seasons.find((s) => s.id === parts[2]);
      const cat = season?.categories.find((c) => c.id === parts[4]);
      if (!season || !cat) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      season.categories = season.categories.filter((c) => c.id !== cat.id);
      sendJson(res, 200, { deleted: true, id: cat.id });
      return;
    }

    if (req.method === "GET" && parts.length === 2 && parts[1] === "players") {
      const items = league.players.map((p) => ({
        ...enrichMockPlayer(state, p),
        potentialDuplicates: league.players
          .filter((c) => c.id !== p.id && (c.normalizedName === p.normalizedName || c.normalizedName.includes(p.normalizedName) || p.normalizedName.includes(c.normalizedName)))
          .map((c) => ({ id: c.id, displayName: c.displayName, clubName: c.clubName }))
      }));
      sendJson(res, 200, { items });
      return;
    }

    if (req.method === "POST" && parts.length === 2 && parts[1] === "players") {
      const body = await readBody(req);
      const rawUsername = typeof body.username === "string" ? body.username.trim().replace(/^@+/, "") : "";
      let targetProf = null;
      if (rawUsername) {
        targetProf = profiles.get(rawUsername) ?? null;
        if (!targetProf) {
          sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
          return;
        }
        const dup = league.players.find(
          (p) => p.userId === targetProf.userId && p.linkStatus === "ACCEPTED"
        );
        if (dup) {
          sendJson(res, 409, {
            error: {
              code: "LEAGUE_PLAYER_USER_ALREADY_LINKED",
              details: {
                existingPlayerId: dup.id,
                existingPlayerName: dup.displayName,
                username: targetProf.username
              }
            }
          });
          return;
        }
      }

      state.seq += 1;
      const player = {
        id: `lp_${state.seq}`,
        leagueId: league.id,
        displayName: body.displayName,
        normalizedName: normalizeLeagueName(body.displayName),
        clubName: body.clubName ?? null,
        affiliation: body.affiliation ?? null,
        countryCode: body.countryCode ?? null,
        userId: null,
        linkStatus: "UNLINKED",
        showOnProfile: true
      };
      league.players.push(player);

      if (targetProf) {
        state.seq += 1;
        const now = new Date().toISOString();
        const autoAccept = targetProf.autoImportTournamentResults !== false;
        const inviteId = `lpi_${state.seq}`;
        player.userId = targetProf.userId;
        player.linkStatus = autoAccept ? "ACCEPTED" : "PENDING";
        player.showOnProfile = true;
        state.invites.push({
          id: inviteId,
          leagueId: league.id,
          leaguePlayerId: player.id,
          invitedUserId: targetProf.userId,
          invitedByUserId: activeE2eUserId,
          status: autoAccept ? "ACCEPTED" : "PENDING",
          respondedAt: autoAccept ? now : null,
          createdAt: now,
          updatedAt: now
        });
        if (autoAccept) {
          if (targetProf.userId !== activeE2eUserId) {
            emitMockNotification({
              userId: targetProf.userId,
              actorUserId: activeE2eUserId,
              type: "TOURNAMENT_RESULT_LINKED",
              actionStatus: "NONE",
              entityType: "LEAGUE_PLAYER",
              entityId: player.id,
              dedupeKey: `league_linked:${player.id}:${targetProf.userId}`,
              payload: {
                leagueId: league.id,
                leagueSlug: league.slug,
                leagueName: league.name,
                leaguePlayerId: player.id,
                playerName: player.displayName
              }
            });
          }
        } else {
          emitMockNotification({
            allowSelf: true,
            userId: targetProf.userId,
            actorUserId: activeE2eUserId,
            type: "LEAGUE_PLAYER_INVITE",
            actionStatus: "PENDING",
            entityType: "LEAGUE_PLAYER_INVITE",
            entityId: inviteId,
            dedupeKey: `league_invite:${inviteId}`,
            payload: {
              inviteId,
              leagueId: league.id,
              leagueSlug: league.slug,
              leagueName: league.name,
              leaguePlayerId: player.id,
              playerName: player.displayName,
              clubName: player.clubName
            }
          });
        }
      }

      sendJson(res, 201, enrichMockPlayer(state, player));
      return;
    }

    if (req.method === "POST" && parts.length === 4 && parts[1] === "players" && parts[3] === "invite") {
      const player = league.players.find((p) => p.id === parts[2]);
      if (!player) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      const rawUsername = typeof body.username === "string" ? body.username.trim().replace(/^@+/, "") : "";
      const targetProf = profiles.get(rawUsername) ?? null;
      if (!targetProf) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const dup = league.players.find(
        (p) => p.id !== player.id && p.userId === targetProf.userId && p.linkStatus === "ACCEPTED"
      );
      if (dup) {
        sendJson(res, 409, {
          error: {
            code: "LEAGUE_PLAYER_USER_ALREADY_LINKED",
            details: {
              existingPlayerId: dup.id,
              existingPlayerName: dup.displayName,
              username: targetProf.username
            }
          }
        });
        return;
      }
      const now = new Date().toISOString();
      for (const inv of state.invites) {
        if (inv.leaguePlayerId === player.id && inv.status === "PENDING") {
          inv.status = "CANCELLED";
          inv.updatedAt = now;
          resolveMockNotificationsByEntity("LEAGUE_PLAYER_INVITE", inv.id, "EXPIRED");
        }
      }
      const autoAccept = targetProf.autoImportTournamentResults !== false;
      state.seq += 1;
      const invite = {
        id: `lpi_${state.seq}`,
        leagueId: league.id,
        leaguePlayerId: player.id,
        invitedUserId: targetProf.userId,
        invitedByUserId: activeE2eUserId,
        status: autoAccept ? "ACCEPTED" : "PENDING",
        respondedAt: autoAccept ? now : null,
        createdAt: now,
        updatedAt: now
      };
      state.invites.push(invite);
      player.userId = targetProf.userId;
      player.linkStatus = autoAccept ? "ACCEPTED" : "PENDING";
      player.showOnProfile = true;
      if (autoAccept) {
        if (targetProf.userId !== activeE2eUserId) {
          emitMockNotification({
            userId: targetProf.userId,
            actorUserId: activeE2eUserId,
            type: "TOURNAMENT_RESULT_LINKED",
            actionStatus: "NONE",
            entityType: "LEAGUE_PLAYER",
            entityId: player.id,
            dedupeKey: `league_linked:${player.id}:${targetProf.userId}`,
            payload: {
              leagueId: league.id,
              leagueSlug: league.slug,
              leagueName: league.name,
              leaguePlayerId: player.id,
              playerName: player.displayName
            }
          });
        }
      } else {
        emitMockNotification({
          allowSelf: true,
          userId: targetProf.userId,
          actorUserId: activeE2eUserId,
          type: "LEAGUE_PLAYER_INVITE",
          actionStatus: "PENDING",
          entityType: "LEAGUE_PLAYER_INVITE",
          entityId: invite.id,
          dedupeKey: `league_invite:${invite.id}`,
          payload: {
            inviteId: invite.id,
            leagueId: league.id,
            leagueSlug: league.slug,
            leagueName: league.name,
            leaguePlayerId: player.id,
            playerName: player.displayName,
            clubName: player.clubName
          }
        });
      }
      sendJson(res, 201, {
        player: enrichMockPlayer(state, player),
        invite: hydrateMockInvite(state, invite)
      });
      return;
    }

    if (req.method === "DELETE" && parts.length === 4 && parts[1] === "players" && parts[3] === "link") {
      const player = league.players.find((p) => p.id === parts[2]);
      if (!player) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const now = new Date().toISOString();
      for (const inv of state.invites) {
        if (inv.leaguePlayerId === player.id && inv.status === "PENDING") {
          inv.status = "CANCELLED";
          inv.updatedAt = now;
          resolveMockNotificationsByEntity("LEAGUE_PLAYER_INVITE", inv.id, "EXPIRED");
        }
      }
      player.userId = null;
      player.linkStatus = "UNLINKED";
      sendJson(res, 200, enrichMockPlayer(state, player));
      return;
    }

    if (req.method === "GET" && parts.length === 3 && parts[1] === "players" && parts[2] === "merge-preview") {
      const srcId = url.searchParams.get("sourcePlayerId");
      const tgtId = url.searchParams.get("targetPlayerId");
      const sourcePlayer = league.players.find((p) => p.id === srcId);
      const targetPlayer = league.players.find((p) => p.id === tgtId);
      if (!sourcePlayer || !targetPlayer) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const conflicts = [];
      let sourceResultCount = 0;
      let targetResultCount = 0;
      for (const st of league.stages) {
        for (const [catId, entry] of Object.entries(st.entries)) {
          const cat = league.seasons.flatMap((s) => s.categories).find((c) => c.id === catId);
          const srcRow = entry.results.find((r) => r.leaguePlayerId === srcId || r.partnerPlayerId === srcId);
          const tgtRow = entry.results.find((r) => r.leaguePlayerId === tgtId || r.partnerPlayerId === tgtId);
          if (srcRow) sourceResultCount += 1;
          if (tgtRow) targetResultCount += 1;
          if (srcRow && tgtRow) {
            conflicts.push({
              tournamentCategoryEntryId: entry.id,
              tournamentId: st.id,
              tournamentName: st.name,
              stageNumber: st.stageNumber,
              categoryId: catId,
              categoryName: cat?.name ?? catId,
              sourcePlacement: srcRow.placement,
              sourcePoints: srcRow.pointsAwarded,
              targetPlacement: tgtRow.placement,
              targetPoints: tgtRow.pointsAwarded,
              sourceRole: srcRow.leaguePlayerId === srcId ? "PRIMARY" : "PARTNER",
              targetRole: tgtRow.leaguePlayerId === tgtId ? "PRIMARY" : "PARTNER"
            });
          }
        }
      }
      sendJson(res, 200, {
        sourcePlayer: enrichMockPlayer(state, sourcePlayer),
        targetPlayer: enrichMockPlayer(state, targetPlayer),
        sourceResultCount,
        targetResultCount,
        conflicts
      });
      return;
    }

    if (req.method === "POST" && parts.length === 3 && parts[1] === "players" && parts[2] === "merge") {
      const body = await readBody(req);
      const { sourcePlayerId: srcId, targetPlayerId: tgtId, conflictResolution = "KEEP_HIGHER_POINTS" } = body;
      const sourcePlayer = league.players.find((p) => p.id === srcId);
      const targetPlayer = league.players.find((p) => p.id === tgtId);
      if (!targetPlayer) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      let reassignedCount = 0;
      let resolvedConflictsCount = 0;
      for (const st of league.stages) {
        for (const entry of Object.values(st.entries)) {
          const srcIdx = entry.results.findIndex((r) => r.leaguePlayerId === srcId || r.partnerPlayerId === srcId);
          if (srcIdx < 0) continue;
          const srcRow = entry.results[srcIdx];
          const tgtIdx = entry.results.findIndex((r) => r.leaguePlayerId === tgtId || r.partnerPlayerId === tgtId);
          if (tgtIdx < 0) {
            if (srcRow.leaguePlayerId === srcId) srcRow.leaguePlayerId = tgtId;
            if (srcRow.partnerPlayerId === srcId) srcRow.partnerPlayerId = tgtId;
            reassignedCount += 1;
          } else {
            resolvedConflictsCount += 1;
            const tgtRow = entry.results[tgtIdx];
            if (srcRow.id === tgtRow.id) {
              if (srcRow.leaguePlayerId === tgtId && srcRow.partnerPlayerId === srcId) srcRow.partnerPlayerId = null;
            } else if (conflictResolution === "KEEP_HIGHER_POINTS" && srcRow.pointsAwarded > tgtRow.pointsAwarded) {
              entry.results.splice(tgtIdx, 1);
              if (srcRow.leaguePlayerId === srcId) srcRow.leaguePlayerId = tgtId;
              if (srcRow.partnerPlayerId === srcId) srcRow.partnerPlayerId = tgtId;
              reassignedCount += 1;
            } else {
              entry.results.splice(srcIdx, 1);
            }
          }
        }
      }
      if (sourcePlayer && sourcePlayer.linkStatus === "ACCEPTED" && targetPlayer.linkStatus !== "ACCEPTED") {
        targetPlayer.userId = sourcePlayer.userId;
        targetPlayer.linkStatus = "ACCEPTED";
      }
      league.players = league.players.filter((p) => p.id !== srcId);
      sendJson(res, 200, { mergedIntoPlayer: enrichMockPlayer(state, targetPlayer), deletedPlayerId: srcId, reassignedCount, resolvedConflictsCount });
      return;
    }

    if (req.method === "PATCH" && parts.length === 3 && parts[1] === "players") {
      const player = league.players.find((p) => p.id === parts[2]);
      if (!player) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      if (body.displayName !== undefined) {
        player.displayName = String(body.displayName).trim();
        player.normalizedName = normalizeLeagueName(player.displayName);
      }
      if (body.clubName !== undefined) player.clubName = body.clubName;
      if (body.affiliation !== undefined) player.affiliation = body.affiliation;
      if (body.countryCode !== undefined) player.countryCode = body.countryCode;
      sendJson(res, 200, enrichMockPlayer(state, player));
      return;
    }

    if (req.method === "DELETE" && parts.length === 3 && parts[1] === "players") {
      const player = league.players.find((p) => p.id === parts[2]);
      if (!player) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      if (player.userId || player.linkStatus === "ACCEPTED") {
        sendJson(res, 409, {
          error: {
            code: "LEAGUE_PLAYER_LINKED_DELETE_FORBIDDEN",
            details: { playerId: player.id }
          }
        });
        return;
      }
      league.players = league.players.filter((p) => p.id !== player.id);
      state.invites = state.invites.filter((inv) => inv.leaguePlayerId !== player.id);
      sendJson(res, 200, { deleted: true, id: player.id });
      return;
    }

    if (req.method === "POST" && parts.length === 2 && parts[1] === "stages") {
      if (walletBalance < 100) {
        sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
        return;
      }
      const body = await readBody(req);
      walletBalance -= 100;
      state.seq += 1;
      const stage = {
        id: `stage_${state.seq}`,
        leagueId: league.id,
        seasonId: body.seasonId,
        eventId: body.eventId ?? null,
        createdById: activeE2eUserId,
        stageNumber: body.stageNumber ?? league.stages.length + 1,
        name: body.name,
        location: body.location ?? null,
        startsAt: body.startsAt,
        status: "DRAFT",
        mode: body.mode ?? "MANUAL_RESULTS",
        entries: {}
      };
      league.stages.push(stage);
      sendJson(res, 201, { ...stage, categoryEntries: [] });
      return;
    }

    if (req.method === "PATCH" && parts.length === 3 && parts[1] === "stages") {
      const stage = league.stages.find((s) => s.id === parts[2]);
      if (!stage) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      if (body.name !== undefined) stage.name = String(body.name).trim();
      if (body.stageNumber !== undefined) stage.stageNumber = body.stageNumber;
      if (body.location !== undefined) stage.location = body.location;
      if (body.startsAt !== undefined) stage.startsAt = body.startsAt;
      if (body.status !== undefined) stage.status = body.status;
      if (body.mode !== undefined) stage.mode = body.mode;
      sendJson(res, 200, {
        ...stage,
        categoryEntries: Object.values(stage.entries).map((e) => ({
          id: e.id,
          tournamentId: e.tournamentId,
          categoryId: e.categoryId,
          status: e.status,
          pointSchemeSnapshot: e.pointSchemeSnapshot,
          resultsCount: e.results.length,
          updatedAt: e.updatedAt
        }))
      });
      return;
    }

    if (req.method === "DELETE" && parts.length === 3 && parts[1] === "stages") {
      const stage = league.stages.find((s) => s.id === parts[2]);
      if (!stage) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      league.stages = league.stages.filter((s) => s.id !== stage.id);
      sendJson(res, 200, { deleted: true, id: stage.id });
      return;
    }

    if (parts.length === 6 && parts[1] === "stages" && parts[3] === "categories" && parts[5] === "results") {
      const stage = league.stages.find((s) => s.id === parts[2]);
      const catId = parts[4];
      if (!stage) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      if (req.method === "GET") {
        const entry = stage.entries[catId];
        sendJson(res, 200, {
          id: entry?.id ?? "",
          tournamentId: stage.id,
          categoryId: catId,
          status: entry?.status ?? "ACTIVE",
          pointSchemeSnapshot: entry?.pointSchemeSnapshot ?? cloneScheme(DEFAULT_LEAGUE_SCHEME),
          results: (entry?.results ?? []).map((r) => hydrateMockResult(league, r))
        });
        return;
      }
      if (req.method === "PUT") {
        const body = await readBody(req);
        state.seq += 1;
        const entryId = stage.entries[catId]?.id ?? `entry_${state.seq}`;
        const savedResults =
          body.status === "CANCELLED_NO_QUORUM"
            ? []
            : (body.results ?? []).map((r, idx) => ({
                id: `res_${state.seq}_${idx}`,
                tournamentCategoryEntryId: entryId,
                leaguePlayerId: r.leaguePlayerId,
                partnerPlayerId: r.partnerPlayerId ?? null,
                placement: r.placement,
                pointsAwarded: r.isWalkover ? 0 : (r.pointsAwarded ?? 0),
                isWalkover: Boolean(r.isWalkover)
              }));
        stage.entries[catId] = {
          id: entryId,
          tournamentId: stage.id,
          categoryId: catId,
          status: body.status ?? "ACTIVE",
          pointSchemeSnapshot: body.pointSchemeSnapshot ?? cloneScheme(DEFAULT_LEAGUE_SCHEME),
          updatedAt: new Date().toISOString(),
          results: savedResults
        };
        if (body.publishStage !== false) {
          stage.status = "COMPLETED";
        }
        sendJson(res, 200, {
          id: entryId,
          tournamentId: stage.id,
          categoryId: catId,
          status: stage.entries[catId].status,
          pointSchemeSnapshot: stage.entries[catId].pointSchemeSnapshot,
          results: savedResults.map((r) => hydrateMockResult(league, r))
        });
        return;
      }
    }

    if (parts.length >= 6 && parts[1] === "stages" && parts[3] === "categories" && parts[5] === "bracket") {
      const stage = league.stages.find((s) => s.id === parts[2]);
      const category = league.seasons.flatMap((s) => s.categories).find((c) => c.id === parts[4]);
      if (!stage || !category) {
        sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
        return;
      }
      const canManage =
        activeE2eSignedIn && (league.ownerId === activeE2eUserId || activeE2eRole === "PLATFORM_ADMIN");
      if (req.method !== "GET") {
        if (!activeE2eSignedIn) {
          sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
          return;
        }
        if (!canManage) {
          sendJson(res, 403, { error: { code: "LEAGUE_FORBIDDEN" } });
          return;
        }
      }

      const entry = getMockBracketEntry(state, league, stage, category.id, true);

      if (req.method === "GET" && parts.length === 6) {
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (req.method === "PUT" && parts.length === 7 && parts[6] === "config") {
        const body = await readBody(req);
        entry.format = body.format ?? entry.format;
        entry.seedingMode = body.seedingMode ?? entry.seedingMode;
        entry.hasThirdPlaceMatch =
          body.format === "ROUND_ROBIN_ONLY" ? false : Boolean(body.hasThirdPlaceMatch);
        entry.playersPerGroup =
          body.format === "SINGLE_ELIMINATION" ? null : (body.playersPerGroup ?? entry.playersPerGroup ?? 3);
        entry.advancingPerGroup =
          body.format === "GROUPS_AND_KNOCKOUT" ? (body.advancingPerGroup ?? entry.advancingPerGroup ?? 2) : null;
        if (body.stageSetRules) {
          entry.stageSetRules = { ...entry.stageSetRules, ...body.stageSetRules };
        }
        if (body.pointSchemeSnapshot) {
          entry.pointSchemeSnapshot = cloneScheme(body.pointSchemeSnapshot);
        }
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (req.method === "PUT" && parts.length === 7 && parts[6] === "participants") {
        const body = await readBody(req);
        entry.participants = (body.participants ?? []).map((p) => {
          state.seq += 1;
          return {
            id: `tpart_${state.seq}`,
            leaguePlayerId: p.leaguePlayerId,
            partnerPlayerId: p.partnerPlayerId ?? null,
            seedNumber: p.seedNumber ?? null,
            groupId: null,
            manualTiebreakOrder: null,
            finalPlacement: null
          };
        });
        entry.groups = [];
        entry.matches = [];
        entry.engineStatus = "SETUP";
        entry.publishedAt = null;
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (req.method === "POST" && parts.length === 7 && parts[6] === "generate") {
        const body = await readBody(req).catch(() => ({}));
        if (!entry.format || entry.participants.length < 2) {
          sendJson(res, 400, { error: { code: "LEAGUE_VALIDATION_ERROR" } });
          return;
        }
        if (body?.onlyIfNoGamesRecorded) {
          const hasRecordedGames = entry.matches.some(
            (m) =>
              m.status === "COMPLETED" ||
              m.status === "WALKOVER" ||
              m.status === "IN_PROGRESS" ||
              (Array.isArray(m.setScores) && m.setScores.length > 0)
          );
          if (hasRecordedGames) {
            sendJson(res, 400, {
              error: {
                code: "LEAGUE_VALIDATION_ERROR",
                details: { message: "Cannot regenerate groups after match results have been recorded." }
              }
            });
            return;
          }
        }
        entry.groups = [];
        entry.matches = [];
        entry.publishedAt = null;
        for (const p of entry.participants) {
          p.groupId = null;
          p.manualTiebreakOrder = null;
          p.finalPlacement = null;
        }

        const sorted = entry.participants
          .slice()
          .sort((a, b) => (a.seedNumber ?? 999) - (b.seedNumber ?? 999));

        if (entry.format === "SINGLE_ELIMINATION") {
          let size = 2;
          while (size < sorted.length) size *= 2;
          const seedOrder = (n) => {
            let order = [1, 2];
            while (order.length < n) {
              const sum = order.length * 2 + 1;
              const next = [];
              for (const s of order) {
                next.push(s, sum - s);
              }
              order = next;
            }
            return order;
          };
          const slots = seedOrder(size).map((seedIdx) => sorted[seedIdx - 1]?.id ?? null);
          entry.matches = buildMockKnockoutMatches(state, entry, slots);
          entry.engineStatus = "KNOCKOUT_IN_PROGRESS";
        } else {
          const ppg = entry.playersPerGroup || 3;
          let groupCount = Math.max(1, Math.ceil(sorted.length / ppg));
          while (groupCount > 1 && sorted.length / groupCount < 2) {
            groupCount -= 1;
          }
          const baseSize = Math.floor(sorted.length / groupCount);
          const largerCount = sorted.length % groupCount;
          const smallerCount = groupCount - largerCount;
          const targetCapacities = Array.from({ length: groupCount }, (_, idx) =>
            idx < smallerCount ? baseSize : baseSize + 1
          );
          const createdGroups = [];
          for (let i = 0; i < groupCount; i += 1) {
            state.seq += 1;
            createdGroups.push({
              id: `tgrp_${state.seq}`,
              name: `Group ${String.fromCharCode(65 + i)}`,
              displayOrder: i + 1,
              members: []
            });
          }
          const snakeSlots = [];
          const slotCounts = new Array(groupCount).fill(0);
          let cycle = 0;
          while (snakeSlots.length < sorted.length) {
            const forward = entry.seedingMode !== "SEEDED_SNAKE" || cycle % 2 === 0;
            for (let step = 0; step < groupCount; step += 1) {
              const g = forward ? step : groupCount - 1 - step;
              if (slotCounts[g] < targetCapacities[g]) {
                slotCounts[g] += 1;
                snakeSlots.push(g);
              }
            }
            cycle += 1;
          }
          sorted.forEach((p, idx) => {
            const gIdx = snakeSlots[idx];
            p.groupId = createdGroups[gIdx].id;
            createdGroups[gIdx].members.push(p);
          });
          entry.groups = createdGroups.map(({ id, name, displayOrder }) => ({ id, name, displayOrder }));

          const groupBestOf = resolveMockBestOf(entry.stageSetRules, "GROUP", 1, 1);
          for (const g of createdGroups) {
            const ids = g.members.map((m) => m.id);
            if (ids.length % 2 === 1) ids.push(null);
            const n = ids.length;
            let order = 1;
            for (let r = 1; r <= n - 1; r += 1) {
              for (let i = 0; i < n / 2; i += 1) {
                const a = ids[i];
                const b = ids[n - 1 - i];
                if (a && b) {
                  state.seq += 1;
                  entry.matches.push({
                    id: `tmatch_${state.seq}`,
                    stageType: "GROUP",
                    roundNumber: r,
                    matchOrder: order++,
                    groupId: g.id,
                    player1Id: a,
                    player2Id: b,
                    winnerId: null,
                    bestOfSets: groupBestOf,
                    player1SetsWon: 0,
                    player2SetsWon: 0,
                    setScores: [],
                    status: "PENDING",
                    nextMatchId: null,
                    nextMatchSlot: null,
                    loserNextMatchId: null,
                    loserNextMatchSlot: null,
                    scoreboardSessionId: null
                  });
                }
              }
              const fixed = ids[0];
              const rest = [ids[n - 1], ...ids.slice(1, n - 1)];
              ids.splice(0, n, fixed, ...rest);
            }
          }
          entry.engineStatus = "GROUPS_IN_PROGRESS";
        }
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (req.method === "POST" && parts.length === 7 && parts[6] === "advance-knockout") {
        const advPerGroup = entry.advancingPerGroup ?? 2;
        const sortedGroups = entry.groups.slice().sort((a, b) => a.displayOrder - b.displayOrder);
        const perGroupQualifiers = sortedGroups.map((g) => {
          const gParts = entry.participants.filter((p) => p.groupId === g.id);
          const gMatches = entry.matches.filter((m) => m.stageType === "GROUP" && m.groupId === g.id);
          return computeMockGroupStandings(league, entry.entryId, gParts, gMatches, advPerGroup).slice(
            0,
            advPerGroup
          );
        });
        const pairs = [];
        if (perGroupQualifiers.length === 1) {
          const q = perGroupQualifiers[0].map((r) => r.participantId);
          for (let i = 0; i < Math.floor(q.length / 2); i += 1) {
            pairs.push(q[i], q[q.length - 1 - i]);
          }
        } else {
          for (let g = 0; g < perGroupQualifiers.length; g += 2) {
            const gA = perGroupQualifiers[g] ?? [];
            const gB = perGroupQualifiers[g + 1] ?? [];
            if (gB.length >= 2 && gA.length >= 2) {
              pairs.push(gA[0].participantId, gB[1].participantId);
              pairs.push(gB[0].participantId, gA[1].participantId);
            } else {
              for (const r of gA) pairs.push(r.participantId);
              for (const r of gB) pairs.push(r.participantId);
            }
          }
        }
        let size = 2;
        while (size < pairs.length) size *= 2;
        while (pairs.length < size) pairs.push(null);

        entry.matches = entry.matches.filter((m) => m.stageType === "GROUP");
        entry.matches.push(...buildMockKnockoutMatches(state, entry, pairs));
        entry.engineStatus = "KNOCKOUT_IN_PROGRESS";
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (
        req.method === "PATCH" &&
        parts.length === 9 &&
        parts[6] === "groups" &&
        parts[8] === "tiebreak"
      ) {
        const groupId = parts[7];
        const body = await readBody(req);
        const ids = body.orderedParticipantIds ?? [];
        ids.forEach((pid, idx) => {
          const part = entry.participants.find((p) => p.id === pid && p.groupId === groupId);
          if (part) part.manualTiebreakOrder = idx + 1;
        });
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      const applyMockScoreUpdate = (match, updatePayload) => {
        const nextStatus = updatePayload.status;
        const setScores =
          updatePayload.setScores !== undefined
            ? Array.isArray(updatePayload.setScores)
              ? updatePayload.setScores
              : []
            : nextStatus === "IN_PROGRESS"
              ? (match.setScores ?? [])
              : [];
        let p1Sets =
          updatePayload.player1SetsWon ??
          (nextStatus === "IN_PROGRESS" ? (match.player1SetsWon ?? 0) : 0);
        let p2Sets =
          updatePayload.player2SetsWon ??
          (nextStatus === "IN_PROGRESS" ? (match.player2SetsWon ?? 0) : 0);
        if (setScores.length > 0) {
          p1Sets = setScores.filter((s) => s.p1 > s.p2).length;
          p2Sets = setScores.filter((s) => s.p2 > s.p1).length;
        }
        let nextWinnerId = updatePayload.winnerId ?? null;
        if (nextStatus === "COMPLETED" && !nextWinnerId) {
          nextWinnerId = p1Sets > p2Sets ? match.player1Id : match.player2Id;
        }
        if (match.stageType === "KNOCKOUT" && match.winnerId !== nextWinnerId) {
          const downstream = collectMockDownstreamMatchIds(entry.matches, match.id);
          if (downstream.startedMatchIds.length > 0 && !updatePayload.resetDownstream) {
            return { conflictIds: downstream.startedMatchIds };
          }
          const byId = new Map(entry.matches.map((m) => [m.id, m]));
          for (const did of downstream.affectedMatchIds) {
            const dm = byId.get(did);
            if (!dm) continue;
            dm.status = "PENDING";
            dm.winnerId = null;
            dm.player1SetsWon = 0;
            dm.player2SetsWon = 0;
            dm.setScores = [];
            dm.scoreboardSessionId = null;
            if (dm.id !== match.nextMatchId && dm.id !== match.loserNextMatchId) {
              dm.player1Id = null;
              dm.player2Id = null;
            }
          }
        }
        match.status = nextStatus;
        match.winnerId = nextWinnerId;
        match.player1SetsWon = p1Sets;
        match.player2SetsWon = p2Sets;
        match.setScores = setScores;
        if (updatePayload.tableNumber !== undefined) {
          match.tableNumber = updatePayload.tableNumber ? String(updatePayload.tableNumber).trim() || null : null;
        }
        if (updatePayload.matchTime !== undefined) {
          match.matchTime = updatePayload.matchTime ? String(updatePayload.matchTime).trim() || null : null;
        }
        if (match.stageType === "KNOCKOUT") {
          const byId = new Map(entry.matches.map((m) => [m.id, m]));
          if (match.nextMatchId && byId.has(match.nextMatchId)) {
            const nm = byId.get(match.nextMatchId);
            if (match.nextMatchSlot === 1) nm.player1Id = nextWinnerId;
            else nm.player2Id = nextWinnerId;
          }
          if (match.loserNextMatchId && byId.has(match.loserNextMatchId)) {
            const lm = byId.get(match.loserNextMatchId);
            const loserId =
              nextWinnerId && match.player1Id && match.player2Id
                ? (nextWinnerId === match.player1Id ? match.player2Id : match.player1Id)
                : null;
            if (match.loserNextMatchSlot === 1) lm.player1Id = loserId;
            else lm.player2Id = loserId;
          }
        }
        const ko = entry.matches.filter((m) => m.stageType !== "GROUP");
        const grp = entry.matches.filter((m) => m.stageType === "GROUP");
        if (
          (ko.length > 0 && ko.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER" || m.status === "BYE")) ||
          (entry.format === "ROUND_ROBIN_ONLY" && grp.length > 0 && grp.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER"))
        ) {
          entry.engineStatus = "COMPLETED";
        }
        return { conflictIds: null };
      };

      if (req.method === "PATCH" && parts.length === 8 && parts[6] === "matches") {
        const match = entry.matches.find((m) => m.id === parts[7]);
        if (!match) {
          sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
          return;
        }
        const body = await readBody(req);
        const resUpdate = applyMockScoreUpdate(match, body);
        if (resUpdate.conflictIds) {
          sendJson(res, 409, {
            error: {
              code: "BRACKET_DOWNSTREAM_MATCH_STARTED",
              details: { affectedMatchIds: resUpdate.conflictIds }
            }
          });
          return;
        }
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (
        req.method === "POST" &&
        parts.length === 9 &&
        parts[6] === "matches" &&
        parts[8] === "scoreboard"
      ) {
        const match = entry.matches.find((m) => m.id === parts[7]);
        if (!match) {
          sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
          return;
        }
        const body = await readBody(req);
        match.scoreboardSessionId = body.scoreboardSessionId;
        if (match.status === "PENDING") {
          match.status = "IN_PROGRESS";
        }
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (
        req.method === "POST" &&
        parts.length === 9 &&
        parts[6] === "matches" &&
        parts[8] === "sync-scoreboard"
      ) {
        const match = entry.matches.find((m) => m.id === parts[7]);
        if (!match || !match.scoreboardSessionId) {
          sendJson(res, 404, { error: { code: "LEAGUE_RESOURCE_NOT_FOUND" } });
          return;
        }
        const finished = scoreboardFinishedBySession.get(match.scoreboardSessionId);
        if (!finished || !Array.isArray(finished.games) || finished.games.length === 0) {
          sendJson(res, 409, { error: { code: "SCOREBOARD_MATCH_NOT_FINISHED" } });
          return;
        }
        const body = await readBody(req).catch(() => ({}));
        const setScores = finished.games.map((g) => ({
          p1: g.team1Points ?? g.pointsA ?? 0,
          p2: g.team2Points ?? g.pointsB ?? 0
        }));
        const resUpdate = applyMockScoreUpdate(match, {
          status: "COMPLETED",
          setScores,
          resetDownstream: Boolean(body?.resetDownstream)
        });
        if (resUpdate.conflictIds) {
          sendJson(res, 409, {
            error: {
              code: "BRACKET_DOWNSTREAM_MATCH_STARTED",
              details: { affectedMatchIds: resUpdate.conflictIds }
            }
          });
          return;
        }
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }

      if (req.method === "POST" && parts.length === 7 && parts[6] === "publish") {
        const hydrated = hydrateMockBracketResponse(league, stage, category, entry);
        const now = new Date().toISOString();
        const savedResults = hydrated.placementPreview.map((item, idx) => ({
          id: `res_${++state.seq}_${idx}`,
          tournamentCategoryEntryId: entry.entryId,
          leaguePlayerId: item.leaguePlayerId,
          partnerPlayerId: item.partnerPlayerId ?? null,
          placement: item.placement,
          pointsAwarded: item.pointsAwarded,
          isWalkover: Boolean(item.isWalkover)
        }));
        entry.participants.forEach((p) => {
          const found = hydrated.placementPreview.find((item) => item.leaguePlayerId === p.leaguePlayerId);
          if (found) p.finalPlacement = found.placement;
        });
        stage.entries[category.id] = {
          id: entry.entryId,
          tournamentId: stage.id,
          categoryId: category.id,
          status: "ACTIVE",
          pointSchemeSnapshot: cloneScheme(entry.pointSchemeSnapshot),
          updatedAt: now,
          results: savedResults
        };
        stage.status = "COMPLETED";
        entry.publishedAt = now;
        entry.engineStatus = "COMPLETED";
        sendJson(res, 200, hydrateMockBracketResponse(league, stage, category, entry));
        return;
      }
    }
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/tournaments/reset") {
    const body = await readBody(req).catch(() => ({}));
    standaloneTournamentsState = createDefaultStandaloneTournamentsState();
    scoreboardFinishedBySession.clear();
    walletBalance = typeof body.walletBalance === "number" ? body.walletBalance : 1000;
    activeE2eUserId = "user_e2e_1";
    activeE2eRole = "USER";
    activeE2eSignedIn = true;
    const e2eProf = profiles.get("e2e_player");
    if (e2eProf) {
      e2eProf.autoImportTournamentResults =
        typeof body.autoImportTournamentResults === "boolean"
          ? body.autoImportTournamentResults
          : true;
      e2eProf.showClubsOnProfile =
        typeof body.showClubsOnProfile === "boolean"
          ? body.showClubsOnProfile
          : true;
    }
    sendJson(res, 200, { ok: true, walletBalance });
    return;
  }

  if (url.pathname === "/api/v1/tournaments" || url.pathname.startsWith("/api/v1/tournaments/")) {
    const stState = getStandaloneTournamentsState();
    const subPath = url.pathname.replace(/^\/api\/v1\/tournaments\/?/, "");

    if (req.method === "GET" && subPath === "") {
      const nameQuery = (url.searchParams.get("name") ?? "").trim().toLowerCase();
      const statusFilter = (url.searchParams.get("status") ?? "").trim().toUpperCase();
      const filtered = stState.tournaments
        .filter(
          (t) =>
            t.visibility === "PUBLIC" &&
            t.status !== "DRAFT" &&
            t.status !== "ARCHIVED"
        )
        .filter((t) => !statusFilter || t.status === statusFilter)
        .filter(
          (t) =>
            !nameQuery ||
            t.name.toLowerCase().includes(nameQuery) ||
            (t.location ?? "").toLowerCase().includes(nameQuery) ||
            (t.description ?? "").toLowerCase().includes(nameQuery)
        )
        .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
        .map(toMockStandaloneSummary);
      sendJson(res, 200, { items: filtered, page: 1, limit: 20, total: filtered.length });
      return;
    }

    if (req.method === "GET" && subPath === "mine") {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const items = stState.tournaments
        .filter((t) => t.createdById === activeE2eUserId)
        .map(toMockStandaloneSummary);
      sendJson(res, 200, { items });
      return;
    }

    const stProfileResultsMatch = subPath.match(/^profiles\/([^/]+)\/results$/);
    if (req.method === "GET" && stProfileResultsMatch) {
      const targetUsername = decodeURIComponent(stProfileResultsMatch[1]).replace(/^@+/, "");
      const targetProfile = profiles.get(targetUsername);
      if (
        !targetProfile ||
        (targetProfile.status !== "ACTIVE" &&
          (!activeE2eSignedIn || targetProfile.userId !== activeE2eUserId))
      ) {
        sendJson(res, 404, { error: { code: "PROFILE_NOT_FOUND" } });
        return;
      }
      const isOwner = activeE2eSignedIn && activeE2eUserId === targetProfile.userId;
      const items = [];
      for (const tr of stState.tournaments) {
        const canViewPrivate =
          tr.visibility === "PUBLIC" ||
          activeE2eRole === "PLATFORM_ADMIN" ||
          (activeE2eSignedIn &&
            (activeE2eUserId === targetProfile.userId ||
              activeE2eUserId === tr.createdById));
        if (!canViewPrivate) continue;
        for (const cat of tr.categories) {
          for (const part of cat.participants) {
            const matchesPrimary =
              part.userId === targetProfile.userId && part.linkStatus === "ACCEPTED";
            const matchesPartner =
              part.partnerUserId === targetProfile.userId &&
              part.partnerLinkStatus === "ACCEPTED";
            if (!matchesPrimary && !matchesPartner) continue;
            const showOnProfile = matchesPrimary
              ? part.showOnProfile !== false
              : part.partnerShowOnProfile !== false;
            if (!showOnProfile && !isOwner) continue;
            items.push({
              participantId: part.id,
              tournamentId: tr.id,
              tournamentName: tr.name,
              location: tr.location ?? null,
              startsAt: tr.startsAt,
              tournamentStatus: tr.status,
              categoryId: cat.id,
              categoryName: cat.name,
              categoryCode: cat.code,
              matchFormat: cat.matchFormat,
              playerDisplayName: matchesPrimary
                ? part.displayName
                : part.partnerDisplayName ?? part.displayName,
              partnerDisplayName: matchesPrimary
                ? part.partnerDisplayName ?? null
                : part.displayName,
              finalPlacement: part.finalPlacement ?? null,
              engineStatus: cat.engineStatus,
              showOnProfile
            });
          }
        }
      }
      sendJson(res, 200, {
        username: targetProfile.username,
        canManageVisibility: isOwner,
        items
      });
      return;
    }

    const stResultToggleMatch = subPath.match(/^profiles\/me\/results\/([^/]+)$/);
    if (req.method === "PATCH" && stResultToggleMatch) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const participantId = decodeURIComponent(stResultToggleMatch[1]);
      let foundPart = null;
      let isPrimary = false;
      for (const tr of stState.tournaments) {
        for (const cat of tr.categories) {
          const part = cat.participants.find(
            (p) =>
              p.id === participantId &&
              (p.userId === activeE2eUserId || p.partnerUserId === activeE2eUserId)
          );
          if (part) {
            foundPart = part;
            isPrimary = part.userId === activeE2eUserId;
            break;
          }
        }
        if (foundPart) break;
      }
      if (!foundPart) {
        sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      const showOnProfile = Boolean(body.showOnProfile);
      if (isPrimary) {
        foundPart.showOnProfile = showOnProfile;
      } else {
        foundPart.partnerShowOnProfile = showOnProfile;
      }
      sendJson(res, 200, { participantId: foundPart.id, showOnProfile });
      return;
    }

    const stResultRespondMatch = subPath.match(/^profiles\/me\/results\/([^/]+)\/respond$/);
    if (req.method === "POST" && stResultRespondMatch) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const participantId = decodeURIComponent(stResultRespondMatch[1]);
      const body = await readBody(req);
      const action = body.action === "DECLINE" ? "DECLINE" : "ACCEPT";
      let foundPart = null;
      let isPrimary = false;
      for (const tr of stState.tournaments) {
        for (const cat of tr.categories) {
          const part = cat.participants.find(
            (p) =>
              p.id === participantId &&
              (p.userId === activeE2eUserId || p.partnerUserId === activeE2eUserId)
          );
          if (part) {
            foundPart = part;
            isPrimary = part.userId === activeE2eUserId;
            break;
          }
        }
        if (foundPart) break;
      }
      if (!foundPart) {
        sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
        return;
      }
      if (isPrimary) {
        foundPart.linkStatus = action === "ACCEPT" ? "ACCEPTED" : "DECLINED";
        if (action === "DECLINE") foundPart.userId = null;
      } else {
        foundPart.partnerLinkStatus = action === "ACCEPT" ? "ACCEPTED" : "DECLINED";
        if (action === "DECLINE") foundPart.partnerUserId = null;
      }
      resolveMockNotificationsByEntity(
        "TOURNAMENT_PARTICIPANT",
        participantId,
        action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
        activeE2eUserId
      );
      sendJson(res, 200, {
        participantId: foundPart.id,
        linkStatus: action === "ACCEPT" ? "ACCEPTED" : "DECLINED"
      });
      return;
    }

    if (req.method === "POST" && subPath === "") {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      const body = await readBody(req);
      if (walletBalance < 150) {
        sendJson(res, 402, {
          error: {
            code: "INSUFFICIENT_BALANCE",
            messageKey: "errors.wallet.insufficient_balance",
            details: { balance: walletBalance, required: 150 }
          }
        });
        return;
      }
      walletBalance -= 150;
      stState.seq += 1;
      const now = new Date().toISOString();
      const tid = `st_${stState.seq}`;
      const catId = `st_cat_${stState.seq}`;
      const created = {
        id: tid,
        name: String(body.name ?? "Tournament").trim(),
        description: body.description ?? null,
        location: body.location ?? null,
        startsAt: body.startsAt ?? now,
        endsAt: body.endsAt ?? null,
        imageUrl: body.imageUrl ?? null,
        status: "DRAFT",
        mode: "MANAGED_BRACKET",
        visibility: body.visibility ?? "PUBLIC",
        createdById: activeE2eUserId,
        createdAt: now,
        updatedAt: now,
        categories: [
          {
            id: catId,
            entryId: catId,
            tournamentId: tid,
            code: String(body.initialCategoryCode ?? "OPEN").toUpperCase(),
            name: String(body.initialCategoryName ?? "Open Singles").trim(),
            matchFormat: body.initialMatchFormat ?? "SINGLES",
            displayOrder: 0,
            format: null,
            seedingMode: "SEEDED_SNAKE",
            hasThirdPlaceMatch: false,
            playersPerGroup: 3,
            advancingPerGroup: 2,
            stageSetRules: {
              defaultBestOf: 5,
              groupStage: 3,
              knockout: 5,
              semifinal: 5,
              final: 5,
              thirdPlace: 5
            },
            pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
            engineStatus: "SETUP",
            publishedAt: null,
            updatedAt: now,
            participants: [],
            groups: [],
            matches: []
          }
        ]
      };
      stState.tournaments.unshift(created);
      sendJson(res, 201, toMockStandaloneDetail(created));
      return;
    }

    const parts = subPath.split("/").map(decodeURIComponent);
    const tournament = stState.tournaments.find((t) => t.id === parts[0]);
    if (!tournament) {
      sendJson(res, 404, { error: { code: "TOURNAMENT_NOT_FOUND" } });
      return;
    }

    if (req.method === "GET" && parts.length === 1) {
      sendJson(res, 200, toMockStandaloneDetail(tournament));
      return;
    }

    const canManageStandalone =
      activeE2eSignedIn &&
      (tournament.createdById === activeE2eUserId || activeE2eRole === "PLATFORM_ADMIN");

    if (req.method === "PATCH" && parts.length === 1) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      if (!canManageStandalone) {
        sendJson(res, 403, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }
      const body = await readBody(req);
      if (body.startsAt !== undefined) {
        const nextMs = Date.parse(String(body.startsAt));
        const prevMs = Date.parse(String(tournament.startsAt));
        if (nextMs !== prevMs) {
          const hasStartedCat = tournament.categories.some(
            (c) => c.engineStatus === "COMPLETED" || Boolean(c.publishedAt)
          );
          if (
            hasStartedCat ||
            tournament.status === "COMPLETED" ||
            tournament.status === "CANCELLED"
          ) {
            sendJson(res, 400, {
              error: {
                code: "TOURNAMENT_VALIDATION_ERROR",
                details: {
                  reasonCode: "STARTS_AT_LOCKED",
                  message:
                    "Tournament start date cannot be changed after brackets have started or completed."
                }
              }
            });
            return;
          }
        }
        tournament.startsAt = body.startsAt;
      }
      if (body.name !== undefined) tournament.name = String(body.name).trim();
      if (body.description !== undefined) tournament.description = body.description;
      if (body.location !== undefined) tournament.location = body.location;
      if (body.status !== undefined) tournament.status = body.status;
      if (body.visibility !== undefined) tournament.visibility = body.visibility;
      if (body.endsAt !== undefined) tournament.endsAt = body.endsAt;
      if (body.imageUrl !== undefined) tournament.imageUrl = body.imageUrl;
      tournament.updatedAt = new Date().toISOString();
      sendJson(res, 200, toMockStandaloneDetail(tournament));
      return;
    }

    if (req.method === "DELETE" && parts.length === 1) {
      if (!activeE2eSignedIn) {
        sendJson(res, 401, { error: { code: "AUTHENTICATION_REQUIRED" } });
        return;
      }
      if (!canManageStandalone) {
        sendJson(res, 403, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }
      stState.tournaments = stState.tournaments.filter((t) => t.id !== tournament.id);
      sendJson(res, 200, { deleted: true, id: tournament.id });
      return;
    }

    if (req.method === "POST" && parts.length === 2 && parts[1] === "categories") {
      if (!canManageStandalone) {
        sendJson(res, activeE2eSignedIn ? 403 : 401, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }
      if (tournament.status === "COMPLETED" || tournament.status === "CANCELLED") {
        sendJson(res, 400, {
          error: {
            code: "TOURNAMENT_VALIDATION_ERROR",
            details: {
              reasonCode: "TOURNAMENT_CLOSED",
              message: "Cannot add categories to a completed or cancelled tournament."
            }
          }
        });
        return;
      }
      const windowMs = 7 * 24 * 60 * 60 * 1000;
      if (Date.now() > Date.parse(String(tournament.startsAt)) + windowMs) {
        sendJson(res, 400, {
          error: {
            code: "TOURNAMENT_VALIDATION_ERROR",
            details: {
              reasonCode: "EVENT_WINDOW_EXPIRED",
              message: "The category registration window for this tournament has expired."
            }
          }
        });
        return;
      }
      const body = await readBody(req);
      const code = String(body.code ?? "OPEN").toUpperCase();
      if (tournament.categories.some((c) => c.code.toUpperCase() === code)) {
        sendJson(res, 400, {
          error: {
            code: "TOURNAMENT_VALIDATION_ERROR",
            details: { message: "Category code already exists in this tournament." }
          }
        });
        return;
      }
      if (tournament.categories.length >= 3) {
        if (walletBalance < 25) {
          sendJson(res, 409, {
            error: {
              code: "INSUFFICIENT_BALANCE",
              details: { balance: walletBalance, required: 25 }
            }
          });
          return;
        }
        walletBalance -= 25;
      }
      stState.seq += 1;
      const now = new Date().toISOString();
      const catId = `st_cat_${stState.seq}`;
      const createdCat = {
        id: catId,
        entryId: catId,
        tournamentId: tournament.id,
        code,
        name: String(body.name ?? "Category").trim(),
        matchFormat: body.matchFormat ?? "SINGLES",
        displayOrder: body.displayOrder ?? tournament.categories.length,
        format: null,
        seedingMode: "SEEDED_SNAKE",
        hasThirdPlaceMatch: false,
        playersPerGroup: 3,
        advancingPerGroup: 2,
        stageSetRules: {
          defaultBestOf: 5,
          groupStage: 3,
          knockout: 5,
          semifinal: 5,
          final: 5,
          thirdPlace: 5
        },
        pointSchemeSnapshot: cloneScheme(DEFAULT_LEAGUE_SCHEME),
        engineStatus: "SETUP",
        publishedAt: null,
        updatedAt: now,
        participants: [],
        groups: [],
        matches: []
      };
      tournament.categories.push(createdCat);
      sendJson(res, 201, toMockStandaloneCategory(createdCat));
      return;
    }

    if (req.method === "PATCH" && parts.length === 3 && parts[1] === "categories") {
      if (!canManageStandalone) {
        sendJson(res, activeE2eSignedIn ? 403 : 401, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }
      const cat = tournament.categories.find((c) => c.id === parts[2]);
      if (!cat) {
        sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      if (body.name !== undefined) cat.name = String(body.name).trim();
      if (body.code !== undefined) cat.code = String(body.code).toUpperCase();
      if (body.matchFormat !== undefined) cat.matchFormat = body.matchFormat;
      if (body.displayOrder !== undefined) cat.displayOrder = body.displayOrder;
      cat.updatedAt = new Date().toISOString();
      sendJson(res, 200, toMockStandaloneCategory(cat));
      return;
    }

    if (req.method === "DELETE" && parts.length === 3 && parts[1] === "categories") {
      if (!canManageStandalone) {
        sendJson(res, activeE2eSignedIn ? 403 : 401, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }
      if (tournament.categories.length <= 1) {
        sendJson(res, 409, {
          error: {
            code: "TOURNAMENT_LAST_CATEGORY_FORBIDDEN",
            details: { message: "At least one category is required." }
          }
        });
        return;
      }
      const targetCat = tournament.categories.find((c) => c.id === parts[2]);
      if (
        targetCat &&
        (targetCat.engineStatus !== "SETUP" || Boolean(targetCat.publishedAt))
      ) {
        sendJson(res, 400, {
          error: {
            code: "TOURNAMENT_VALIDATION_ERROR",
            details: {
              reasonCode: "CATEGORY_ALREADY_STARTED",
              message: "Cannot delete a category after its draw has started or completed."
            }
          }
        });
        return;
      }
      tournament.categories = tournament.categories.filter((c) => c.id !== parts[2]);
      sendJson(res, 200, { deleted: true, id: parts[2] });
      return;
    }

    if (parts.length === 5 && parts[1] === "categories" && parts[3] === "participants" && req.method === "PATCH") {
      if (!canManageStandalone) {
        sendJson(res, activeE2eSignedIn ? 403 : 401, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }
      const category = tournament.categories.find((c) => c.id === parts[2]);
      if (!category) {
        sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
        return;
      }
      const participant = category.participants.find((p) => p.id === parts[4]);
      if (!participant) {
        sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      if (body.displayName !== undefined) participant.displayName = String(body.displayName).trim();
      if (body.clubName !== undefined) participant.clubName = body.clubName ? String(body.clubName).trim() : null;
      if (body.username !== undefined) {
        const clean = body.username ? String(body.username).trim().replace(/^@+/, "") : null;
        participant.linkedUsername = clean;
      }
      if (body.partnerDisplayName !== undefined) {
        participant.partnerDisplayName = body.partnerDisplayName ? String(body.partnerDisplayName).trim() : null;
      }
      if (body.partnerClubName !== undefined) {
        participant.partnerClubName = body.partnerClubName ? String(body.partnerClubName).trim() : null;
      }
      if (body.partnerUsername !== undefined) {
        const cleanP = body.partnerUsername ? String(body.partnerUsername).trim().replace(/^@+/, "") : null;
        participant.partnerLinkedUsername = cleanP;
      }
      sendJson(res, 200, { ok: true, id: participant.id });
      return;
    }

    if (parts.length >= 4 && parts[1] === "categories" && parts[3] === "bracket") {
      const category = tournament.categories.find((c) => c.id === parts[2]);
      if (!category) {
        sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
        return;
      }
      category.entryId = category.id;
      if (req.method !== "GET" && !canManageStandalone) {
        sendJson(res, activeE2eSignedIn ? 403 : 401, { error: { code: "TOURNAMENT_FORBIDDEN" } });
        return;
      }

      const buildStandaloneBracketPayload = () => {
        const virtualLeague = createVirtualLeagueForStandalone(category);
        const advancingCount =
          category.format === "GROUPS_AND_KNOCKOUT" ? (category.advancingPerGroup ?? 2) : 0;
        const groupStandingsMap = {};
        const hydratedGroups = category.groups
          .slice()
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((g) => {
            const gParts = category.participants.filter((p) => p.groupId === g.id);
            const gMatches = category.matches.filter(
              (m) => m.stageType === "GROUP" && m.groupId === g.id
            );
            const standings = computeMockGroupStandings(
              virtualLeague,
              category.id,
              gParts,
              gMatches,
              advancingCount
            );
            groupStandingsMap[g.id] = standings;
            return {
              id: g.id,
              tournamentCategoryEntryId: category.id,
              name: g.name,
              displayOrder: g.displayOrder,
              participants: gParts.map((p) => hydrateMockParticipant(virtualLeague, category.id, p)),
              matches: gMatches.map((m) => hydrateMockMatch(virtualLeague, category, m)),
              standings
            };
          });
        const persistedKnockoutMatches = category.matches
          .filter((m) => m.stageType === "KNOCKOUT")
          .sort((a, b) => a.roundNumber - b.roundNumber || a.matchOrder - b.matchOrder)
          .map((m) => hydrateMockMatch(virtualLeague, category, m));
        const thirdRaw = category.matches.find((m) => m.stageType === "THIRD_PLACE") ?? null;
        const persistedThirdPlaceMatch = thirdRaw ? hydrateMockMatch(virtualLeague, category, thirdRaw) : null;
        const isGroupsWithKnockout = category.format === "GROUPS_AND_KNOCKOUT" && hydratedGroups.length > 0;
        const isKnockoutProjected = isGroupsWithKnockout && persistedKnockoutMatches.length === 0;
        const projected = isGroupsWithKnockout
          ? buildMockProjectedKnockout(
              category.id,
              hydratedGroups,
              category.advancingPerGroup ?? 2,
              Boolean(category.hasThirdPlaceMatch),
              category.stageSetRules
            )
          : null;
        let knockoutMatches = persistedKnockoutMatches;
        let thirdPlaceMatch = persistedThirdPlaceMatch;
        if (isKnockoutProjected && projected) {
          knockoutMatches = projected.knockoutMatches;
          thirdPlaceMatch = projected.thirdPlaceMatch;
        } else if (isGroupsWithKnockout && projected) {
          const enriched = attachMockProjectedSources(
            persistedKnockoutMatches,
            persistedThirdPlaceMatch,
            projected
          );
          knockoutMatches = enriched.knockoutMatches;
          thirdPlaceMatch = enriched.thirdPlaceMatch;
        }
        const groupMatches = category.matches.filter((m) => m.stageType === "GROUP");
        const allGroupMatchesCompleted =
          groupMatches.length > 0 &&
          groupMatches.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER");
        const hasUnresolvedGroupTies = Object.values(groupStandingsMap).some((rows) =>
          rows.some((r) => r.hasUnresolvedTie)
        );
        const allKnockoutDone =
          !isKnockoutProjected &&
          knockoutMatches.length > 0 &&
          knockoutMatches.every(
            (m) => m.status === "COMPLETED" || m.status === "WALKOVER" || m.status === "BYE"
          ) &&
          (!thirdPlaceMatch ||
            thirdPlaceMatch.status === "COMPLETED" ||
            thirdPlaceMatch.status === "WALKOVER");
        const readyToPublish =
          category.format === "ROUND_ROBIN_ONLY"
            ? allGroupMatchesCompleted && !hasUnresolvedGroupTies
            : allKnockoutDone && (!thirdPlaceMatch || !hasUnresolvedGroupTies);
        const placementPreview = computeMockPlacementsAndPreview(
          virtualLeague,
          category,
          groupStandingsMap
        ).map((item) => ({
          leaguePlayerId: item.leaguePlayerId,
          displayName: item.displayName,
          partnerPlayerId: item.partnerPlayerId,
          partnerDisplayName: item.partnerDisplayName,
          placement: item.placement,
          pointsAwarded: item.pointsAwarded,
          isWalkover: item.isWalkover
        }));

        return {
          tournament: toMockStandaloneSummary(tournament),
          category: toMockStandaloneCategory(category),
          canManage: canManageStandalone,
          config: {
            entryId: category.id,
            format: category.format,
            seedingMode: category.seedingMode,
            hasThirdPlaceMatch: category.hasThirdPlaceMatch,
            playersPerGroup: category.playersPerGroup,
            advancingPerGroup: category.advancingPerGroup,
            stageSetRules: category.stageSetRules,
            pointSchemeSnapshot: category.pointSchemeSnapshot,
            engineStatus: category.engineStatus,
            publishedAt: category.publishedAt
          },
          participants: category.participants.map((p) =>
            hydrateMockParticipant(virtualLeague, category.id, p)
          ),
          groups: hydratedGroups,
          knockoutMatches,
          thirdPlaceMatch,
          isKnockoutProjected,
          allGroupMatchesCompleted,
          hasUnresolvedGroupTies,
          readyToPublish,
          placementPreview
        };
      };

      if (req.method === "GET" && parts.length === 4) {
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (req.method === "PUT" && parts.length === 5 && parts[4] === "config") {
        const body = await readBody(req);
        category.format = body.format ?? category.format;
        category.seedingMode = body.seedingMode ?? category.seedingMode;
        category.hasThirdPlaceMatch =
          body.format === "ROUND_ROBIN_ONLY" ? false : Boolean(body.hasThirdPlaceMatch);
        category.playersPerGroup =
          body.format === "SINGLE_ELIMINATION"
            ? null
            : (body.playersPerGroup ?? category.playersPerGroup ?? 3);
        category.advancingPerGroup =
          body.format === "GROUPS_AND_KNOCKOUT"
            ? (body.advancingPerGroup ?? category.advancingPerGroup ?? 2)
            : null;
        if (body.stageSetRules) {
          category.stageSetRules = { ...category.stageSetRules, ...body.stageSetRules };
        }
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (req.method === "PUT" && parts.length === 5 && parts[4] === "participants") {
        const body = await readBody(req);
        category.participants = (body.participants ?? []).map((p) => {
          stState.seq += 1;
          const pid = `st_part_${stState.seq}`;
          const cleanUser =
            typeof p.username === "string"
              ? p.username.trim().replace(/^@+/, "")
              : "";
          const cleanPartner =
            typeof p.partnerUsername === "string"
              ? p.partnerUsername.trim().replace(/^@+/, "")
              : "";
          const primaryProf = cleanUser ? profiles.get(cleanUser) ?? null : null;
          const partnerProf = cleanPartner ? profiles.get(cleanPartner) ?? null : null;
          const primaryAuto =
            primaryProf &&
            (primaryProf.userId === activeE2eUserId ||
              primaryProf.autoImportTournamentResults !== false);
          const partnerAuto =
            partnerProf &&
            (partnerProf.userId === activeE2eUserId ||
              partnerProf.autoImportTournamentResults !== false);
          const item = {
            id: pid,
            leaguePlayerId: pid,
            displayName: p.displayName,
            clubName: p.clubName ?? null,
            userId: primaryProf?.userId ?? null,
            linkedUsername: primaryProf?.username ?? null,
            linkStatus: primaryProf
              ? primaryAuto
                ? "ACCEPTED"
                : "PENDING"
              : "UNLINKED",
            showOnProfile: true,
            partnerPlayerId: p.partnerDisplayName ? `${pid}_partner` : null,
            partnerDisplayName: p.partnerDisplayName ?? null,
            partnerClubName: p.partnerClubName ?? null,
            partnerUserId: partnerProf?.userId ?? null,
            partnerLinkedUsername: partnerProf?.username ?? null,
            partnerLinkStatus: partnerProf
              ? partnerAuto
                ? "ACCEPTED"
                : "PENDING"
              : "UNLINKED",
            partnerShowOnProfile: true,
            seedNumber: p.seedNumber ?? null,
            groupId: null,
            manualTiebreakOrder: null,
            finalPlacement: null
          };
          if (primaryProf && !primaryAuto) {
            emitMockNotification({
              allowSelf: true,
              userId: primaryProf.userId,
              actorUserId: activeE2eUserId,
              type: "TOURNAMENT_PLAYER_INVITE",
              actionStatus: "PENDING",
              entityType: "TOURNAMENT_PARTICIPANT",
              entityId: pid,
              dedupeKey: `st_invite:${pid}:${primaryProf.userId}`,
              payload: {
                participantId: pid,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                categoryId: category.id,
                categoryName: category.name,
                role: "PRIMARY"
              }
            });
          } else if (primaryProf && primaryProf.userId !== activeE2eUserId) {
            emitMockNotification({
              userId: primaryProf.userId,
              actorUserId: activeE2eUserId,
              type: "TOURNAMENT_RESULT_LINKED",
              actionStatus: "NONE",
              entityType: "TOURNAMENT_PARTICIPANT",
              entityId: pid,
              dedupeKey: `st_linked:${pid}:${primaryProf.userId}`,
              payload: {
                participantId: pid,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                categoryId: category.id,
                categoryName: category.name
              }
            });
          }
          if (partnerProf && !partnerAuto) {
            emitMockNotification({
              allowSelf: true,
              userId: partnerProf.userId,
              actorUserId: activeE2eUserId,
              type: "TOURNAMENT_PLAYER_INVITE",
              actionStatus: "PENDING",
              entityType: "TOURNAMENT_PARTICIPANT",
              entityId: pid,
              dedupeKey: `st_invite:${pid}:${partnerProf.userId}`,
              payload: {
                participantId: pid,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                categoryId: category.id,
                categoryName: category.name,
                role: "PARTNER"
              }
            });
          }
          return item;
        });
        category.groups = [];
        category.matches = [];
        category.engineStatus = "SETUP";
        category.publishedAt = null;
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (req.method === "POST" && parts.length === 5 && parts[4] === "generate") {
        const body = await readBody(req).catch(() => ({}));
        const unknownKeys = Object.keys(body ?? {}).filter(
          (k) => k !== "randomSeed" && k !== "onlyIfNoGamesRecorded"
        );
        if (unknownKeys.length > 0) {
          sendJson(res, 400, {
            error: {
              code: "VALIDATION_ERROR",
              details: { message: `Unrecognized key(s): ${unknownKeys.join(", ")}` }
            }
          });
          return;
        }
        if (!category.format || category.participants.length < 2) {
          sendJson(res, 400, { error: { code: "TOURNAMENT_VALIDATION_ERROR" } });
          return;
        }
        if (body?.onlyIfNoGamesRecorded) {
          const hasRecordedGames = category.matches.some(
            (m) =>
              m.status === "COMPLETED" ||
              m.status === "WALKOVER" ||
              m.status === "IN_PROGRESS" ||
              (Array.isArray(m.setScores) && m.setScores.length > 0)
          );
          if (hasRecordedGames) {
            sendJson(res, 400, {
              error: {
                code: "TOURNAMENT_VALIDATION_ERROR",
                details: { message: "Cannot regenerate groups after match results have been recorded." }
              }
            });
            return;
          }
        }
        category.groups = [];
        category.matches = [];
        category.publishedAt = null;
        for (const p of category.participants) {
          p.groupId = null;
          p.manualTiebreakOrder = null;
          p.finalPlacement = null;
        }
        const sorted = category.participants
          .slice()
          .sort((a, b) => (a.seedNumber ?? 999) - (b.seedNumber ?? 999));

        if (category.format === "SINGLE_ELIMINATION") {
          let size = 2;
          while (size < sorted.length) size *= 2;
          let order = [1, 2];
          while (order.length < size) {
            const sum = order.length * 2 + 1;
            const next = [];
            for (const s of order) next.push(s, sum - s);
            order = next;
          }
          const slots = order.map((seedIdx) => sorted[seedIdx - 1]?.id ?? null);
          category.matches = buildMockKnockoutMatches(stState, category, slots);
          category.engineStatus = "KNOCKOUT_IN_PROGRESS";
        } else {
          const ppg = category.playersPerGroup || 3;
          let groupCount = Math.max(1, Math.ceil(sorted.length / ppg));
          while (groupCount > 1 && sorted.length / groupCount < 2) {
            groupCount -= 1;
          }
          const baseSize = Math.floor(sorted.length / groupCount);
          const largerCount = sorted.length % groupCount;
          const smallerCount = groupCount - largerCount;
          const targetCapacities = Array.from({ length: groupCount }, (_, idx) =>
            idx < smallerCount ? baseSize : baseSize + 1
          );
          const createdGroups = [];
          for (let i = 0; i < groupCount; i += 1) {
            stState.seq += 1;
            createdGroups.push({
              id: `st_grp_${stState.seq}`,
              name: `Group ${String.fromCharCode(65 + i)}`,
              displayOrder: i + 1,
              members: []
            });
          }
          const snakeSlots = [];
          const slotCounts = new Array(groupCount).fill(0);
          let cycle = 0;
          while (snakeSlots.length < sorted.length) {
            const forward = category.seedingMode !== "SEEDED_SNAKE" || cycle % 2 === 0;
            for (let step = 0; step < groupCount; step += 1) {
              const g = forward ? step : groupCount - 1 - step;
              if (slotCounts[g] < targetCapacities[g]) {
                slotCounts[g] += 1;
                snakeSlots.push(g);
              }
            }
            cycle += 1;
          }
          sorted.forEach((p, idx) => {
            const gIdx = snakeSlots[idx];
            p.groupId = createdGroups[gIdx].id;
            createdGroups[gIdx].members.push(p);
          });
          category.groups = createdGroups.map(({ id, name, displayOrder }) => ({
            id,
            name,
            displayOrder
          }));
          const groupBestOf = resolveMockBestOf(category.stageSetRules, "GROUP", 1, 1);
          for (const g of createdGroups) {
            const ids = g.members.map((m) => m.id);
            if (ids.length % 2 === 1) ids.push(null);
            const n = ids.length;
            let matchOrd = 1;
            for (let r = 1; r <= n - 1; r += 1) {
              for (let i = 0; i < n / 2; i += 1) {
                const a = ids[i];
                const b = ids[n - 1 - i];
                if (a && b) {
                  stState.seq += 1;
                  category.matches.push({
                    id: `st_match_${stState.seq}`,
                    stageType: "GROUP",
                    roundNumber: r,
                    matchOrder: matchOrd++,
                    groupId: g.id,
                    player1Id: a,
                    player2Id: b,
                    winnerId: null,
                    bestOfSets: groupBestOf,
                    player1SetsWon: 0,
                    player2SetsWon: 0,
                    setScores: [],
                    status: "PENDING",
                    nextMatchId: null,
                    nextMatchSlot: null,
                    loserNextMatchId: null,
                    loserNextMatchSlot: null,
                    scoreboardSessionId: null
                  });
                }
              }
              const fixed = ids[0];
              const rest = [ids[n - 1], ...ids.slice(1, n - 1)];
              ids.splice(0, n, fixed, ...rest);
            }
          }
          category.engineStatus = "GROUPS_IN_PROGRESS";
        }
        tournament.status = "IN_PROGRESS";
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (
        req.method === "PATCH" &&
        parts.length === 7 &&
        parts[4] === "groups" &&
        parts[6] === "tiebreak"
      ) {
        const groupId = parts[5];
        const body = await readBody(req);
        (body.orderedParticipantIds ?? []).forEach((pid, idx) => {
          const part = category.participants.find((p) => p.id === pid && p.groupId === groupId);
          if (part) part.manualTiebreakOrder = idx + 1;
        });
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (req.method === "POST" && parts.length === 5 && parts[4] === "advance-knockout") {
        const virtualLeague = createVirtualLeagueForStandalone(category);
        const advPerGroup = category.advancingPerGroup ?? 2;
        const sortedGroups = category.groups.slice().sort((a, b) => a.displayOrder - b.displayOrder);
        const perGroupQualifiers = sortedGroups.map((g) => {
          const gParts = category.participants.filter((p) => p.groupId === g.id);
          const gMatches = category.matches.filter(
            (m) => m.stageType === "GROUP" && m.groupId === g.id
          );
          return computeMockGroupStandings(
            virtualLeague,
            category.id,
            gParts,
            gMatches,
            advPerGroup
          ).slice(0, advPerGroup);
        });
        const pairs = [];
        if (perGroupQualifiers.length === 1) {
          const q = perGroupQualifiers[0].map((r) => r.participantId);
          for (let i = 0; i < Math.floor(q.length / 2); i += 1) {
            pairs.push(q[i], q[q.length - 1 - i]);
          }
        } else {
          for (let g = 0; g < perGroupQualifiers.length; g += 2) {
            const gA = perGroupQualifiers[g] ?? [];
            const gB = perGroupQualifiers[g + 1] ?? [];
            if (gB.length >= 2 && gA.length >= 2) {
              pairs.push(gA[0].participantId, gB[1].participantId);
              pairs.push(gB[0].participantId, gA[1].participantId);
            } else {
              for (const r of gA) pairs.push(r.participantId);
              for (const r of gB) pairs.push(r.participantId);
            }
          }
        }
        let size = 2;
        while (size < pairs.length) size *= 2;
        while (pairs.length < size) pairs.push(null);
        category.matches = category.matches.filter((m) => m.stageType === "GROUP");
        category.matches.push(...buildMockKnockoutMatches(stState, category, pairs));
        category.engineStatus = "KNOCKOUT_IN_PROGRESS";
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      const applyStandaloneScoreUpdate = (match, updatePayload) => {
        const nextStatus = updatePayload.status;
        const setScores =
          updatePayload.setScores !== undefined
            ? Array.isArray(updatePayload.setScores)
              ? updatePayload.setScores
              : []
            : nextStatus === "IN_PROGRESS"
              ? (match.setScores ?? [])
              : [];
        let p1Sets =
          updatePayload.player1SetsWon ??
          (nextStatus === "IN_PROGRESS" ? (match.player1SetsWon ?? 0) : 0);
        let p2Sets =
          updatePayload.player2SetsWon ??
          (nextStatus === "IN_PROGRESS" ? (match.player2SetsWon ?? 0) : 0);
        if (setScores.length > 0) {
          p1Sets = setScores.filter((s) => s.p1 > s.p2).length;
          p2Sets = setScores.filter((s) => s.p2 > s.p1).length;
        }
        let nextWinnerId = updatePayload.winnerId ?? null;
        if (nextStatus === "COMPLETED" && !nextWinnerId) {
          nextWinnerId = p1Sets > p2Sets ? match.player1Id : match.player2Id;
        }
        if (match.stageType === "KNOCKOUT" && match.winnerId !== nextWinnerId) {
          const downstream = collectMockDownstreamMatchIds(category.matches, match.id);
          if (downstream.startedMatchIds.length > 0 && !updatePayload.resetDownstream) {
            return { conflictIds: downstream.startedMatchIds };
          }
          const byId = new Map(category.matches.map((m) => [m.id, m]));
          for (const did of downstream.affectedMatchIds) {
            const dm = byId.get(did);
            if (!dm) continue;
            dm.status = "PENDING";
            dm.winnerId = null;
            dm.player1SetsWon = 0;
            dm.player2SetsWon = 0;
            dm.setScores = [];
            dm.scoreboardSessionId = null;
            if (dm.id !== match.nextMatchId && dm.id !== match.loserNextMatchId) {
              dm.player1Id = null;
              dm.player2Id = null;
            }
          }
        }
        match.status = nextStatus;
        match.winnerId = nextWinnerId;
        match.player1SetsWon = p1Sets;
        match.player2SetsWon = p2Sets;
        match.setScores = setScores;
        if (updatePayload.tableNumber !== undefined) {
          match.tableNumber = updatePayload.tableNumber ? String(updatePayload.tableNumber).trim() || null : null;
        }
        if (updatePayload.matchTime !== undefined) {
          match.matchTime = updatePayload.matchTime ? String(updatePayload.matchTime).trim() || null : null;
        }
        if (match.stageType === "KNOCKOUT") {
          const byId = new Map(category.matches.map((m) => [m.id, m]));
          if (match.nextMatchId && byId.has(match.nextMatchId)) {
            const nm = byId.get(match.nextMatchId);
            if (match.nextMatchSlot === 1) nm.player1Id = nextWinnerId;
            else nm.player2Id = nextWinnerId;
          }
          if (match.loserNextMatchId && byId.has(match.loserNextMatchId)) {
            const lm = byId.get(match.loserNextMatchId);
            const loserId =
              nextWinnerId && match.player1Id && match.player2Id
                ? nextWinnerId === match.player1Id
                  ? match.player2Id
                  : match.player1Id
                : null;
            if (match.loserNextMatchSlot === 1) lm.player1Id = loserId;
            else lm.player2Id = loserId;
          }
        }
        const ko = category.matches.filter((m) => m.stageType !== "GROUP");
        const grp = category.matches.filter((m) => m.stageType === "GROUP");
        if (
          (ko.length > 0 &&
            ko.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER" || m.status === "BYE")) ||
          (category.format === "ROUND_ROBIN_ONLY" &&
            grp.length > 0 &&
            grp.every((m) => m.status === "COMPLETED" || m.status === "WALKOVER"))
        ) {
          category.engineStatus = "COMPLETED";
        }
        return { conflictIds: null };
      };

      if (req.method === "PATCH" && parts.length === 6 && parts[4] === "matches") {
        const match = category.matches.find((m) => m.id === parts[5]);
        if (!match) {
          sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
          return;
        }
        const body = await readBody(req);
        if (body.scheduleOnly) {
          if (body.tableNumber !== undefined) match.tableNumber = body.tableNumber;
          if (body.matchTime !== undefined) match.matchTime = body.matchTime;
          sendJson(res, 200, buildStandaloneBracketPayload());
          return;
        }
        const resUpdate = applyStandaloneScoreUpdate(match, body);
        if (resUpdate.conflictIds) {
          sendJson(res, 409, {
            error: {
              code: "BRACKET_DOWNSTREAM_MATCH_STARTED",
              details: { affectedMatchIds: resUpdate.conflictIds }
            }
          });
          return;
        }
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (
        req.method === "POST" &&
        parts.length === 7 &&
        parts[4] === "matches" &&
        parts[6] === "scoreboard"
      ) {
        const match = category.matches.find((m) => m.id === parts[5]);
        if (!match) {
          sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
          return;
        }
        const body = await readBody(req);
        match.scoreboardSessionId = body.scoreboardSessionId;
        if (match.status === "PENDING") match.status = "IN_PROGRESS";
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (
        req.method === "POST" &&
        parts.length === 7 &&
        parts[4] === "matches" &&
        parts[6] === "sync-scoreboard"
      ) {
        const match = category.matches.find((m) => m.id === parts[5]);
        if (!match || !match.scoreboardSessionId) {
          sendJson(res, 404, { error: { code: "TOURNAMENT_RESOURCE_NOT_FOUND" } });
          return;
        }
        const finished = scoreboardFinishedBySession.get(match.scoreboardSessionId);
        if (!finished || !Array.isArray(finished.games) || finished.games.length === 0) {
          sendJson(res, 409, { error: { code: "SCOREBOARD_MATCH_NOT_FINISHED" } });
          return;
        }
        const body = await readBody(req).catch(() => ({}));
        const setScores = finished.games.map((g) => ({
          p1: g.team1Points ?? g.pointsA ?? 0,
          p2: g.team2Points ?? g.pointsB ?? 0
        }));
        const resUpdate = applyStandaloneScoreUpdate(match, {
          status: "COMPLETED",
          setScores,
          resetDownstream: Boolean(body?.resetDownstream)
        });
        if (resUpdate.conflictIds) {
          sendJson(res, 409, {
            error: {
              code: "BRACKET_DOWNSTREAM_MATCH_STARTED",
              details: { affectedMatchIds: resUpdate.conflictIds }
            }
          });
          return;
        }
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }

      if (req.method === "POST" && parts.length === 5 && parts[4] === "complete") {
        const payload = buildStandaloneBracketPayload();
        const now = new Date().toISOString();
        category.participants.forEach((p) => {
          const found = payload.placementPreview.find(
            (item) => item.leaguePlayerId === p.leaguePlayerId
          );
          if (found) p.finalPlacement = found.placement;
          if (
            p.userId &&
            p.linkStatus === "ACCEPTED" &&
            p.userId !== activeE2eUserId
          ) {
            emitMockNotification({
              userId: p.userId,
              actorUserId: activeE2eUserId,
              type: "TOURNAMENT_RESULT_LINKED",
              actionStatus: "NONE",
              entityType: "TOURNAMENT_PARTICIPANT",
              entityId: p.id,
              dedupeKey: `st_complete:${p.id}:${p.userId}`,
              payload: {
                participantId: p.id,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                categoryId: category.id,
                categoryName: category.name
              }
            });
          }
        });
        category.publishedAt = now;
        category.engineStatus = "COMPLETED";
        tournament.status = "COMPLETED";
        sendJson(res, 200, buildStandaloneBracketPayload());
        return;
      }
    }
  }

  if (url.pathname.startsWith("/api/v1/admin/")) {
    if (activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "ADMIN_FORBIDDEN" } });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/v1/admin/tickets") {
      const statusFilter = url.searchParams.get("status");
      const filtered = supportTickets
        .filter((ticket) => !statusFilter || ticket.status === statusFilter)
        .map((ticket) => ({
          ...ticket,
          creatorEmail: "hugo@rallies.gg",
          creatorUsername: "hugo_calderano"
        }));
      sendJson(res, 200, {
        items: filtered,
        page: 1,
        limit: 30,
        total: filtered.length
      });
      return;
    }

    if (req.method === "PUT" && url.pathname.startsWith("/api/v1/admin/tickets/")) {
      const ticketId = decodeURIComponent(
        url.pathname.replace("/api/v1/admin/tickets/", "")
      );
      const ticket = supportTickets.find((item) => item.id === ticketId);
      if (!ticket) {
        sendJson(res, 404, { error: { code: "SUPPORT_TICKET_NOT_FOUND" } });
        return;
      }
      const body = await readBody(req);
      ticket.status = body.status ?? ticket.status;
      if (body.adminNote !== undefined) {
        ticket.adminNote = String(body.adminNote).trim();
      }
      if (ticket.status === "ANSWERED") {
        ticket.answeredById = activeE2eUserId;
        ticket.answeredAt = new Date().toISOString();
      }
      ticket.updatedAt = new Date().toISOString();
      adminAuditLogs.unshift({
        id: `audit_e2e_${adminAuditLogs.length + 1}`,
        actorUserId: activeE2eUserId,
        actorEmail: "admin@rallies.gg",
        action: `TICKET_${ticket.status}`,
        entityType: "SUPPORT_TICKET",
        entityId: ticket.id,
        reason: ticket.adminNote,
        metadata: null,
        createdAt: new Date().toISOString()
      });
      sendJson(res, 200, {
        ...ticket,
        creatorEmail: "hugo@rallies.gg",
        creatorUsername: "hugo_calderano"
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/v1/admin/moderation/entities") {
      const entityType = url.searchParams.get("entityType") === "EVENT" ? "EVENT" : "CLUB";
      const query = (url.searchParams.get("query") ?? "").trim().toLowerCase();
      const source = entityType === "CLUB" ? clubsList : eventsList;
      const matched = source
        .filter((entry) => {
          const title = String(entry.name ?? entry.title ?? "").toLowerCase();
          const city = String(entry.city ?? "").toLowerCase();
          return !query || title.includes(query) || city.includes(query);
        })
        .map((entry) => ({
          entityType,
          id: entry.id,
          title: entry.name ?? entry.title,
          status: entry.status ?? "ACTIVE",
          city: entry.city ?? null,
          state: entry.state ?? null,
          updatedAt: entry.updatedAt ?? new Date().toISOString()
        }));
      sendJson(res, 200, {
        items: matched,
        page: 1,
        limit: 25,
        total: matched.length
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/v1/admin/moderate") {
      const body = await readBody(req);
      const source = body.entityType === "EVENT" ? eventsList : clubsList;
      const entity = source.find((item) => item.id === body.entityId);
      if (!entity) {
        sendJson(res, 404, { error: { code: "MODERATION_TARGET_NOT_FOUND" } });
        return;
      }
      const newStatus =
        body.action === "ARCHIVE"
          ? "ARCHIVED"
          : body.entityType === "EVENT"
            ? "PUBLISHED"
            : "ACTIVE";
      entity.status = newStatus;
      entity.updatedAt = new Date().toISOString();
      const auditLogId = `audit_e2e_${adminAuditLogs.length + 1}`;
      adminAuditLogs.unshift({
        id: auditLogId,
        actorUserId: activeE2eUserId,
        actorEmail: "admin@rallies.gg",
        action: `${body.entityType}_${body.action}`,
        entityType: body.entityType,
        entityId: body.entityId,
        reason: body.reason ?? null,
        metadata: { newStatus },
        createdAt: new Date().toISOString()
      });
      sendJson(res, 200, {
        entityType: body.entityType,
        entityId: body.entityId,
        action: body.action,
        newStatus,
        auditLogId
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/v1/admin/ledger-audit") {
      sendJson(res, 200, {
        ledgerEntries: [],
        auditLogs: adminAuditLogs,
        page: 1,
        limit: 30,
        totalLedgerEntries: 0,
        totalAuditLogs: adminAuditLogs.length
      });
      return;
    }
  }

  sendJson(res, 404, { error: { code: "NOT_FOUND" } });
});

server.on("upgrade", (req, socket) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  if (!url.pathname.startsWith("/api/v1/scoreboard/live/")) {
    socket.destroy();
    return;
  }
  const sessionId = decodeURIComponent(url.pathname.replace("/api/v1/scoreboard/live/", ""));
  const room = scoreboardRooms.get(sessionId);
  const wsKey = req.headers["sec-websocket-key"];
  if (!room || typeof wsKey !== "string") {
    socket.destroy();
    return;
  }

  const accept = crypto
    .createHash("sha1")
    .update(`${wsKey}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest("base64");

  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${accept}`,
      "",
      ""
    ].join("\r\n")
  );

  if (!scoreboardClients.has(sessionId)) {
    scoreboardClients.set(sessionId, new Set());
  }
  scoreboardClients.get(sessionId).add(socket);

  socket.write(encodeWsTextFrame(JSON.stringify({ type: "room_state", room })));

  let buffer = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const opcode = buffer[0] & 0x0f;
      const masked = (buffer[1] & 0x80) !== 0;
      let length = buffer[1] & 0x7f;
      let offset = 2;

      if (length === 126) {
        if (buffer.length < 4) break;
        length = buffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        socket.destroy();
        return;
      }

      const maskLength = masked ? 4 : 0;
      if (buffer.length < offset + maskLength + length) break;

      const mask = masked ? buffer.subarray(offset, offset + 4) : null;
      offset += maskLength;
      const payload = Buffer.from(buffer.subarray(offset, offset + length));
      buffer = buffer.subarray(offset + length);

      if (mask) {
        for (let i = 0; i < payload.length; i += 1) {
          payload[i] ^= mask[i % 4];
        }
      }

      if (opcode === 0x08) {
        socket.end();
        return;
      }
      if (opcode === 0x01) {
        try {
          const msg = JSON.parse(payload.toString("utf8"));
          const currentRoom = scoreboardRooms.get(sessionId);
          if (currentRoom && msg.action === "switch_sides") {
            if (currentRoom.status !== "FINISHED" && currentRoom.matchWinnerSide === null) {
              currentRoom.sidesSwapped = !currentRoom.sidesSwapped;
              currentRoom.updatedAt = new Date().toISOString();
              broadcastScoreboard(sessionId, { type: "room_state", room: currentRoom });
            }
          } else if (currentRoom && msg.action === "switch_server") {
            if (currentRoom.status !== "FINISHED" && currentRoom.matchWinnerSide === null) {
              currentRoom.initialServerSide =
                currentRoom.initialServerSide === "A" ? "B" : "A";
              currentRoom.currentServerSide = computeMockServingSide(
                currentRoom.pointsA,
                currentRoom.pointsB,
                currentRoom.initialServerSide
              );
              currentRoom.updatedAt = new Date().toISOString();
              broadcastScoreboard(sessionId, { type: "room_state", room: currentRoom });
            }
          } else if (currentRoom && (msg.scoringSide === "A" || msg.scoringSide === "B")) {
            applyMockPoint(currentRoom, msg.scoringSide, msg.pointsDelta === -1 ? -1 : 1);
          }
        } catch {
          // Ignore malformed WS frames
        }
      }
    }
  });

  const cleanup = () => {
    const set = scoreboardClients.get(sessionId);
    if (set) {
      set.delete(socket);
      if (set.size === 0) {
        scoreboardClients.delete(sessionId);
      }
    }
  };
  socket.on("close", cleanup);
  socket.on("error", cleanup);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`E2E mock API listening on http://127.0.0.1:${PORT}`);
});
