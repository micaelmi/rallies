import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AnnouncementStatus,
  AnnouncementVisibility,
  ClubMemberRole,
  ClubMemberStatus,
  ClubStatus,
  ClubTier,
  DominantHand,
  EventStatus,
  GripStyle,
  LeagueBillingStatus,
  LeagueMemberRole,
  LeaguePlayerLinkStatus,
  LeagueVisibility,
  MatchFormat,
  MatchStatus,
  ParticipantType,
  PlayStyle,
  PrismaClient,
  ProfileStatus,
  ProfileVisibility,
  RatingSystem,
  ResultPlacement,
  ScoreboardSessionStatus,
  SupportTicketStatus,
  SupportTicketType,
  TournamentCategoryEntryStatus,
  TournamentEngineStatus,
  TournamentFormat,
  TournamentMatchStageType,
  TournamentMatchStatus,
  TournamentMode,
  TournamentSeedingMode,
  TournamentStatus,
  Weekday
} from "@prisma/client";
import { PrismaWalletRepository } from "../src/modules/wallet/wallet.repository.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run prisma/seed-volume.ts");
}

function getSafeDbHost(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return "<unparseable DATABASE_URL>";
  }
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });
const walletRepo = new PrismaWalletRepository(prisma);

// Deterministic PRNG (Mulberry32) so reruns generate identical volume data.
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20261220);

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

function pickMany<T>(items: readonly T[], count: number): T[] {
  const pool = [...items];
  const result: T[] = [];
  const target = Math.min(count, pool.length);
  for (let i = 0; i < target; i++) {
    const idx = Math.floor(rng() * pool.length);
    result.push(pool.splice(idx, 1)[0]!);
  }
  return result;
}

