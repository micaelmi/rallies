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
      city: "Sao Paulo",
      state: "SP",
      country: "Brazil",
      instagramUrl: "https://www.instagram.com/e2e_player",
      description: "Active table tennis competitor.",
      preferredLocale: "en",
      status: "ACTIVE",
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ],
  [
    "hugo_calderano",
    {
      userId: "user_seed_1",
      username: "hugo_calderano",
      city: "Rio de Janeiro",
      state: "RJ",
      country: "Brazil",
      instagramUrl: "https://www.instagram.com/hugocalderano",
      description: "[Hugo Calderano]\n🏆 Shakehand | Right-handed | Elite / Pro\nBrazilian table tennis player.",
      preferredLocale: "pt-BR",
      status: "ACTIVE",
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ],
  [
    "taken_player",
    {
      userId: "user_seed_2",
      username: "taken_player",
      city: "Sao Paulo",
      state: "SP",
      country: "Brazil",
      instagramUrl: null,
      description: "Existing club regular",
      preferredLocale: "en",
      status: "ACTIVE",
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ],
  [
    "private_player",
    {
      userId: "user_seed_3",
      username: "private_player",
      city: "Curitiba",
      state: "PR",
      country: "Brazil",
      instagramUrl: null,
      description: "Pending private profile",
      preferredLocale: "en",
      status: "PENDING",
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
    displayPriceCents: 500,
    currency: "USD"
  },
  {
    id: "pro_pack",
    priceId: "price_e2e_pro",
    coinsAmount: 500,
    kind: "ONE_TIME",
    displayPriceCents: 2000,
    currency: "USD"
  },
  {
    id: "club_pass_monthly",
    priceId: "price_e2e_club_pass",
    coinsAmount: 300,
    kind: "SUBSCRIPTION",
    displayPriceCents: 999,
    currency: "USD"
  }
];

let walletBalance = 0;
let activeE2eUserId = "user_e2e_1";
let activeE2eRole = "USER";
let activeE2eSignedIn = true;
const checkoutSessions = new Map();
const syncedSessionIds = new Set();
const clubsList = [];
const eventsList = [];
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
const scoreboardRooms = new Map();
const scoreboardHistory = [];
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
  city: profile.city,
  state: profile.state,
  country: profile.country,
  instagramUrl: profile.instagramUrl,
  description: profile.description,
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
    activeE2eUserId = "user_e2e_1";
    checkoutSessions.clear();
    syncedSessionIds.clear();
    sendJson(res, 200, { balance: walletBalance });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/v1/e2e/community/reset") {
    walletBalance = 500;
    activeE2eUserId = "user_e2e_1";
    clubsList.length = 0;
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
    if (existing) {
      existing.status = "REQUESTED";
      existing.updatedAt = now;
      sendJson(res, 200, existing);
      return;
    }
    const member = {
      id: `member_${club.members.length + 1}`,
      clubId,
      userId: activeE2eUserId,
      role: "MEMBER",
      status: "REQUESTED",
      joinedAt: null,
      createdAt: now,
      updatedAt: now
    };
    club.members.push(member);
    sendJson(res, 200, member);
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
    if (walletBalance < 100) {
      sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
      return;
    }
    walletBalance -= 100;
    event.status = "PUBLISHED";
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
    if (walletBalance < 200) {
      sendJson(res, 409, { error: { code: "INSUFFICIENT_BALANCE" } });
      return;
    }
    walletBalance -= 200;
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
    sendJson(res, 200, event);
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
    const event = eventsList.find((e) => e.id === eventId);
    if (!event) {
      sendJson(res, 404, { error: { code: "EVENT_NOT_FOUND" } });
      return;
    }
    if (event.createdById !== activeE2eUserId && activeE2eRole !== "PLATFORM_ADMIN") {
      sendJson(res, 403, { error: { code: "UNAUTHORIZED_EVENT_ACTION" } });
      return;
    }
    event.status = "ARCHIVED";
    event.updatedAt = new Date().toISOString();
    sendJson(res, 200, event);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/billing/packages") {
    sendJson(res, 200, { packages: walletPackages });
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
    const sessionId = `cs_e2e_${checkoutSessions.size + 1}_${Date.now()}`;
    checkoutSessions.set(sessionId, pkg);
    sendJson(res, 201, {
      sessionId,
      client_secret: `${sessionId}_secret_e2e`
    });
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
      city: body.city ?? null,
      state: body.state ?? null,
      country: body.country ?? "Brazil",
      instagramUrl: body.instagramUrl ?? null,
      description: body.description ?? null,
      preferredLocale: body.preferredLocale ?? "en",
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
    for (const clients of scoreboardClients.values()) {
      for (const socket of clients) {
        socket.destroy();
      }
    }
    scoreboardClients.clear();
    sendJson(res, 200, { reset: true });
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
      sessionId,
      finalScoreA: room.setsWonA,
      finalScoreB: room.setsWonB,
      games: [...room.completedGames]
    };
    broadcastScoreboard(sessionId, {
      type: "match_finished",
      match: finishResult
    });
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
          if (currentRoom && (msg.scoringSide === "A" || msg.scoringSide === "B")) {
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