function randInt(min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(value: string): string {
  return normalizeName(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const FIRST_NAMES_MALE = [
  "Mateus",
  "Pedro",
  "João",
  "Gustavo",
  "Felipe",
  "Henrique",
  "Bruno",
  "Eduardo",
  "André",
  "Diego",
  "Ricardo",
  "Leonardo",
  "Vinícius",
  "Renato",
  "Rodrigo",
  "Caio",
  "Daniel",
  "Victor",
  "Igor",
  "Marcelo",
  "Arthur",
  "Samuel",
  "Fábio",
  "Leandro",
  "Alexandre",
  "Murilo",
  "Kenji",
  "Takashi",
  "Hideo",
  "Danilo"
] as const;

const FIRST_NAMES_FEMALE = [
  "Ana",
  "Júlia",
  "Mariana",
  "Larissa",
  "Carolina",
  "Natália",
  "Isabela",
  "Bianca",
  "Amanda",
  "Letícia",
  "Bruna",
  "Aline",
  "Paula",
  "Renata",
  "Patricia",
  "Vanessa",
  "Tatiana",
  "Sabrina",
  "Clara",
  "Helena",
  "Yumi",
  "Harumi",
  "Luiza",
  "Raquel",
  "Simone",
  "Melissa",
  "Priscila",
  "Débora",
  "Helena",
  "Sofia"
] as const;

const LAST_NAMES = [
  "Silva",
  "Santos",
  "Oliveira",
  "Souza",
  "Rodrigues",
  "Ferreira",
  "Alves",
  "Pereira",
  "Lima",
  "Gomes",
  "Costa",
  "Ribeiro",
  "Martins",
  "Carvalho",
  "Almeida",
  "Lopes",
  "Soares",
  "Fernandes",
  "Vieira",
  "Barbosa",
  "Rocha",
  "Dias",
  "Nascimento",
  "Andrade",
  "Moreira",
  "Nunes",
  "Mendes",
  "Freitas",
  "Cardoso",
  "Teixeira",
  "Sato",
  "Tanaka",
  "Watanabe",
  "Yamamoto",
  "Nakamura",
  "Kobayashi"
] as const;

type CityInfo = {
  city: string;
  state: string;
  country: string;
  ddd: string;
  federation: string;
  street: string;
};

const CITIES: readonly CityInfo[] = [
  { city: "São Paulo", state: "SP", country: "Brazil", ddd: "11", federation: "FPTM", street: "Av. Paulista" },
  { city: "Rio de Janeiro", state: "RJ", country: "Brazil", ddd: "21", federation: "FTERJ", street: "Rua Marquês de Abrantes" },
  { city: "Curitiba", state: "PR", country: "Brazil", ddd: "41", federation: "FTMP", street: "Av. Sete de Setembro" },
  { city: "Belo Horizonte", state: "MG", country: "Brazil", ddd: "31", federation: "FTMMG", street: "Av. Afonso Pena" },
  { city: "Porto Alegre", state: "RS", country: "Brazil", ddd: "51", federation: "FTMRGS", street: "Av. Borges de Medeiros" },
  { city: "Florianópolis", state: "SC", country: "Brazil", ddd: "48", federation: "FCATEME", street: "Av. Beira-Mar Norte" },
  { city: "Recife", state: "PE", country: "Brazil", ddd: "81", federation: "FPETM", street: "Av. Boa Viagem" },
  { city: "Salvador", state: "BA", country: "Brazil", ddd: "71", federation: "FBTM", street: "Av. Tancredo Neves" },
  { city: "Fortaleza", state: "CE", country: "Brazil", ddd: "85", federation: "FCTM", street: "Av. Beira Mar" },
  { city: "Brasília", state: "DF", country: "Brazil", ddd: "61", federation: "FBDTM", street: "Eixo Monumental" },
  { city: "Campinas", state: "SP", country: "Brazil", ddd: "19", federation: "FPTM", street: "Av. Norte-Sul" },
  { city: "Ribeirão Preto", state: "SP", country: "Brazil", ddd: "16", federation: "FPTM", street: "Av. Presidente Vargas" },
  { city: "Santos", state: "SP", country: "Brazil", ddd: "13", federation: "FPTM", street: "Av. Ana Costa" },
  { city: "Sorocaba", state: "SP", country: "Brazil", ddd: "15", federation: "FPTM", street: "Av. General Carneiro" },
  { city: "Vitória", state: "ES", country: "Brazil", ddd: "27", federation: "FETM", street: "Av. Vitória" },
  { city: "Goiânia", state: "GO", country: "Brazil", ddd: "62", federation: "FGTM", street: "Av. T-63" },
  { city: "Joinville", state: "SC", country: "Brazil", ddd: "47", federation: "FCATEME", street: "Rua do Príncipe" },
  { city: "Londrina", state: "PR", country: "Brazil", ddd: "43", federation: "FTMP", street: "Av. Higienópolis" },
  { city: "Niterói", state: "RJ", country: "Brazil", ddd: "21", federation: "FTERJ", street: "Av. Roberto Silveira" },
  { city: "Uberlândia", state: "MG", country: "Brazil", ddd: "34", federation: "FTMMG", street: "Av. João Naves de Ávila" },
  { city: "Belém", state: "PA", country: "Brazil", ddd: "91", federation: "FPATM", street: "Av. Nazaré" },
  { city: "Manaus", state: "AM", country: "Brazil", ddd: "92", federation: "FTMA", street: "Av. Djalma Batista" }
];

const EVENT_IMAGES = [
  "https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1611251135345-18c56206b863?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1558365849-6ebd8b0454b2?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1511067007398-7e4b90cfa4bc?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80"
] as const;

const EVENT_TAG_SEEDS = [
  { slug: "FREE", labelEn: "Free Entry", labelPtBr: "Entrada Gratuita", sortOrder: 1 },
  { slug: "PAID_REGISTRATION", labelEn: "Paid Registration", labelPtBr: "Inscrição Paga", sortOrder: 2 },
  { slug: "OFFICIAL_TOURNAMENT", labelEn: "Official Tournament", labelPtBr: "Torneio Oficial", sortOrder: 3 },
  { slug: "COMMUNITY_OPEN", labelEn: "Community Open", labelPtBr: "Aberto à Comunidade", sortOrder: 4 },
  { slug: "PRIZES_INCLUDED", labelEn: "Prizes Included", labelPtBr: "Com Premiação", sortOrder: 5 },
  { slug: "COME_TO_WATCH", labelEn: "Come to Watch", labelPtBr: "Venha Assistir", sortOrder: 6 },
  { slug: "SINGLES", labelEn: "Singles", labelPtBr: "Individual", sortOrder: 7 },
  { slug: "DOUBLES", labelEn: "Doubles", labelPtBr: "Duplas", sortOrder: 8 },
  { slug: "BEGINNER_FRIENDLY", labelEn: "Beginner Friendly", labelPtBr: "Iniciantes Bem-vindos", sortOrder: 9 }
] as const;

const CLUB_NAME_PREFIXES = [
  "Arena",
  "Centro",
  "Clube",
  "Academia",
  "Associação",
  "CT",
  "Instituto",
  "Espaço",
  "Ginásio",
  "Escola",
  "Núcleo",
  "Sociedade"
] as const;

const CLUB_NAME_SUFFIXES = [
  "Top Spin",
  "Mesa Pro",
  "Rally",
  "Saque & Efeito",
  "Nippon TM",
  "Spin Lab",
  "Smash TT",
  "Backhand",
  "Match Point",
  "Raquete de Ouro",
  "Forehand",
  "Ping Pong Club"
] as const;

const DEFAULT_LEAGUE_RULES = {
  placements: {
    "1": 150,
    "2": 105,
    "3": 70,
    "4": 50,
    "5": 30,
    "9": 15
  },
  participation: 10
};

const PLAYER_CATEGORIES = [
  "Iniciante",
  "Intermediário",
  "Avançado",
  "Elite / Pro",
  "Absoluto A",
  "Absoluto B",
  "Rating C",
  "Rating D",
  "Veterano 40+",
  "Sub-19"
] as const;

const RATING_SYSTEMS: readonly RatingSystem[] = [
  RatingSystem.CBTM,
  RatingSystem.ITTF,
  RatingSystem.USATT,
  RatingSystem.RATINGS_CENTRAL,
  RatingSystem.TTR
];

const PLACEMENTS: readonly ResultPlacement[] = [
  ResultPlacement.CHAMPION,
  ResultPlacement.FINALIST,
  ResultPlacement.THIRD_PLACE,
  ResultPlacement.SEMIFINALIST,
  ResultPlacement.QUARTERFINALIST,
  ResultPlacement.ROUND_OF_16
];

const WEEKDAYS: readonly Weekday[] = [
  Weekday.MONDAY,
  Weekday.TUESDAY,
  Weekday.WEDNESDAY,
  Weekday.THURSDAY,
  Weekday.FRIDAY,
  Weekday.SATURDAY,
  Weekday.SUNDAY
];

const TOURNAMENT_TITLES = [
  "Aberto",
  "Copa",
  "Grand Prix",
  "Desafio Noturno",
  "Torneio Regional",
  "Etapa Oficial",
  "Clínica & Mini-Torneio",
  "Open de Duplas",
  "Festival",
  "Circuito Universitário"
] as const;

async function main() {
  console.log(`Seeding Rallies VOLUME test data into ${getSafeDbHost(databaseUrl!)}...`);

  const now = new Date();
  const hoursFromNow = (hours: number) =>
    new Date(now.getTime() + hours * 60 * 60 * 1000);
  const daysFromNow = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  // 1. Event tags (ensure standard tags exist even if base seed wasn't run)
  const tagIdBySlug = new Map<string, string>();
  for (const tag of EVENT_TAG_SEEDS) {
    const upserted = await prisma.eventTag.upsert({
      where: { slug: tag.slug },
      update: {
        labelEn: tag.labelEn,
        labelPtBr: tag.labelPtBr,
        sortOrder: tag.sortOrder,
        isActive: true
      },
      create: {
        slug: tag.slug,
        labelEn: tag.labelEn,
        labelPtBr: tag.labelPtBr,
        sortOrder: tag.sortOrder,
        isActive: true
      }
    });
    tagIdBySlug.set(tag.slug, upserted.id);
  }

  // 2. Users & Profiles (60 volume players)
  const PLAYER_COUNT = 60;
  type VolUser = {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    fullName: string;
    gender: "M" | "F";
    city: CityInfo;
    rating: number;
  };
  const users: VolUser[] = [];

  for (let i = 1; i <= PLAYER_COUNT; i++) {
    const pad = String(i).padStart(2, "0");
    const gender: "M" | "F" = i % 2 === 1 ? "M" : "F";
    const firstName =
      gender === "M"
        ? FIRST_NAMES_MALE[(i - 1) % FIRST_NAMES_MALE.length]!
        : FIRST_NAMES_FEMALE[(i - 1) % FIRST_NAMES_FEMALE.length]!;
    const lastName = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length]!;
    const fullName = `${firstName} ${lastName}`;
    const city = CITIES[(i - 1) % CITIES.length]!;
    const id = `vol_user_${pad}`;
    const clerkUserId = `vol_clerk_${pad}`;
    const email = `player.${pad}@volume.rallies.dev`;
    const baseUser = slugify(`${firstName}_${lastName}`).replace(/-/g, "_").slice(0, 22);
    const username = `${baseUser}_${pad}`;
    const preferredLocale = i % 4 === 0 ? "en" : "pt-BR";
    const visibility = i % 10 === 0 ? ProfileVisibility.CLUB_MATES : ProfileVisibility.PUBLIC;
    const gripStyle = pick([GripStyle.SHAKEHAND, GripStyle.SHAKEHAND, GripStyle.SHAKEHAND, GripStyle.PENHOLD_CHINESE, GripStyle.PENHOLD_JAPANESE]);
    const dominantHand = pick([DominantHand.RIGHT, DominantHand.RIGHT, DominantHand.RIGHT, DominantHand.LEFT, DominantHand.AMBIDEXTROUS]);
    const playStyle = pick([PlayStyle.OFFENSIVE, PlayStyle.OFFENSIVE, PlayStyle.ALLROUND, PlayStyle.DEFENSIVE]);
    const category = pick(PLAYER_CATEGORIES);
    const hasNoRating = i % 9 === 0;
    const rating = randInt(950, 2350);

    await prisma.user.upsert({
      where: { id },
      update: {
        clerkUserId,
        email,
        firstName,
        lastName,
        fullName
      },
      create: {
        id,
        clerkUserId,
        email,
        firstName,
        lastName,
        fullName
      }
    });

    const profile = await prisma.profile.upsert({
      where: { userId: id },
      update: {
        username,
        city: city.city,
        state: city.state,
        country: city.country,
        instagramUrl: i % 3 === 0 ? null : `https://instagram.com/${username}`,
        description:
          preferredLocale === "en"
            ? `Table tennis player based in ${city.city}, ${city.state}. ${playStyle} ${gripStyle} player looking for competitive matches and local tournaments.`
            : `Mesa-tenista de ${city.city}/${city.state}. Estilo ${playStyle.toLowerCase()} com empunhadura ${gripStyle.toLowerCase()}. Sempre pronto para treinos e etapas regionais.`,
        preferredLocale,
        status: ProfileStatus.ACTIVE,
        visibility,
        gripStyle,
        dominantHand,
        playStyle,
        category,
        hasNoRating,
        autoImportTournamentResults: i % 5 !== 0,
        showClubsOnProfile: i % 8 !== 0
      },
      create: {
        userId: id,
        username,
        city: city.city,
        state: city.state,
        country: city.country,
        instagramUrl: i % 3 === 0 ? null : `https://instagram.com/${username}`,
        description:
          preferredLocale === "en"
            ? `Table tennis player based in ${city.city}, ${city.state}. ${playStyle} ${gripStyle} player looking for competitive matches and local tournaments.`
            : `Mesa-tenista de ${city.city}/${city.state}. Estilo ${playStyle.toLowerCase()} com empunhadura ${gripStyle.toLowerCase()}. Sempre pronto para treinos e etapas regionais.`,
        preferredLocale,
        status: ProfileStatus.ACTIVE,
        visibility,
        gripStyle,
        dominantHand,
        playStyle,
        category,
        hasNoRating,
        autoImportTournamentResults: i % 5 !== 0,
        showClubsOnProfile: i % 8 !== 0
      }
    });

    // Replace volume ratings & best results cleanly for idempotency
    if (!hasNoRating) {
      const ratingCount = i % 3 === 0 ? 2 : 1;
      const chosenSystems = pickMany(RATING_SYSTEMS, ratingCount);
      for (let r = 0; r < chosenSystems.length; r++) {
        const ratingId = `vol_pr_${pad}_${r + 1}`;
        await prisma.profileRating.upsert({
          where: { id: ratingId },
          update: {
            system: chosenSystems[r]!,
            points: rating + r * randInt(-120, 120)
          },
          create: {
            id: ratingId,
            profileId: profile.id,
            system: chosenSystems[r]!,
            points: rating + r * randInt(-120, 120)
          }
        });
      }
    }

    const resultCount = randInt(0, 3);
    for (let resIdx = 0; resIdx < resultCount; resIdx++) {
      const resId = `vol_pres_${pad}_${resIdx + 1}`;
      await prisma.profileResult.upsert({
        where: { id: resId },
        update: {
          placement: pick(PLACEMENTS),
          tournamentName: `${pick(TOURNAMENT_TITLES)} ${city.city} ${2024 + (resIdx % 3)}`,
          category,
          year: 2024 + (resIdx % 3),
          count: randInt(1, 2)
        },
        create: {
          id: resId,
          profileId: profile.id,
          placement: pick(PLACEMENTS),
          tournamentName: `${pick(TOURNAMENT_TITLES)} ${city.city} ${2024 + (resIdx % 3)}`,
          category,
          year: 2024 + (resIdx % 3),
          count: randInt(1, 2)
        }
      });
    }

    await walletRepo.applyCredit({
      userId: id,
      amount: randInt(150, 1500),
      reason: "VOLUME_SEED_GRANT",
      referenceId: `vol_seed_balance_${id}_v1`,
      description: `Volume seed balance for @${username}`
    });

    users.push({ id, username, firstName, lastName, fullName, gender, city, rating });
  }

  // 3. Follow graph (~150 edges)
  const followPairs: { followerId: string; followingId: string }[] = [];
  const followSet = new Set<string>();
  for (let i = 0; i < users.length; i++) {
    const follower = users[i]!;
    const targetCount = randInt(2, 4);
    for (let k = 0; k < targetCount; k++) {
      const other = users[(i + k * 7 + randInt(1, 13)) % users.length]!;
      if (other.id === follower.id) continue;
      const key = `${follower.id}:${other.id}`;
      if (followSet.has(key)) continue;
      followSet.add(key);
      followPairs.push({ followerId: follower.id, followingId: other.id });
    }
  }
  await prisma.userFollow.createMany({
    data: followPairs,
    skipDuplicates: true
  });

  // 4. Clubs (24 clubs across tiers & statuses)
  const CLUB_COUNT = 24;
  const clubIds: string[] = [];
  const clubMeta: { id: string; name: string; city: CityInfo; ownerId: string }[] = [];
  const tierCycle: readonly ClubTier[] = [
    ClubTier.FREE,
    ClubTier.STANDARD,
    ClubTier.SUPER,
    ClubTier.FREE,
    ClubTier.STANDARD
  ];

  for (let i = 1; i <= CLUB_COUNT; i++) {
    const pad = String(i).padStart(2, "0");
    const id = `vol_club_${pad}`;
    const city = CITIES[(i - 1) % CITIES.length]!;
    const prefix = CLUB_NAME_PREFIXES[(i - 1) % CLUB_NAME_PREFIXES.length]!;
    const suffix = CLUB_NAME_SUFFIXES[(i * 3) % CLUB_NAME_SUFFIXES.length]!;
    const name = `${prefix} ${suffix} ${city.city}`;
    const slug = `vol-${slugify(name)}-${pad}`.slice(0, 80);
    const owner = users[(i - 1) % users.length]!;
    const tier = tierCycle[(i - 1) % tierCycle.length]!;
    const status =
      i === 23
        ? ClubStatus.INACTIVE
        : i === 24
          ? ClubStatus.ARCHIVED
          : ClubStatus.ACTIVE;
    const monthlyCoinCost =
      tier === ClubTier.SUPER ? 300 : tier === ClubTier.STANDARD ? 120 : 0;

    await prisma.club.upsert({
      where: { id },
      update: {
        name,
        slug,
        description: `${name}: ${randInt(4, 18)} mesas oficiais, piso emborrachado, aulas para iniciantes e avançados, e ranking semanal em ${city.city}/${city.state}.`,
        email: `contato@${slug.replace(/[^a-z0-9]/g, "").slice(0, 24)}.vol.rallies.dev`,
        phone: `+55 ${city.ddd} 9${randInt(1000, 9999)}-${randInt(1000, 9999)}`,
        instagramUrl: `https://instagram.com/${slug.replace(/-/g, "_").slice(0, 28)}`,
        pricesDescription: "Drop-in, planos mensais e aulas particulares com desconto para estudantes.",
        trainingTimes: "Terças e quintas das 19h às 22h; sábados das 9h às 13h.",
        country: city.country,
        state: city.state,
        city: city.city,
        address: `${city.street}, ${randInt(100, 2400)}`,
        mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(`${city.street} ${city.city} ${city.state}`)}`,
        maxMembers: tier === ClubTier.SUPER ? 200 : tier === ClubTier.STANDARD ? 100 : 40,
        tier,
        monthlyCoinCost,
        lastBilledAt: monthlyCoinCost > 0 ? daysFromNow(-randInt(1, 20)) : null,
        nextBillingAt: monthlyCoinCost > 0 ? daysFromNow(randInt(10, 29)) : null,
        ownerId: owner.id,
        status
      },
      create: {
        id,
        name,
        slug,
        description: `${name}: ${randInt(4, 18)} mesas oficiais, piso emborrachado, aulas para iniciantes e avançados, e ranking semanal em ${city.city}/${city.state}.`,
        email: `contato@${slug.replace(/[^a-z0-9]/g, "").slice(0, 24)}.vol.rallies.dev`,
        phone: `+55 ${city.ddd} 9${randInt(1000, 9999)}-${randInt(1000, 9999)}`,
        instagramUrl: `https://instagram.com/${slug.replace(/-/g, "_").slice(0, 28)}`,
        pricesDescription: "Drop-in, planos mensais e aulas particulares com desconto para estudantes.",
        trainingTimes: "Terças e quintas das 19h às 22h; sábados das 9h às 13h.",
        country: city.country,
        state: city.state,
        city: city.city,
        address: `${city.street}, ${randInt(100, 2400)}`,
        mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(`${city.street} ${city.city} ${city.state}`)}`,
        maxMembers: tier === ClubTier.SUPER ? 200 : tier === ClubTier.STANDARD ? 100 : 40,
        tier,
        monthlyCoinCost,
        lastBilledAt: monthlyCoinCost > 0 ? daysFromNow(-randInt(1, 20)) : null,
        nextBillingAt: monthlyCoinCost > 0 ? daysFromNow(randInt(10, 29)) : null,
        ownerId: owner.id,
        status
      }
    });

    // Owner + admin + members + requested/invited
    await prisma.clubMember.upsert({
      where: { clubId_userId: { clubId: id, userId: owner.id } },
      update: { role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE, joinedAt: daysFromNow(-120) },
      create: { clubId: id, userId: owner.id, role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE, joinedAt: daysFromNow(-120) }
    });

    const memberCandidates = users.filter((u) => u.id !== owner.id);
    const chosenMembers = pickMany(memberCandidates, randInt(6, 12));
    for (let m = 0; m < chosenMembers.length; m++) {
      const mu = chosenMembers[m]!;
      const role = m === 0 ? ClubMemberRole.ADMIN : ClubMemberRole.MEMBER;
      const memberStatus =
        m === chosenMembers.length - 1 && i % 3 === 0
          ? ClubMemberStatus.REQUESTED
          : m === chosenMembers.length - 2 && i % 4 === 0
            ? ClubMemberStatus.INVITED
            : ClubMemberStatus.ACTIVE;

      await prisma.clubMember.upsert({
        where: { clubId_userId: { clubId: id, userId: mu.id } },
        update: {
          role,
          status: memberStatus,
          joinedAt: memberStatus === ClubMemberStatus.ACTIVE ? daysFromNow(-randInt(5, 100)) : null
        },
        create: {
          clubId: id,
          userId: mu.id,
          role,
          status: memberStatus,
          joinedAt: memberStatus === ClubMemberStatus.ACTIVE ? daysFromNow(-randInt(5, 100)) : null
        }
      });
    }

    // Schedules (2-3 per club)
    const scheduleDays = pickMany(WEEKDAYS, 3);
    for (let s = 0; s < scheduleDays.length; s++) {
      const schedId = `vol_cs_${pad}_${s + 1}`;
      await prisma.clubSchedule.upsert({
        where: { id: schedId },
        update: {
          weekday: scheduleDays[s]!,
          openTime: s === 2 ? "09:00" : "18:30",
          closeTime: s === 2 ? "13:00" : "22:00",
          label: s === 0 ? "Treino livre" : s === 1 ? "Ranking semanal" : "Aulas em grupo"
        },
        create: {
          id: schedId,
          clubId: id,
          weekday: scheduleDays[s]!,
          openTime: s === 2 ? "09:00" : "18:30",
          closeTime: s === 2 ? "13:00" : "22:00",
          label: s === 0 ? "Treino livre" : s === 1 ? "Ranking semanal" : "Aulas em grupo"
        }
      });
    }

    // Prices (2 per club)
    const priceDefs = [
      { title: "Diária / Drop-in", desc: "Acesso livre às mesas durante o expediente.", price: randInt(25, 50) },
      { title: "Mensalidade Completa", desc: "Acesso ilimitado + participação no ranking interno.", price: randInt(140, 280) }
    ];
    for (let p = 0; p < priceDefs.length; p++) {
      const priceId = `vol_cp_${pad}_${p + 1}`;
      const def = priceDefs[p]!;
      await prisma.clubPrice.upsert({
        where: { id: priceId },
        update: { title: def.title, description: def.desc, price: def.price, currency: "BRL" },
        create: { id: priceId, clubId: id, title: def.title, description: def.desc, price: def.price, currency: "BRL" }
      });
    }

    // Announcements (2 per club: 1 public pinned, 1 members-only)
    await prisma.clubAnnouncement.upsert({
      where: { id: `vol_ca_${pad}_1` },
      update: {
        title: `Ranking Interno ${city.city} — Inscrições Abertas`,
        content: `As inscrições para a próxima rodada do ranking interno de ${name} já estão abertas. Cheguem com 20 minutos de antecedência para o aquecimento.`,
        visibility: AnnouncementVisibility.PUBLIC,
        isPinned: true,
        status: AnnouncementStatus.PUBLISHED
      },
      create: {
        id: `vol_ca_${pad}_1`,
        clubId: id,
        createdById: owner.id,
        title: `Ranking Interno ${city.city} — Inscrições Abertas`,
        content: `As inscrições para a próxima rodada do ranking interno de ${name} já estão abertas. Cheguem com 20 minutos de antecedência para o aquecimento.`,
        visibility: AnnouncementVisibility.PUBLIC,
        isPinned: true,
        status: AnnouncementStatus.PUBLISHED
      }
    });

    await prisma.clubAnnouncement.upsert({
      where: { id: `vol_ca_${pad}_2` },
      update: {
        title: "Aviso aos membros: manutenção de mesas",
        content: "As mesas 3 e 4 receberão novas redes e limpeza técnica na próxima segunda-feira pela manhã.",
        visibility: AnnouncementVisibility.MEMBERS_ONLY,
        isPinned: false,
        status: i % 5 === 0 ? AnnouncementStatus.ARCHIVED : AnnouncementStatus.PUBLISHED
      },
      create: {
        id: `vol_ca_${pad}_2`,
        clubId: id,
        createdById: owner.id,
        title: "Aviso aos membros: manutenção de mesas",
        content: "As mesas 3 e 4 receberão novas redes e limpeza técnica na próxima segunda-feira pela manhã.",
        visibility: AnnouncementVisibility.MEMBERS_ONLY,
        isPinned: false,
        status: i % 5 === 0 ? AnnouncementStatus.ARCHIVED : AnnouncementStatus.PUBLISHED
      }
    });

    clubIds.push(id);
    clubMeta.push({ id, name, city, ownerId: owner.id });
  }

  // 5. Events (40 events: live, upcoming, past, boosted, drafts, cancelled, archived)
  const EVENT_COUNT = 40;
  const eventIds: string[] = [];
  const allTagSlugs = EVENT_TAG_SEEDS.map((t) => t.slug);

  for (let i = 1; i <= EVENT_COUNT; i++) {
    const pad = String(i).padStart(2, "0");
    const id = `vol_event_${pad}`;
    const club = i % 6 === 0 ? null : clubMeta[(i - 1) % clubMeta.length]!;
    const city = club ? club.city : CITIES[(i * 3) % CITIES.length]!;
    const creator = club
      ? users.find((u) => u.id === club.ownerId)!
      : users[(i * 2) % users.length]!;
    const titlePrefix = TOURNAMENT_TITLES[(i - 1) % TOURNAMENT_TITLES.length]!;
    const title = `${titlePrefix} ${city.city} #${pad}`;

    let status: EventStatus = EventStatus.PUBLISHED;
    let startAt: Date;
    let endAt: Date;
    let isBoosted = false;
    let boostedUntil: Date | null = null;

    if (i <= 4) {
      // Happening right now
      startAt = hoursFromNow(-randInt(1, 5));
      endAt = hoursFromNow(randInt(2, 8));
      isBoosted = i <= 2;
      boostedUntil = isBoosted ? daysFromNow(7) : null;
    } else if (i <= 26) {
      // Upcoming (1..90 days out)
      const offset = (i - 4) * 3 + randInt(0, 2);
      startAt = daysFromNow(offset);
      endAt = daysFromNow(offset + (i % 3 === 0 ? 1 : 0));
      isBoosted = i <= 10;
      boostedUntil = isBoosted ? daysFromNow(offset + 5) : null;
    } else if (i <= 34) {
      // Past published events
      const offset = (i - 26) * 6 + randInt(1, 4);
      startAt = daysFromNow(-offset);
      endAt = daysFromNow(-offset + 1);
    } else if (i <= 36) {
      status = EventStatus.DRAFT;
      startAt = daysFromNow(randInt(20, 60));
      endAt = daysFromNow(randInt(61, 62));
    } else if (i <= 38) {
      status = EventStatus.CANCELLED;
      startAt = daysFromNow(randInt(10, 30));
      endAt = daysFromNow(randInt(31, 32));
    } else {
      status = EventStatus.ARCHIVED;
      startAt = daysFromNow(-randInt(65, 110));
      endAt = daysFromNow(-randInt(60, 64));
    }

    const publishedAt = status === EventStatus.PUBLISHED ? daysFromNow(-randInt(2, 40)) : null;
    const publishedStartAt = status === EventStatus.PUBLISHED ? startAt : null;
    const publishedEndAt = status === EventStatus.PUBLISHED ? endAt : null;

    await prisma.event.upsert({
      where: { id },
      update: {
        clubId: club ? club.id : null,
        title,
        description: `Evento de volume #${pad} em ${city.city}/${city.state}. Disputas em mesas oficiais, arbitragem organizada e estrutura completa para atletas e público.`,
        imageUrl: EVENT_IMAGES[(i - 1) % EVENT_IMAGES.length]!,
        city: city.city,
        state: city.state,
        country: city.country,
        address: `${city.street}, ${randInt(200, 3000)} - ${city.city}`,
        mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(`${city.city} ${city.state}`)}`,
        externalUrl: i % 2 === 0 ? `https://dev.playrallies.com/events/${id}` : null,
        contactName: creator.fullName,
        contactPhone: `+55 ${city.ddd} 9${randInt(1000, 9999)}-${randInt(1000, 9999)}`,
        contactEmail: `evento.${pad}@volume.rallies.dev`,
        whatsappEnabled: i % 3 !== 0,
        whatsappDefaultMessage: i % 3 !== 0 ? `Olá! Quero informações sobre ${title}.` : null,
        startAt,
        endAt,
        createdById: creator.id,
        status,
        publishedAt,
        publishedStartAt,
        publishedEndAt,
        isBoosted,
        boostedUntil
      },
      create: {
        id,
        clubId: club ? club.id : null,
        title,
        description: `Evento de volume #${pad} em ${city.city}/${city.state}. Disputas em mesas oficiais, arbitragem organizada e estrutura completa para atletas e público.`,
        imageUrl: EVENT_IMAGES[(i - 1) % EVENT_IMAGES.length]!,
        city: city.city,
        state: city.state,
        country: city.country,
        address: `${city.street}, ${randInt(200, 3000)} - ${city.city}`,
        mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(`${city.city} ${city.state}`)}`,
        externalUrl: i % 2 === 0 ? `https://dev.playrallies.com/events/${id}` : null,
        contactName: creator.fullName,
        contactPhone: `+55 ${city.ddd} 9${randInt(1000, 9999)}-${randInt(1000, 9999)}`,
        contactEmail: `evento.${pad}@volume.rallies.dev`,
        whatsappEnabled: i % 3 !== 0,
        whatsappDefaultMessage: i % 3 !== 0 ? `Olá! Quero informações sobre ${title}.` : null,
        startAt,
        endAt,
        createdById: creator.id,
        status,
        publishedAt,
        publishedStartAt,
        publishedEndAt,
        isBoosted,
        boostedUntil
      }
    });

    await prisma.eventTagAssignment.deleteMany({ where: { eventId: id } });
    const chosenSlugs = pickMany(allTagSlugs, randInt(2, 4));
    await prisma.eventTagAssignment.createMany({
      data: chosenSlugs
        .map((s) => tagIdBySlug.get(s))
        .filter((tid): tid is string => Boolean(tid))
        .map((tagId) => ({ eventId: id, tagId })),
      skipDuplicates: true
    });

    eventIds.push(id);
  }

  // 6. Leagues (6 public + 2 private = 8 leagues) with seasons, categories, rosters, results & brackets
  const LEAGUE_DEFS = [
    { name: "Liga Paulista Metropolitana", region: "SP", vis: LeagueVisibility.PUBLIC },
    { name: "Circuito Carioca de Tênis de Mesa", region: "RJ", vis: LeagueVisibility.PUBLIC },
    { name: "Copa Sul Brasileira", region: "PR/SC/RS", vis: LeagueVisibility.PUBLIC },
    { name: "Liga Mineira Aberta", region: "MG", vis: LeagueVisibility.PUBLIC },
    { name: "Circuito Nordeste Universitário", region: "PE/BA/CE", vis: LeagueVisibility.PUBLIC },
    { name: "Open Centro-Oeste TT", region: "DF/GO", vis: LeagueVisibility.PUBLIC },
    { name: "Liga Corporativa Interna SP", region: "SP", vis: LeagueVisibility.PRIVATE },
    { name: "Grupo de Treino Elite Curitiba", region: "PR", vis: LeagueVisibility.PRIVATE }
  ] as const;

  for (let l = 0; l < LEAGUE_DEFS.length; l++) {
    const def = LEAGUE_DEFS[l]!;
    const lpad = String(l + 1).padStart(2, "0");
    const leagueId = `vol_league_${lpad}`;
    const owner = users[(l * 3) % users.length]!;
    const admin = users[(l * 3 + 1) % users.length]!;
    const slug = `vol-${slugify(def.name)}`.slice(0, 80);

    await prisma.league.upsert({
      where: { id: leagueId },
      update: {
        slug,
        name: def.name,
        description: `Liga de volume (${def.region}) para testes de rankings, categorias, temporadas e torneios com chaveamento.`,
        ownerId: owner.id,
        visibility: def.vis,
        monthlyCoinCost: 200,
        billingStatus: LeagueBillingStatus.ACTIVE,
        lastBilledAt: daysFromNow(-5),
        billingExpiresAt: daysFromNow(25),
        billingCycleKey: `vol_league_${lpad}_cycle_v1`
      },
      create: {
        id: leagueId,
        slug,
        name: def.name,
        description: `Liga de volume (${def.region}) para testes de rankings, categorias, temporadas e torneios com chaveamento.`,
        ownerId: owner.id,
        visibility: def.vis,
        monthlyCoinCost: 200,
        billingStatus: LeagueBillingStatus.ACTIVE,
        lastBilledAt: daysFromNow(-5),
        billingExpiresAt: daysFromNow(25),
        billingCycleKey: `vol_league_${lpad}_cycle_v1`
      }
    });

    await prisma.leagueMember.upsert({
      where: { leagueId_userId: { leagueId, userId: owner.id } },
      update: { role: LeagueMemberRole.OWNER },
      create: { leagueId, userId: owner.id, role: LeagueMemberRole.OWNER }
    });
    await prisma.leagueMember.upsert({
      where: { leagueId_userId: { leagueId, userId: admin.id } },
      update: { role: LeagueMemberRole.ADMIN },
      create: { leagueId, userId: admin.id, role: LeagueMemberRole.ADMIN }
    });

    await prisma.leaguePointScheme.upsert({
      where: { id: `vol_lps_${lpad}` },
      update: { name: "Pontuação Padrão 2026", isDefault: true, rules: DEFAULT_LEAGUE_RULES },
      create: { id: `vol_lps_${lpad}`, leagueId, name: "Pontuação Padrão 2026", isDefault: true, rules: DEFAULT_LEAGUE_RULES }
    });

    const seasonId = `vol_season_${lpad}_2026`;
    await prisma.leagueSeason.upsert({
      where: { id: seasonId },
      update: { name: "2026", isActive: true },
      create: { id: seasonId, leagueId, name: "2026", isActive: true }
    });

    const catAbsMId = `vol_cat_${lpad}_abs_m`;
    const catAbsFId = `vol_cat_${lpad}_abs_f`;
    const catRatAId = `vol_cat_${lpad}_rat_a`;
    const catDoublesId = `vol_cat_${lpad}_doubles`;
    const catDefs = [
      { id: catAbsMId, code: "ABS_M", name: "Absoluto Masculino", format: MatchFormat.SINGLES, order: 1 },
      { id: catAbsFId, code: "ABS_F", name: "Absoluto Feminino", format: MatchFormat.SINGLES, order: 2 },
      { id: catRatAId, code: "RATING_A", name: "Rating A", format: MatchFormat.SINGLES, order: 3 },
      { id: catDoublesId, code: "DOUBLES", name: "Duplas Abertas", format: MatchFormat.DOUBLES, order: 4 }
    ];
    for (const c of catDefs) {
      await prisma.leagueCategory.upsert({
        where: { id: c.id },
        update: {
          code: c.code,
          name: c.name,
          displayOrder: c.order,
          matchFormat: c.format,
          awardsYearEndPrizes: c.order <= 3
        },
        create: {
          id: c.id,
          seasonId,
          code: c.code,
          name: c.name,
          displayOrder: c.order,
          matchFormat: c.format,
          awardsYearEndPrizes: c.order <= 3
        }
      });
    }

    // 16 league players per league
    const lpIds: string[] = [];
    for (let p = 0; p < 16; p++) {
      const ppad = String(p + 1).padStart(2, "0");
      const lpId = `vol_lp_${lpad}_${ppad}`;
      const u = users[(l * 5 + p) % users.length]!;
      const isLinked = p < 8;
      const birthYear = randInt(1978, 2008);

      await prisma.leaguePlayer.upsert({
        where: { id: lpId },
        update: {
          displayName: u.fullName,
          normalizedName: normalizeName(u.fullName),
          clubName: clubMeta[(l + p) % clubMeta.length]!.name.slice(0, 120),
          affiliation: u.city.federation,
          countryCode: "BR",
          birthDate: new Date(`${birthYear}-0${randInt(1, 9)}-${randInt(10, 28)}T00:00:00.000Z`),
          gender: u.gender,
          rating: u.rating,
          userId: isLinked ? u.id : null,
          linkStatus: isLinked ? LeaguePlayerLinkStatus.ACCEPTED : LeaguePlayerLinkStatus.UNLINKED
        },
        create: {
          id: lpId,
          leagueId,
          displayName: u.fullName,
          normalizedName: normalizeName(u.fullName),
          clubName: clubMeta[(l + p) % clubMeta.length]!.name.slice(0, 120),
          affiliation: u.city.federation,
          countryCode: "BR",
          birthDate: new Date(`${birthYear}-0${randInt(1, 9)}-${randInt(10, 28)}T00:00:00.000Z`),
          gender: u.gender,
          rating: u.rating,
          userId: isLinked ? u.id : null,
          linkStatus: isLinked ? LeaguePlayerLinkStatus.ACCEPTED : LeaguePlayerLinkStatus.UNLINKED
        }
      });
      lpIds.push(lpId);
    }

    // 2 completed MANUAL_RESULTS stages per league for rich rankings
    for (let st = 1; st <= 2; st++) {
      const stageId = `vol_stage_${lpad}_${st}`;
      const startsAt = daysFromNow(-60 + st * 22);
      await prisma.tournament.upsert({
        where: { id: stageId },
        update: {
          name: `${st}ª Etapa — ${def.name}`,
          location: `${owner.city.city}, ${owner.city.state}`,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 8 * 60 * 60 * 1000),
          status: TournamentStatus.COMPLETED,
          mode: TournamentMode.MANUAL_RESULTS,
          visibility: def.vis,
          stageNumber: st
        },
        create: {
          id: stageId,
          leagueId,
          seasonId,
          eventId: eventIds[(l * 2 + st) % eventIds.length]!,
          createdById: owner.id,
          stageNumber: st,
          name: `${st}ª Etapa — ${def.name}`,
          location: `${owner.city.city}, ${owner.city.state}`,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 8 * 60 * 60 * 1000),
          status: TournamentStatus.COMPLETED,
          mode: TournamentMode.MANUAL_RESULTS,
          visibility: def.vis
        }
      });

      const entryId = `vol_tce_${lpad}_${st}_abs_m`;
      await prisma.tournamentCategoryEntry.upsert({
        where: { id: entryId },
        update: {
          status: TournamentCategoryEntryStatus.ACTIVE,
          pointSchemeSnapshot: DEFAULT_LEAGUE_RULES,
          engineStatus: TournamentEngineStatus.COMPLETED,
          publishedAt: startsAt
        },
        create: {
          id: entryId,
          tournamentId: stageId,
          categoryId: catAbsMId,
          matchFormat: MatchFormat.SINGLES,
          displayOrder: 1,
          status: TournamentCategoryEntryStatus.ACTIVE,
          pointSchemeSnapshot: DEFAULT_LEAGUE_RULES,
          engineStatus: TournamentEngineStatus.COMPLETED,
          publishedAt: startsAt
        }
      });

      // Award results to 10 shuffled players
      const ordered = pickMany(lpIds, 10);
      const ptsByPlacement: Record<number, number> = {
        1: 150,
        2: 105,
        3: 70,
        4: 50,
        5: 30,
        6: 30,
        7: 30,
        8: 30,
        9: 15,
        10: 15
      };
      await prisma.tournamentResult.deleteMany({ where: { tournamentCategoryEntryId: entryId } });
      await prisma.tournamentResult.createMany({
        data: ordered.map((leaguePlayerId, idx) => ({
          id: `vol_tr_${lpad}_${st}_${idx + 1}`,
          tournamentCategoryEntryId: entryId,
          leaguePlayerId,
          placement: idx + 1,
          pointsAwarded: ptsByPlacement[idx + 1] ?? 10,
          isWalkover: idx === 9 && st === 2
        }))
      });
    }

    // 1 active MANAGED_BRACKET stage for first 4 leagues
    if (l < 4) {
      const stageId = `vol_stage_${lpad}_3_bracket`;
      const startsAt = daysFromNow(7 + l * 4);
      await prisma.tournament.upsert({
        where: { id: stageId },
        update: {
          name: `3ª Etapa (Ao Vivo) — ${def.name}`,
          location: `${owner.city.city}, ${owner.city.state}`,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 10 * 60 * 60 * 1000),
          status: TournamentStatus.IN_PROGRESS,
          mode: TournamentMode.MANAGED_BRACKET,
          visibility: def.vis,
          stageNumber: 3
        },
        create: {
          id: stageId,
          leagueId,
          seasonId,
          createdById: owner.id,
          stageNumber: 3,
          name: `3ª Etapa (Ao Vivo) — ${def.name}`,
          location: `${owner.city.city}, ${owner.city.state}`,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 10 * 60 * 60 * 1000),
          status: TournamentStatus.IN_PROGRESS,
          mode: TournamentMode.MANAGED_BRACKET,
          visibility: def.vis
        }
      });

      const entryId = `vol_tce_${lpad}_3_abs_m`;
      await prisma.tournamentCategoryEntry.upsert({
        where: { id: entryId },
        update: {
          format: TournamentFormat.GROUPS_AND_KNOCKOUT,
          seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
          hasThirdPlaceMatch: true,
          playersPerGroup: 4,
          advancingPerGroup: 2,
          stageSetRules: {
            defaultBestOf: 5,
            groupStage: 3,
            knockout: 5,
            final: 5,
            thirdPlace: 3
          },
          engineStatus: TournamentEngineStatus.GROUPS_IN_PROGRESS
        },
        create: {
          id: entryId,
          tournamentId: stageId,
          categoryId: catAbsMId,
          matchFormat: MatchFormat.SINGLES,
          displayOrder: 1,
          status: TournamentCategoryEntryStatus.ACTIVE,
          pointSchemeSnapshot: DEFAULT_LEAGUE_RULES,
          format: TournamentFormat.GROUPS_AND_KNOCKOUT,
          seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
          hasThirdPlaceMatch: true,
          playersPerGroup: 4,
          advancingPerGroup: 2,
          stageSetRules: {
            defaultBestOf: 5,
            groupStage: 3,
            knockout: 5,
            final: 5,
            thirdPlace: 3
          },
          engineStatus: TournamentEngineStatus.GROUPS_IN_PROGRESS
        }
      });

      await prisma.tournamentMatch.deleteMany({ where: { tournamentCategoryEntryId: entryId } });
      await prisma.tournamentParticipant.deleteMany({ where: { tournamentCategoryEntryId: entryId } });
      await prisma.tournamentGroup.deleteMany({ where: { tournamentCategoryEntryId: entryId } });

      const gAId = `vol_tg_${lpad}_a`;
      const gBId = `vol_tg_${lpad}_b`;
      await prisma.tournamentGroup.createMany({
        data: [
          { id: gAId, tournamentCategoryEntryId: entryId, name: "Group A", displayOrder: 0 },
          { id: gBId, tournamentCategoryEntryId: entryId, name: "Group B", displayOrder: 1 }
        ]
      });

      const partIds: string[] = [];
      await prisma.tournamentParticipant.createMany({
        data: lpIds.slice(0, 8).map((lpId, idx) => {
          const tpId = `vol_tp_${lpad}_${idx + 1}`;
          partIds.push(tpId);
          return {
            id: tpId,
            tournamentCategoryEntryId: entryId,
            leaguePlayerId: lpId,
            seedNumber: idx + 1,
            groupId: idx % 2 === 0 ? gAId : gBId
          };
        })
      });

      const matchRows = [];
      let mOrder = 1;
      for (const [gId, members] of [
        [gAId, [partIds[0]!, partIds[2]!, partIds[4]!, partIds[6]!]],
        [gBId, [partIds[1]!, partIds[3]!, partIds[5]!, partIds[7]!]]
      ] as const) {
        for (let a = 0; a < members.length; a++) {
          for (let b = a + 1; b < members.length; b++) {
            const done = mOrder % 2 === 1;
            const p1Wins = rng() > 0.4;
            matchRows.push({
              id: `vol_tm_${lpad}_g_${mOrder}`,
              tournamentCategoryEntryId: entryId,
              stageType: TournamentMatchStageType.GROUP,
              roundNumber: a + 1,
              matchOrder: mOrder,
              groupId: gId,
              player1Id: members[a]!,
              player2Id: members[b]!,
              winnerId: done ? (p1Wins ? members[a]! : members[b]!) : null,
              bestOfSets: 3,
              player1SetsWon: done ? (p1Wins ? 2 : 1) : 0,
              player2SetsWon: done ? (p1Wins ? 1 : 2) : 0,
              setScores: done
                ? [
                    { p1: 11, p2: 8 },
                    { p1: 9, p2: 11 },
                    { p1: p1Wins ? 11 : 7, p2: p1Wins ? 7 : 11 }
                  ]
                : undefined,
              tableNumber: `T${(mOrder % 8) + 1}`,
              matchTime: `${9 + (mOrder % 6)}:${mOrder % 2 === 0 ? "00" : "30"}`,
              status: done ? TournamentMatchStatus.COMPLETED : TournamentMatchStatus.PENDING
            });
            mOrder++;
          }
        }
      }
      await prisma.tournamentMatch.createMany({ data: matchRows });
    }
  }

  // 7. Standalone Tournaments (8 varied statuses/formats/visibilities)
  const STANDALONE_DEFS = [
    { name: "Copa Aberta Paulista de Verão", status: TournamentStatus.IN_PROGRESS, format: TournamentFormat.GROUPS_AND_KNOCKOUT, vis: LeagueVisibility.PUBLIC, offsetDays: 5 },
    { name: "Torneio Relâmpago Carioca", status: TournamentStatus.COMPLETED, format: TournamentFormat.ROUND_ROBIN_ONLY, vis: LeagueVisibility.PUBLIC, offsetDays: -14 },
    { name: "Desafio Noturno de Curitiba", status: TournamentStatus.IN_PROGRESS, format: TournamentFormat.SINGLE_ELIMINATION, vis: LeagueVisibility.PUBLIC, offsetDays: 10 },
    { name: "Open Feminino de BH", status: TournamentStatus.DRAFT, format: TournamentFormat.GROUPS_AND_KNOCKOUT, vis: LeagueVisibility.PUBLIC, offsetDays: 28 },
    { name: "Festival de Duplas Porto Alegre", status: TournamentStatus.COMPLETED, format: TournamentFormat.SINGLE_ELIMINATION, vis: LeagueVisibility.PUBLIC, offsetDays: -30 },
    { name: "Torneio Privado Amigos da Mesa", status: TournamentStatus.IN_PROGRESS, format: TournamentFormat.ROUND_ROBIN_ONLY, vis: LeagueVisibility.PRIVATE, offsetDays: 3 },
    { name: "Copa Floripa — Edição Cancelada", status: TournamentStatus.CANCELLED, format: TournamentFormat.GROUPS_AND_KNOCKOUT, vis: LeagueVisibility.PUBLIC, offsetDays: 12 },
    { name: "Clássico de Inverno 2025", status: TournamentStatus.ARCHIVED, format: TournamentFormat.GROUPS_AND_KNOCKOUT, vis: LeagueVisibility.PUBLIC, offsetDays: -95 }
  ] as const;

  for (let s = 0; s < STANDALONE_DEFS.length; s++) {
    const def = STANDALONE_DEFS[s]!;
    const spad = String(s + 1).padStart(2, "0");
    const tId = `vol_standalone_${spad}`;
    const creator = users[(s * 4) % users.length]!;
    const startsAt = daysFromNow(def.offsetDays);

    await prisma.tournament.upsert({
      where: { id: tId },
      update: {
        leagueId: null,
        seasonId: null,
        name: def.name,
        description: `Torneio avulso de volume #${spad} (${def.format}) para validação de filtros, busca e visualização pública.`,
        location: `${creator.city.city}, ${creator.city.state}`,
        imageUrl: EVENT_IMAGES[s % EVENT_IMAGES.length]!,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 12 * 60 * 60 * 1000),
        status: def.status,
        mode: TournamentMode.MANAGED_BRACKET,
        visibility: def.vis
      },
      create: {
        id: tId,
        leagueId: null,
        seasonId: null,
        createdById: creator.id,
        name: def.name,
        description: `Torneio avulso de volume #${spad} (${def.format}) para validação de filtros, busca e visualização pública.`,
        location: `${creator.city.city}, ${creator.city.state}`,
        imageUrl: EVENT_IMAGES[s % EVENT_IMAGES.length]!,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 12 * 60 * 60 * 1000),
        status: def.status,
        mode: TournamentMode.MANAGED_BRACKET,
        visibility: def.vis
      }
    });

    const entryId = `vol_st_entry_${spad}`;
    const engineStatus =
      def.status === TournamentStatus.COMPLETED || def.status === TournamentStatus.ARCHIVED
        ? TournamentEngineStatus.COMPLETED
        : def.status === TournamentStatus.IN_PROGRESS
          ? TournamentEngineStatus.GROUPS_IN_PROGRESS
          : TournamentEngineStatus.SETUP;

    await prisma.tournamentCategoryEntry.upsert({
      where: { id: entryId },
      update: {
        customCategoryName: s % 2 === 0 ? "Absoluto Individual" : "Duplas Mistas",
        customCategoryCode: s % 2 === 0 ? "ABS_IND" : "DUP_MIS",
        matchFormat: s % 2 === 0 ? MatchFormat.SINGLES : MatchFormat.DOUBLES,
        format: def.format,
        engineStatus
      },
      create: {
        id: entryId,
        tournamentId: tId,
        categoryId: null,
        customCategoryName: s % 2 === 0 ? "Absoluto Individual" : "Duplas Mistas",
        customCategoryCode: s % 2 === 0 ? "ABS_IND" : "DUP_MIS",
        matchFormat: s % 2 === 0 ? MatchFormat.SINGLES : MatchFormat.DOUBLES,
        displayOrder: 1,
        status: TournamentCategoryEntryStatus.ACTIVE,
        pointSchemeSnapshot: DEFAULT_LEAGUE_RULES,
        format: def.format,
        seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
        hasThirdPlaceMatch: true,
        playersPerGroup: 4,
        advancingPerGroup: 2,
        stageSetRules: { defaultBestOf: 5, groupStage: 3, knockout: 5, final: 5, thirdPlace: 3 },
        engineStatus
      }
    });

    await prisma.tournamentMatch.deleteMany({ where: { tournamentCategoryEntryId: entryId } });
    await prisma.tournamentParticipant.deleteMany({ where: { tournamentCategoryEntryId: entryId } });
    await prisma.tournamentGroup.deleteMany({ where: { tournamentCategoryEntryId: entryId } });

    const grpId = `vol_st_grp_${spad}`;
    await prisma.tournamentGroup.create({
      data: { id: grpId, tournamentCategoryEntryId: entryId, name: "Group A", displayOrder: 0 }
    });

    const playersSample = pickMany(users, 4);
    const pIds = playersSample.map((u, idx) => `vol_st_p_${spad}_${idx + 1}`);
    await prisma.tournamentParticipant.createMany({
      data: playersSample.map((u, idx) => ({
        id: pIds[idx]!,
        tournamentCategoryEntryId: entryId,
        guestDisplayName: u.fullName,
        guestClubName: clubMeta[(s + idx) % clubMeta.length]!.name.slice(0, 120),
        userId: u.id,
        linkStatus: LeaguePlayerLinkStatus.ACCEPTED,
        seedNumber: idx + 1,
        groupId: grpId
      }))
    });

    const isDone = def.status === TournamentStatus.COMPLETED || def.status === TournamentStatus.ARCHIVED;
    await prisma.tournamentMatch.createMany({
      data: [
        {
          id: `vol_st_m_${spad}_1`,
          tournamentCategoryEntryId: entryId,
          stageType: TournamentMatchStageType.GROUP,
          roundNumber: 1,
          matchOrder: 1,
          groupId: grpId,
          player1Id: pIds[0]!,
          player2Id: pIds[1]!,
          winnerId: isDone ? pIds[0]! : null,
          bestOfSets: 3,
          player1SetsWon: isDone ? 2 : 0,
          player2SetsWon: isDone ? 1 : 0,
          setScores: isDone ? [{ p1: 11, p2: 7 }, { p1: 8, p2: 11 }, { p1: 11, p2: 5 }] : undefined,
          tableNumber: "T1",
          matchTime: "10:00",
          status: isDone ? TournamentMatchStatus.COMPLETED : TournamentMatchStatus.PENDING
        },
        {
          id: `vol_st_m_${spad}_2`,
          tournamentCategoryEntryId: entryId,
          stageType: TournamentMatchStageType.GROUP,
          roundNumber: 1,
          matchOrder: 2,
          groupId: grpId,
          player1Id: pIds[2]!,
          player2Id: pIds[3]!,
          winnerId: isDone ? pIds[2]! : null,
          bestOfSets: 3,
          player1SetsWon: isDone ? 2 : 0,
          player2SetsWon: isDone ? 0 : 0,
          setScores: isDone ? [{ p1: 11, p2: 6 }, { p1: 11, p2: 9 }] : undefined,
          tableNumber: "T2",
          matchTime: "10:30",
          status: isDone ? TournamentMatchStatus.COMPLETED : TournamentMatchStatus.PENDING
        }
      ]
    });
  }

  // 8. Durable Matches & Scoreboard Sessions (35 matches)
  const MATCH_COUNT = 35;
  for (let i = 1; i <= MATCH_COUNT; i++) {
    const pad = String(i).padStart(2, "0");
    const matchId = `vol_match_${pad}`;
    const format = i % 5 === 0 ? MatchFormat.DOUBLES : MatchFormat.SINGLES;
    const bestOf = i % 3 === 0 ? 7 : i % 2 === 0 ? 5 : 3;
    const creator = users[(i - 1) % users.length]!;
    const opponent = users[(i + 9) % users.length]!;
    const partner1 = users[(i + 17) % users.length]!;
    const partner2 = users[(i + 23) % users.length]!;

    const status =
      i <= 24
        ? MatchStatus.FINISHED
        : i <= 28
          ? MatchStatus.IN_PROGRESS
          : i <= 31
            ? MatchStatus.READY
            : i <= 33
              ? MatchStatus.PENDING_CONFIRMATION
              : MatchStatus.CANCELLED;

    await prisma.match.upsert({
      where: { id: matchId },
      update: { format, bestOf, status },
      create: {
        id: matchId,
        createdById: creator.id,
        format,
        bestOf,
        status,
        createdAt: daysFromNow(-randInt(0, 45))
      }
    });

    await prisma.matchParticipant.deleteMany({ where: { matchId } });
    const participantsData =
      format === MatchFormat.SINGLES
        ? [
            {
              id: `vol_mp_${pad}_1`,
              matchId,
              team: 1,
              position: 1,
              participantType: ParticipantType.USER,
              userId: creator.id,
              displayName: creator.fullName
            },
            {
              id: `vol_mp_${pad}_2`,
              matchId,
              team: 2,
              position: 1,
              participantType: ParticipantType.USER,
              userId: opponent.id,
              displayName: opponent.fullName
            }
          ]
        : [
            {
              id: `vol_mp_${pad}_1`,
              matchId,
              team: 1,
              position: 1,
              participantType: ParticipantType.USER,
              userId: creator.id,
              displayName: creator.fullName
            },
            {
              id: `vol_mp_${pad}_2`,
              matchId,
              team: 1,
              position: 2,
              participantType: ParticipantType.USER,
              userId: partner1.id,
              displayName: partner1.fullName
            },
            {
              id: `vol_mp_${pad}_3`,
              matchId,
              team: 2,
              position: 1,
              participantType: ParticipantType.USER,
              userId: opponent.id,
              displayName: opponent.fullName
            },
            {
              id: `vol_mp_${pad}_4`,
              matchId,
              team: 2,
              position: 2,
              participantType: ParticipantType.USER,
              userId: partner2.id,
              displayName: partner2.fullName
            }
          ];

    await prisma.matchParticipant.createMany({ data: participantsData });

    if (status === MatchStatus.FINISHED) {
      await prisma.game.deleteMany({ where: { matchId } });
      const setsToWin = Math.ceil(bestOf / 2);
      let t1Wins = 0;
      let t2Wins = 0;
      let gNum = 1;
      const games = [];
      while (t1Wins < setsToWin && t2Wins < setsToWin) {
        const win1 = rng() > 0.45;
        if (win1) t1Wins++;
        else t2Wins++;
        const loserPts = randInt(4, 9);
        games.push({
          id: `vol_game_${pad}_${gNum}`,
          matchId,
          gameNumber: gNum,
          team1Points: win1 ? 11 : loserPts,
          team2Points: win1 ? loserPts : 11
        });
        gNum++;
      }
      await prisma.game.createMany({ data: games });
    }

    if (status === MatchStatus.FINISHED || status === MatchStatus.IN_PROGRESS) {
      const sbStatus =
        status === MatchStatus.IN_PROGRESS
          ? ScoreboardSessionStatus.LIVE
          : ScoreboardSessionStatus.FINISHED;
      await prisma.scoreboardSession.upsert({
        where: { matchId },
        update: {
          isPublic: status === MatchStatus.IN_PROGRESS ? i % 2 === 0 : true,
          status: sbStatus,
          endedAt: sbStatus === ScoreboardSessionStatus.FINISHED ? daysFromNow(-randInt(0, 30)) : null
        },
        create: {
          id: `vol_sb_${pad}`,
          matchId,
          createdById: creator.id,
          isPublic: status === MatchStatus.IN_PROGRESS ? i % 2 === 0 : true,
          status: sbStatus,
          endedAt: sbStatus === ScoreboardSessionStatus.FINISHED ? daysFromNow(-randInt(0, 30)) : null
        }
      });
    }

    if (i <= 3) {
      await prisma.matchArchive.upsert({
        where: { matchId_userId: { matchId, userId: creator.id } },
        update: {},
        create: { id: `vol_ma_${pad}`, matchId, userId: creator.id }
      });
    }
  }

  // 9. Support Tickets (15 tickets across types & statuses)
  const TICKET_TYPES = [
    SupportTicketType.SUPPORT,
    SupportTicketType.FEEDBACK,
    SupportTicketType.SUGGESTION
  ] as const;
  const TICKET_STATUSES = [
    SupportTicketStatus.OPEN,
    SupportTicketStatus.IN_PROGRESS,
    SupportTicketStatus.ANSWERED,
    SupportTicketStatus.CLOSED,
    SupportTicketStatus.CANCELLED
  ] as const;

  for (let i = 1; i <= 15; i++) {
    const pad = String(i).padStart(2, "0");
    const tId = `vol_ticket_${pad}`;
    const creator = users[(i * 2) % users.length]!;
    const status = TICKET_STATUSES[(i - 1) % TICKET_STATUSES.length]!;
    const type = TICKET_TYPES[(i - 1) % TICKET_TYPES.length]!;
    const isAnswered =
      status === SupportTicketStatus.ANSWERED || status === SupportTicketStatus.CLOSED;

    await prisma.supportTicket.upsert({
      where: { id: tId },
      update: {
        type,
        status,
        title: `[Volume #${pad}] ${type === SupportTicketType.SUGGESTION ? "Sugestão de melhoria no placar" : type === SupportTicketType.FEEDBACK ? "Feedback sobre torneios" : "Dúvida sobre inscrição"}`,
        description: `Ticket de teste de volume #${pad} criado para validar filtros, paginação e fluxo de atendimento no painel administrativo.`,
        answer: isAnswered ? "Obrigado pelo contato! Recebemos e já registramos sua solicitação." : null,
        answeredAt: isAnswered ? daysFromNow(-randInt(1, 10)) : null
      },
      create: {
        id: tId,
        createdById: creator.id,
        type,
        status,
        title: `[Volume #${pad}] ${type === SupportTicketType.SUGGESTION ? "Sugestão de melhoria no placar" : type === SupportTicketType.FEEDBACK ? "Feedback sobre torneios" : "Dúvida sobre inscrição"}`,
        description: `Ticket de teste de volume #${pad} criado para validar filtros, paginação e fluxo de atendimento no painel administrativo.`,
        answer: isAnswered ? "Obrigado pelo contato! Recebemos e já registramos sua solicitação." : null,
        answeredAt: isAnswered ? daysFromNow(-randInt(1, 10)) : null
      }
    });
  }

  // 10. Summary counts
  const [
    totalUsers,
    totalProfiles,
    totalFollows,
    totalClubs,
    totalEvents,
    totalLeagues,
    totalTournaments,
    totalMatches,
    totalTickets
  ] = await Promise.all([
    prisma.user.count(),
    prisma.profile.count(),
    prisma.userFollow.count(),
    prisma.club.count(),
    prisma.event.count(),
    prisma.league.count(),
    prisma.tournament.count(),
    prisma.match.count(),
    prisma.supportTicket.count()
  ]);

  console.log("Volume seed completed successfully:", {
    targetDb: getSafeDbHost(databaseUrl!),
    totalsInDb: {
      users: totalUsers,
      profiles: totalProfiles,
      follows: totalFollows,
      clubs: totalClubs,
      events: totalEvents,
      leagues: totalLeagues,
      tournaments: totalTournaments,
      matches: totalMatches,
      supportTickets: totalTickets
    }
  });
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
