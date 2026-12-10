import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AnnouncementStatus,
  ClubMemberRole,
  ClubMemberStatus,
  ClubStatus,
  EventStatus,
  LeagueBillingStatus,
  LeagueMemberRole,
  LeaguePlayerInviteStatus,
  LeaguePlayerLinkStatus,
  LeagueVisibility,
  MatchFormat,
  MatchStatus,
  ParticipantType,
  PrismaClient,
  ProfileStatus,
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
  throw new Error("DATABASE_URL is required to run prisma/seed.ts");
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });
const walletRepo = new PrismaWalletRepository(prisma);

type SeedPlayer = {
  id: string;
  clerkUserId: string;
  email: string;
  username: string;
  city: string;
  state: string;
  country: string;
  instagramUrl: string;
  description: string;
  preferredLocale: string;
  initialCoins: number;
};

const SEED_PLAYERS: SeedPlayer[] = [
  {
    id: "seed_user_rafael",
    clerkUserId: "seed_clerk_rafael",
    email: "rafael.pinheiros@rallies.dev",
    username: "rafael_pinheiros",
    city: "São Paulo",
    state: "SP",
    country: "Brazil",
    instagramUrl: "https://instagram.com/rafael_pinheiros_tt",
    description:
      "[Rafael Mendes]\n🏓 Shakehand | Destro | Avançado\nTreino diário na zona oeste de SP. Foco em top-spin de forehand e torneios estaduais da FPTM.",
    preferredLocale: "pt-BR",
    initialCoins: 450
  },
  {
    id: "seed_user_camila",
    clerkUserId: "seed_clerk_camila",
    email: "camila.carioca@rallies.dev",
    username: "camila_carioca",
    city: "Rio de Janeiro",
    state: "RJ",
    country: "Brazil",
    instagramUrl: "https://instagram.com/camila_carioca_tt",
    description:
      "[Camila Ferreira]\n🏓 Shakehand | Canhota | Elite / Pro\nAtleta federada no Rio de Janeiro. Organizo copas abertas na Tijuca e Zona Sul.",
    preferredLocale: "pt-BR",
    initialCoins: 600
  },
  {
    id: "seed_user_lucas",
    clerkUserId: "seed_clerk_lucas",
    email: "lucas.caneteiro@rallies.dev",
    username: "lucas_caneteiro",
    city: "Curitiba",
    state: "PR",
    country: "Brazil",
    instagramUrl: "https://instagram.com/lucas_caneteiro",
    description:
      "[Lucas Sato]\n🏓 Classineta (RPB) | Destro | Avançado\nCaneteiro moderno fã de contra-ataque perto da mesa. Sempre buscando sparrings em Curitiba.",
    preferredLocale: "pt-BR",
    initialCoins: 300
  },
  {
    id: "seed_user_beatriz",
    clerkUserId: "seed_clerk_beatriz",
    email: "beatriz.minas@rallies.dev",
    username: "beatriz_minas",
    city: "Belo Horizonte",
    state: "MG",
    country: "Brazil",
    instagramUrl: "https://instagram.com/beatriz_minas_tm",
    description:
      "[Beatriz Oliveira]\n🏓 Shakehand | Destra | Intermediário\nJogadora de liga amadora em BH e entusiasta de duplas mistas.",
    preferredLocale: "pt-BR",
    initialCoins: 250
  },
  {
    id: "seed_user_thiago",
    clerkUserId: "seed_clerk_thiago",
    email: "thiago.ilha@rallies.dev",
    username: "thiago_ilha",
    city: "Florianópolis",
    state: "SC",
    country: "Brazil",
    instagramUrl: "https://instagram.com/thiago_ilha_tt",
    description:
      "[Thiago Costa]\n🏓 Shakehand | Destro | Avançado\nTécnico e organizador de torneios regionais em Santa Catarina.",
    preferredLocale: "pt-BR",
    initialCoins: 400
  },
  {
    id: "seed_user_marina",
    clerkUserId: "seed_clerk_marina",
    email: "marina.gaucha@rallies.dev",
    username: "marina_gaucha",
    city: "Porto Alegre",
    state: "RS",
    country: "Brazil",
    instagramUrl: "https://instagram.com/marina_gaucha_tm",
    description:
      "[Marina Becker]\n🏓 Shakehand | Destra | Elite / Pro\nDefensora clássica (chopper) da liga gaúcha. Aberta para treinos e clínicas.",
    preferredLocale: "pt-BR",
    initialCoins: 350
  },
  {
    id: "seed_user_gabriel",
    clerkUserId: "seed_clerk_gabriel",
    email: "gabriel.recife@rallies.dev",
    username: "gabriel_recife",
    city: "Recife",
    state: "PE",
    country: "Brazil",
    instagramUrl: "https://instagram.com/gabriel_recife_tt",
    description:
      "[Gabriel Souza]\n🏓 Caneta Tradicional | Destro | Intermediário\nPromovendo o tênis de mesa universitário no Nordeste.",
    preferredLocale: "pt-BR",
    initialCoins: 200
  },
  {
    id: "seed_user_fernanda",
    clerkUserId: "seed_clerk_fernanda",
    email: "fernanda.campinas@rallies.dev",
    username: "fernanda_campinas",
    city: "Campinas",
    state: "SP",
    country: "Brazil",
    instagramUrl: "https://instagram.com/fernanda_campinas_tm",
    description:
      "[Fernanda Lima]\n🏓 Shakehand | Canhota | Intermediário\nJogadora do circuito do interior paulista e organizadora de etapas locais.",
    preferredLocale: "en",
    initialCoins: 320
  }
];

async function seed() {
  console.log("Seeding Rallies database with Brazilian test data...");

  for (const player of SEED_PLAYERS) {
    await prisma.user.upsert({
      where: { id: player.id },
      update: {
        email: player.email,
        clerkUserId: player.clerkUserId
      },
      create: {
        id: player.id,
        clerkUserId: player.clerkUserId,
        email: player.email
      }
    });

    await prisma.profile.upsert({
      where: { userId: player.id },
      update: {
        username: player.username,
        city: player.city,
        state: player.state,
        country: player.country,
        instagramUrl: player.instagramUrl,
        description: player.description,
        preferredLocale: player.preferredLocale,
        status: ProfileStatus.ACTIVE
      },
      create: {
        userId: player.id,
        username: player.username,
        city: player.city,
        state: player.state,
        country: player.country,
        instagramUrl: player.instagramUrl,
        description: player.description,
        preferredLocale: player.preferredLocale,
        status: ProfileStatus.ACTIVE
      }
    });

    await walletRepo.applyCredit({
      userId: player.id,
      amount: player.initialCoins,
      reason: "SEED_GRANT",
      referenceId: `seed_balance_${player.id}_v1`,
      description: `Initial seed grant for @${player.username}`
    });
  }

  // Grant 500 dev test coins to any existing non-seed user (e.g. your signed-in Clerk account)
  const realUsers = await prisma.user.findMany({
    where: {
      NOT: {
        id: { startsWith: "seed_user_" }
      }
    },
    select: { id: true, email: true }
  });

  for (const user of realUsers) {
    await walletRepo.applyCredit({
      userId: user.id,
      amount: 500,
      reason: "SEED_BONUS",
      referenceId: "seed_dev_bonus_v1",
      description: "Development testing bonus (500 Coins)"
    });
  }

  const clubs = [
    {
      id: "seed_club_paulista",
      name: "Centro Paulista de Tênis de Mesa",
      slug: "centro-paulista-tm",
      description:
        "12 mesas oficiais Tibhar, piso emborrachado olímpico, aulas em grupo e ranking semanal todas as quintas-feiras.",
      email: "contato@centropaulistatm.com.br",
      phone: "+55 11 99123-4567",
      instagramUrl: "https://instagram.com/centropaulistatm",
      country: "Brazil",
      state: "SP",
      city: "São Paulo",
      address: "Rua Pamplona, 1140 - Jardim Paulista",
      mapsUrl: "https://maps.google.com/?q=Rua+Pamplona+1140+Sao+Paulo",
      maxMembers: 160,
      ownerId: "seed_user_rafael",
      members: [
        { userId: "seed_user_rafael", role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_fernanda", role: ClubMemberRole.ADMIN, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_lucas", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_beatriz", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.REQUESTED }
      ],
      schedule: {
        id: "seed_sched_paulista_1",
        weekday: Weekday.THURSDAY,
        openTime: "18:30",
        closeTime: "22:30",
        label: "Ranking Semanal Aberto"
      },
      price: {
        id: "seed_price_paulista_1",
        title: "Day Use / Mesa Livre",
        description: "Acesso livre às mesas de treino durante o turno da noite.",
        price: "45.00"
      },
      announcement: {
        id: "seed_ann_paulista_1",
        title: "Inscrições abertas para a Liga Paulista de Verão",
        content: "As etapas começam no próximo mês com divisões A, B, C e Iniciante."
      }
    },
    {
      id: "seed_club_carioca",
      name: "Arena Carioca Ping Pong",
      slug: "arena-carioca-ping-pong",
      description:
        "Clube vibrante na Tijuca com 8 mesas Butterfly, climatização completa, treinos com robô e torneios de fim de semana.",
      email: "contato@arenacariocatt.com.br",
      phone: "+55 21 98234-5678",
      instagramUrl: "https://instagram.com/arenacariocatt",
      country: "Brazil",
      state: "RJ",
      city: "Rio de Janeiro",
      address: "Rua Conde de Bonfim, 480 - Tijuca",
      mapsUrl: "https://maps.google.com/?q=Rua+Conde+de+Bonfim+480+Rio+de+Janeiro",
      maxMembers: 120,
      ownerId: "seed_user_camila",
      members: [
        { userId: "seed_user_camila", role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_rafael", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_gabriel", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.REQUESTED }
      ],
      schedule: {
        id: "seed_sched_carioca_1",
        weekday: Weekday.SATURDAY,
        openTime: "09:00",
        closeTime: "16:00",
        label: "Torneio de Sábado & Sparring"
      },
      price: {
        id: "seed_price_carioca_1",
        title: "Mensalidade Sócio Atleta",
        description: "Treinos ilimitados de segunda a sábado.",
        price: "190.00"
      },
      announcement: {
        id: "seed_ann_carioca_1",
        title: "Clínica de saque e recepção com Camila Ferreira",
        content: "Sábado às 10h, vagas limitadas para 16 jogadores."
      }
    },
    {
      id: "seed_club_curitiba",
      name: "Nikkei Curitiba Tênis de Mesa",
      slug: "nikkei-curitiba-tm",
      description:
        "Tradição paranaense formando atletas de base e veteranos há mais de 30 anos em Curitiba.",
      email: "secretaria@nikkeicuritibatm.org.br",
      phone: "+55 41 99345-6789",
      instagramUrl: "https://instagram.com/nikkeicuritibatm",
      country: "Brazil",
      state: "PR",
      city: "Curitiba",
      address: "Av. das Torres, 2300 - Jardim das Américas",
      mapsUrl: null,
      maxMembers: 140,
      ownerId: "seed_user_lucas",
      members: [
        { userId: "seed_user_lucas", role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_thiago", role: ClubMemberRole.ADMIN, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_marina", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.ACTIVE }
      ],
      schedule: {
        id: "seed_sched_curitiba_1",
        weekday: Weekday.TUESDAY,
        openTime: "19:00",
        closeTime: "22:00",
        label: "Treino Adulto & Veteranos"
      },
      price: {
        id: "seed_price_curitiba_1",
        title: "Plano Mensal Completo",
        description: "Inclui participação no ranking interno mensal.",
        price: "165.00"
      },
      announcement: {
        id: "seed_ann_curitiba_1",
        title: "Troca de pisos na quadra principal concluída",
        content: "Novo piso vermelho aprovado para etapas estaduais."
      }
    },
    {
      id: "seed_club_bh",
      name: "Minas Top Spin Clube",
      slug: "minas-top-spin-clube",
      description:
        "Ponto de encontro dos mesatenistas de Belo Horizonte com ambiente acolhedor para iniciantes e avançados.",
      email: "ola@minastopspin.com.br",
      phone: "+55 31 99456-7890",
      instagramUrl: "https://instagram.com/minastopspin",
      country: "Brazil",
      state: "MG",
      city: "Belo Horizonte",
      address: "Av. do Contorno, 4120 - Funcionários",
      mapsUrl: null,
      maxMembers: 90,
      ownerId: "seed_user_beatriz",
      members: [
        { userId: "seed_user_beatriz", role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_rafael", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.ACTIVE }
      ],
      schedule: {
        id: "seed_sched_bh_1",
        weekday: Weekday.WEDNESDAY,
        openTime: "18:00",
        closeTime: "21:30",
        label: "Noite de Duplas & Desafios"
      },
      price: {
        id: "seed_price_bh_1",
        title: "Diária Avulsa",
        description: "Acesso por período de 3 horas.",
        price: "35.00"
      },
      announcement: {
        id: "seed_ann_bh_1",
        title: "Desafio Minas x São Paulo em Janeiro",
        content: "Confirme sua participação na secretaria do clube."
      }
    },
    {
      id: "seed_club_floripa",
      name: "Ilha da Magia Table Tennis",
      slug: "ilha-da-magia-tt",
      description:
        "Treinos técnicos na Lagoa da Conceição com vista para a lagoa, aulas individuais e ligas catarinenses.",
      email: "contato@ilhapong.com.br",
      phone: "+55 48 99567-8901",
      instagramUrl: null,
      country: "Brazil",
      state: "SC",
      city: "Florianópolis",
      address: "Rua Henrique Veras do Nascimento, 210 - Lagoa da Conceição",
      mapsUrl: null,
      maxMembers: 80,
      ownerId: "seed_user_thiago",
      members: [
        { userId: "seed_user_thiago", role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_marina", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.ACTIVE }
      ],
      schedule: {
        id: "seed_sched_floripa_1",
        weekday: Weekday.FRIDAY,
        openTime: "17:30",
        closeTime: "21:00",
        label: "Sexta do Ranking Catarinense"
      },
      price: {
        id: "seed_price_floripa_1",
        title: "Pacote 8 Sessões",
        description: "Válido por 60 dias para mesas livres.",
        price: "220.00"
      },
      announcement: {
        id: "seed_ann_floripa_1",
        title: "Aberto da Ilha com premiação recorde",
        content: "Confira as categorias disponíveis na aba de Eventos."
      }
    },
    {
      id: "seed_club_poa",
      name: "Sogipa Top Spin Gaúcho",
      slug: "sogipa-top-spin-gaucho",
      description:
        "Núcleo de rendimento e lazer em Porto Alegre com foco em defesa clássica, contra-ataque e formação juvenil.",
      email: "tm@topspingaucho.com.br",
      phone: null,
      instagramUrl: null,
      country: "Brazil",
      state: "RS",
      city: "Porto Alegre",
      address: "Rua Barão de Cotegipe, 415 - São João",
      mapsUrl: null,
      maxMembers: 110,
      ownerId: "seed_user_marina",
      members: [
        { userId: "seed_user_marina", role: ClubMemberRole.OWNER, status: ClubMemberStatus.ACTIVE },
        { userId: "seed_user_lucas", role: ClubMemberRole.MEMBER, status: ClubMemberStatus.ACTIVE }
      ],
      schedule: {
        id: "seed_sched_poa_1",
        weekday: Weekday.MONDAY,
        openTime: "19:00",
        closeTime: "22:00",
        label: "Treino Coletivo Gaúcho"
      },
      price: {
        id: "seed_price_poa_1",
        title: "Mensalidade Padrão",
        description: "Acesso 3x por semana.",
        price: "150.00"
      },
      announcement: {
        id: "seed_ann_poa_1",
        title: "Seletiva Estadual Sub-21 e Absoluto",
        content: "Treinos preparatórios abertos aos sábados pela manhã."
      }
    }
  ];

  for (const club of clubs) {
    await prisma.club.upsert({
      where: { id: club.id },
      update: {
        name: club.name,
        slug: club.slug,
        description: club.description,
        email: club.email,
        phone: club.phone,
        instagramUrl: club.instagramUrl,
        country: club.country,
        state: club.state,
        city: club.city,
        address: club.address,
        mapsUrl: club.mapsUrl,
        maxMembers: club.maxMembers,
        ownerId: club.ownerId,
        status: ClubStatus.ACTIVE
      },
      create: {
        id: club.id,
        name: club.name,
        slug: club.slug,
        description: club.description,
        email: club.email,
        phone: club.phone,
        instagramUrl: club.instagramUrl,
        country: club.country,
        state: club.state,
        city: club.city,
        address: club.address,
        mapsUrl: club.mapsUrl,
        maxMembers: club.maxMembers,
        ownerId: club.ownerId,
        status: ClubStatus.ACTIVE
      }
    });

    for (const member of club.members) {
      await prisma.clubMember.upsert({
        where: {
          clubId_userId: {
            clubId: club.id,
            userId: member.userId
          }
        },
        update: {
          role: member.role,
          status: member.status,
          joinedAt:
            member.status === ClubMemberStatus.ACTIVE
              ? new Date("2026-10-15T12:00:00.000Z")
              : null
        },
        create: {
          clubId: club.id,
          userId: member.userId,
          role: member.role,
          status: member.status,
          joinedAt:
            member.status === ClubMemberStatus.ACTIVE
              ? new Date("2026-10-15T12:00:00.000Z")
              : null
        }
      });
    }

    await prisma.clubSchedule.upsert({
      where: { id: club.schedule.id },
      update: {
        weekday: club.schedule.weekday,
        openTime: club.schedule.openTime,
        closeTime: club.schedule.closeTime,
        label: club.schedule.label
      },
      create: {
        id: club.schedule.id,
        clubId: club.id,
        weekday: club.schedule.weekday,
        openTime: club.schedule.openTime,
        closeTime: club.schedule.closeTime,
        label: club.schedule.label
      }
    });

    await prisma.clubPrice.upsert({
      where: { id: club.price.id },
      update: {
        title: club.price.title,
        description: club.price.description,
        price: club.price.price,
        currency: "BRL"
      },
      create: {
        id: club.price.id,
        clubId: club.id,
        title: club.price.title,
        description: club.price.description,
        price: club.price.price,
        currency: "BRL"
      }
    });

    await prisma.clubAnnouncement.upsert({
      where: { id: club.announcement.id },
      update: {
        title: club.announcement.title,
        content: club.announcement.content,
        isPinned: true,
        status: AnnouncementStatus.PUBLISHED
      },
      create: {
        id: club.announcement.id,
        clubId: club.id,
        createdById: club.ownerId,
        title: club.announcement.title,
        content: club.announcement.content,
        isPinned: true,
        status: AnnouncementStatus.PUBLISHED
      }
    });
  }

  const now = new Date();
  const hoursFromNow = (hours: number) =>
    new Date(now.getTime() + hours * 60 * 60 * 1000);
  const daysFromNow = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const eventTagSeeds = [
    {
      slug: "FREE",
      labelEn: "Free Entry",
      labelPtBr: "Entrada Gratuita",
      sortOrder: 1
    },
    {
      slug: "PAID_REGISTRATION",
      labelEn: "Paid Registration",
      labelPtBr: "Inscrição Paga",
      sortOrder: 2
    },
    {
      slug: "OFFICIAL_TOURNAMENT",
      labelEn: "Official Tournament",
      labelPtBr: "Torneio Oficial",
      sortOrder: 3
    },
    {
      slug: "COMMUNITY_OPEN",
      labelEn: "Community Open",
      labelPtBr: "Aberto à Comunidade",
      sortOrder: 4
    },
    {
      slug: "PRIZES_INCLUDED",
      labelEn: "Prizes Included",
      labelPtBr: "Com Premiação",
      sortOrder: 5
    },
    {
      slug: "COME_TO_WATCH",
      labelEn: "Come to Watch",
      labelPtBr: "Venha Assistir",
      sortOrder: 6
    },
    {
      slug: "SINGLES",
      labelEn: "Singles",
      labelPtBr: "Individual",
      sortOrder: 7
    },
    {
      slug: "DOUBLES",
      labelEn: "Doubles",
      labelPtBr: "Duplas",
      sortOrder: 8
    },
    {
      slug: "BEGINNER_FRIENDLY",
      labelEn: "Beginner Friendly",
      labelPtBr: "Iniciantes Bem-vindos",
      sortOrder: 9
    }
  ];

  const tagIdBySlug = new Map<string, string>();
  for (const tag of eventTagSeeds) {
    const upsertedTag = await prisma.eventTag.upsert({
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
    tagIdBySlug.set(tag.slug, upsertedTag.id);
  }

  const events = [
    {
      id: "seed_event_sp_masters",
      clubId: "seed_club_paulista",
      title: "Aberto de São Paulo — Copa Verão",
      description:
        "Etapa oficial com categorias Rating A, B, C, Absoluto Masculino/Feminino e Veteranos 40+. Bolas 3 estrelas oficiais e arbitragem completa.",
      imageUrl:
        "https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80",
      city: "São Paulo",
      state: "SP",
      country: "Brazil",
      address: "Rua Pamplona, 1140 - Jardim Paulista",
      mapsUrl: "https://maps.google.com/?q=Rua+Pamplona+1140+Sao+Paulo",
      externalUrl: "https://rallies.example.com/events/sp-masters",
      contactName: "Rafael Pinheiros",
      contactPhone: "+55 11 98765-4321",
      contactEmail: "contato@spmasters.example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage:
        "Olá! Gostaria de saber mais sobre as inscrições do Aberto de São Paulo.",
      startAt: daysFromNow(5),
      endAt: daysFromNow(6),
      createdById: "seed_user_rafael",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: daysFromNow(14),
      tagSlugs: ["PAID_REGISTRATION", "OFFICIAL_TOURNAMENT", "PRIZES_INCLUDED", "SINGLES"]
    },
    {
      id: "seed_event_rio_open",
      clubId: "seed_club_carioca",
      title: "Rio Open de Tênis de Mesa — Tijuca",
      description:
        "Torneio aberto carioca com fase de grupos + eliminatória simples e premiação em troféus e créditos Rallies.",
      imageUrl:
        "https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?auto=format&fit=crop&w=1200&q=80",
      city: "Rio de Janeiro",
      state: "RJ",
      country: "Brazil",
      address: "Rua Conde de Bonfim, 480 - Tijuca",
      mapsUrl: "https://maps.google.com/?q=Rua+Conde+de+Bonfim+480+Rio+de+Janeiro",
      externalUrl: "https://rallies.example.com/events/rio-open",
      contactName: "Camila Ribeiro",
      contactPhone: "+55 21 99123-4567",
      contactEmail: "rioopen@example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage:
        "Oi Camila! Quero confirmar minha categoria no Rio Open de Tênis de Mesa.",
      startAt: daysFromNow(9),
      endAt: daysFromNow(10),
      createdById: "seed_user_camila",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: daysFromNow(15),
      tagSlugs: ["PAID_REGISTRATION", "PRIZES_INCLUDED", "COME_TO_WATCH", "SINGLES"]
    },
    {
      id: "seed_event_curitiba_grand_prix",
      clubId: "seed_club_curitiba",
      title: "Grand Prix Sul Brasileiro — Etapa Curitiba",
      description:
        "Competição interestadual reunindo clubes do Paraná, Santa Catarina e Rio Grande do Sul em 16 mesas profissionais.",
      imageUrl:
        "https://images.unsplash.com/photo-1611251135345-18c56206b863?auto=format&fit=crop&w=1200&q=80",
      city: "Curitiba",
      state: "PR",
      country: "Brazil",
      address: "Av. das Torres, 2300 - Jardim das Américas",
      mapsUrl: "https://maps.google.com/?q=Av+das+Torres+2300+Curitiba",
      externalUrl: "https://rallies.example.com/events/gp-curitiba",
      contactName: "Lucas Caneteiro",
      contactPhone: "+55 41 99888-1122",
      contactEmail: "gpcuritiba@example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage:
        "Olá! Tenho interesse em participar do Grand Prix Sul Brasileiro.",
      startAt: daysFromNow(18),
      endAt: daysFromNow(19),
      createdById: "seed_user_lucas",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: daysFromNow(20),
      tagSlugs: ["OFFICIAL_TOURNAMENT", "PRIZES_INCLUDED", "SINGLES", "DOUBLES"]
    },
    {
      id: "seed_event_poa_live_showdown",
      clubId: "seed_club_poa",
      title: "Liga Gaúcha Ao Vivo — Rodada Final",
      description:
        "Transmissão aberta e disputa de equipes acontecendo agora no ginásio principal em Porto Alegre. Entrada livre para espectadores!",
      imageUrl:
        "https://images.unsplash.com/photo-1558365849-6ebd8b0454b2?auto=format&fit=crop&w=1200&q=80",
      city: "Porto Alegre",
      state: "RS",
      country: "Brazil",
      address: "Rua José de Alencar, 910 - Menino Deus",
      mapsUrl: "https://maps.google.com/?q=Porto+Alegre+Menino+Deus",
      externalUrl: "https://rallies.example.com/events/liga-gaucha",
      contactName: "Fernanda Costa",
      contactPhone: "+55 51 98444-3322",
      contactEmail: "ligagaucha@example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage: "Olá! O ginásio está aberto para assistir aos jogos agora?",
      startAt: hoursFromNow(-4),
      endAt: hoursFromNow(8),
      createdById: "seed_user_fernanda",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: daysFromNow(5),
      tagSlugs: ["FREE", "OFFICIAL_TOURNAMENT", "COME_TO_WATCH", "DOUBLES"]
    },
    {
      id: "seed_event_sp_ranking",
      clubId: "seed_club_paulista",
      title: "Desafio Noturno Paulista — Divisões Livres",
      description:
        "Torneio rápido de noite em melhor de 5 sets com subida e descida de grupos. Ideal para treinar ritmo de competição.",
      imageUrl:
        "https://images.unsplash.com/photo-1511067007398-7e4b90cfa4bc?auto=format&fit=crop&w=1200&q=80",
      city: "São Paulo",
      state: "SP",
      country: "Brazil",
      address: "Rua Pamplona, 1140 - Jardim Paulista",
      mapsUrl: "https://maps.google.com/?q=Rua+Pamplona+1140+Sao+Paulo",
      externalUrl: null,
      contactName: "Rafael Pinheiros",
      contactPhone: "+55 11 98765-4321",
      contactEmail: "noturno@spclub.example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage: null,
      startAt: hoursFromNow(-2),
      endAt: hoursFromNow(4),
      createdById: "seed_user_rafael",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null,
      tagSlugs: ["COMMUNITY_OPEN", "SINGLES", "BEGINNER_FRIENDLY"]
    },
    {
      id: "seed_event_floripa_lagoa",
      clubId: "seed_club_floripa",
      title: "Torneio da Ilha — Lagoa Open",
      description:
        "Edição especial em Florianópolis com categorias iniciante, intermediário, duplas sorteadas e absoluto.",
      imageUrl:
        "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80",
      city: "Florianópolis",
      state: "SC",
      country: "Brazil",
      address: "Rua Henrique Veras do Nascimento, 210 - Lagoa da Conceição",
      mapsUrl: "https://maps.google.com/?q=Lagoa+da+Conceicao+Florianopolis",
      externalUrl: "https://rallies.example.com/events/lagoa-open",
      contactName: "Thiago Mendes",
      contactPhone: "+55 48 99111-2233",
      contactEmail: "lagoaopen@example.com",
      whatsappEnabled: false,
      whatsappDefaultMessage: null,
      startAt: daysFromNow(12),
      endAt: daysFromNow(13),
      createdById: "seed_user_thiago",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null,
      tagSlugs: ["FREE", "COMMUNITY_OPEN", "DOUBLES", "BEGINNER_FRIENDLY"]
    },
    {
      id: "seed_event_bh_copa",
      clubId: "seed_club_bh",
      title: "Copa Horizonte de Duplas & Individuais",
      description:
        "Evento clássico mineiro com foco em integração entre clubes da região metropolitana de BH e premiação por categoria.",
      imageUrl:
        "https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1200&q=80",
      city: "Belo Horizonte",
      state: "MG",
      country: "Brazil",
      address: "Av. do Contorno, 4120 - Funcionários",
      mapsUrl: "https://maps.google.com/?q=Av+do+Contorno+4120+Belo+Horizonte",
      externalUrl: "https://rallies.example.com/events/copa-horizonte",
      contactName: "Beatriz Almeida",
      contactPhone: "+55 31 99222-4455",
      contactEmail: "copahorizonte@example.com",
      whatsappEnabled: true,
      whatsappDefaultMessage: "Olá Beatriz! Quero inscrever minha dupla na Copa Horizonte.",
      startAt: daysFromNow(24),
      endAt: daysFromNow(25),
      createdById: "seed_user_beatriz",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null,
      tagSlugs: ["PAID_REGISTRATION", "PRIZES_INCLUDED", "SINGLES", "DOUBLES"]
    },
    {
      id: "seed_event_recife_nordeste",
      clubId: null,
      title: "Circuito Universitário do Recife — Encerrado",
      description:
        "Edição encerrada do aberto universitário e amador de Pernambuco no Ginásio Poliesportivo da Boa Viagem com pódio completo.",
      imageUrl:
        "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80",
      city: "Recife",
      state: "PE",
      country: "Brazil",
      address: "Av. Boa Viagem, 1500 - Boa Viagem",
      mapsUrl: "https://maps.google.com/?q=Av+Boa+Viagem+1500+Recife",
      externalUrl: "https://rallies.example.com/events/recife-resultados",
      contactName: "Gabriel Souza",
      contactPhone: "+55 81 99333-7788",
      contactEmail: "recife@example.com",
      whatsappEnabled: false,
      whatsappDefaultMessage: null,
      startAt: daysFromNow(-8),
      endAt: daysFromNow(-7),
      createdById: "seed_user_gabriel",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null,
      tagSlugs: ["FREE", "COMMUNITY_OPEN", "COME_TO_WATCH", "SINGLES"]
    },
    {
      id: "seed_event_santos_classic",
      clubId: null,
      title: "Clássico Litoral Paulista — Edição Anterior",
      description:
        "Torneio realizado na Arena Santos com mais de 90 mesa-tenistas de todo o estado.",
      imageUrl:
        "https://images.unsplash.com/photo-1526232761682-d26e03ac148e?auto=format&fit=crop&w=1200&q=80",
      city: "Santos",
      state: "SP",
      country: "Brazil",
      address: "Av. Rangel Pestana, 184 - Vila Mathias",
      mapsUrl: "https://maps.google.com/?q=Arena+Santos",
      externalUrl: null,
      contactName: "Rafael Pinheiros",
      contactPhone: null,
      contactEmail: "santos@example.com",
      whatsappEnabled: false,
      whatsappDefaultMessage: null,
      startAt: daysFromNow(-16),
      endAt: daysFromNow(-15),
      createdById: "seed_user_rafael",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null,
      tagSlugs: ["PAID_REGISTRATION", "OFFICIAL_TOURNAMENT", "PRIZES_INCLUDED"]
    },
    {
      id: "seed_event_campinas_draft",
      clubId: null,
      title: "Etapa Interior Campinas (Rascunho)",
      description:
        "Evento ainda em planejamento para validar que rascunhos não aparecem na busca pública.",
      imageUrl:
        "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=1200&q=80",
      city: "Campinas",
      state: "SP",
      country: "Brazil",
      address: "Av. Norte-Sul, 900 - Cambuí",
      mapsUrl: null,
      externalUrl: null,
      contactName: "Fernanda Costa",
      contactPhone: null,
      contactEmail: null,
      whatsappEnabled: false,
      whatsappDefaultMessage: null,
      startAt: daysFromNow(30),
      endAt: daysFromNow(31),
      createdById: "seed_user_fernanda",
      status: EventStatus.DRAFT,
      isBoosted: false,
      boostedUntil: null,
      tagSlugs: ["COMMUNITY_OPEN", "BEGINNER_FRIENDLY"]
    }
  ];

  for (const event of events) {
    await prisma.event.upsert({
      where: { id: event.id },
      update: {
        clubId: event.clubId,
        title: event.title,
        description: event.description,
        imageUrl: event.imageUrl,
        city: event.city,
        state: event.state,
        country: event.country,
        address: event.address,
        mapsUrl: event.mapsUrl,
        externalUrl: event.externalUrl,
        contactName: event.contactName,
        contactPhone: event.contactPhone,
        contactEmail: event.contactEmail,
        whatsappEnabled: event.whatsappEnabled,
        whatsappDefaultMessage: event.whatsappDefaultMessage,
        startAt: event.startAt,
        endAt: event.endAt,
        createdById: event.createdById,
        status: event.status,
        isBoosted: event.isBoosted,
        boostedUntil: event.boostedUntil
      },
      create: {
        id: event.id,
        clubId: event.clubId,
        title: event.title,
        description: event.description,
        imageUrl: event.imageUrl,
        city: event.city,
        state: event.state,
        country: event.country,
        address: event.address,
        mapsUrl: event.mapsUrl,
        externalUrl: event.externalUrl,
        contactName: event.contactName,
        contactPhone: event.contactPhone,
        contactEmail: event.contactEmail,
        whatsappEnabled: event.whatsappEnabled,
        whatsappDefaultMessage: event.whatsappDefaultMessage,
        startAt: event.startAt,
        endAt: event.endAt,
        createdById: event.createdById,
        status: event.status,
        isBoosted: event.isBoosted,
        boostedUntil: event.boostedUntil
      }
    });

    await prisma.eventTagAssignment.deleteMany({
      where: { eventId: event.id }
    });
    const tagIds = event.tagSlugs
      .map((slug) => tagIdBySlug.get(slug))
      .filter((id): id is string => Boolean(id));
    if (tagIds.length > 0) {
      await prisma.eventTagAssignment.createMany({
        data: tagIds.map((tagId) => ({ eventId: event.id, tagId })),
        skipDuplicates: true
      });
    }
  }

  // Sample finished matches for scoreboard/profile history readiness
  await prisma.match.upsert({
    where: { id: "seed_match_singles_1" },
    update: {
      status: MatchStatus.FINISHED,
      bestOf: 5
    },
    create: {
      id: "seed_match_singles_1",
      createdById: "seed_user_rafael",
      format: MatchFormat.SINGLES,
      bestOf: 5,
      status: MatchStatus.FINISHED
    }
  });

  const singlesParticipants = [
    {
      id: "seed_mp_1",
      matchId: "seed_match_singles_1",
      team: 1,
      position: 1,
      participantType: ParticipantType.USER,
      userId: "seed_user_rafael",
      displayName: "@rafael_pinheiros"
    },
    {
      id: "seed_mp_2",
      matchId: "seed_match_singles_1",
      team: 2,
      position: 1,
      participantType: ParticipantType.USER,
      userId: "seed_user_lucas",
      displayName: "@lucas_caneteiro"
    }
  ];

  for (const participant of singlesParticipants) {
    await prisma.matchParticipant.upsert({
      where: { id: participant.id },
      update: { displayName: participant.displayName },
      create: participant
    });
  }

  const singlesGames = [
    { id: "seed_game_1", matchId: "seed_match_singles_1", gameNumber: 1, team1Points: 11, team2Points: 8 },
    { id: "seed_game_2", matchId: "seed_match_singles_1", gameNumber: 2, team1Points: 9, team2Points: 11 },
    { id: "seed_game_3", matchId: "seed_match_singles_1", gameNumber: 3, team1Points: 11, team2Points: 6 },
    { id: "seed_game_4", matchId: "seed_match_singles_1", gameNumber: 4, team1Points: 12, team2Points: 10 }
  ];

  for (const game of singlesGames) {
    await prisma.game.upsert({
      where: {
        matchId_gameNumber: {
          matchId: game.matchId,
          gameNumber: game.gameNumber
        }
      },
      update: {
        team1Points: game.team1Points,
        team2Points: game.team2Points
      },
      create: game
    });
  }

  // Leagues & Tournaments Part 1 seed data
  const defaultLeagueRules = {
    placements: {
      "1": 150,
      "2": 105,
      "3": 50,
      "5": 30
    },
    participation: 10
  };

  await prisma.league.upsert({
    where: { id: "seed_league_nipo" },
    update: {
      slug: "liga-nipo-brasileira",
      name: "Liga Nipo-Brasileira de Tênis de Mesa",
      description:
        "Circuito oficial multi-etapas com categorias individuais, duplas mistas e divisão iniciante no estado de São Paulo.",
      ownerId: "seed_user_rafael",
      visibility: LeagueVisibility.PUBLIC,
      monthlyCoinCost: 200,
      billingStatus: LeagueBillingStatus.ACTIVE,
      lastBilledAt: now,
      billingExpiresAt: daysFromNow(30),
      billingCycleKey: "seed_league_nipo_cycle_v1"
    },
    create: {
      id: "seed_league_nipo",
      slug: "liga-nipo-brasileira",
      name: "Liga Nipo-Brasileira de Tênis de Mesa",
      description:
        "Circuito oficial multi-etapas com categorias individuais, duplas mistas e divisão iniciante no estado de São Paulo.",
      ownerId: "seed_user_rafael",
      visibility: LeagueVisibility.PUBLIC,
      monthlyCoinCost: 200,
      billingStatus: LeagueBillingStatus.ACTIVE,
      lastBilledAt: now,
      billingExpiresAt: daysFromNow(30),
      billingCycleKey: "seed_league_nipo_cycle_v1"
    }
  });

  const leagueMembers = [
    { id: "seed_lm_rafael", leagueId: "seed_league_nipo", userId: "seed_user_rafael", role: LeagueMemberRole.OWNER },
    { id: "seed_lm_fernanda", leagueId: "seed_league_nipo", userId: "seed_user_fernanda", role: LeagueMemberRole.ADMIN }
  ];

  for (const member of leagueMembers) {
    await prisma.leagueMember.upsert({
      where: {
        leagueId_userId: { leagueId: member.leagueId, userId: member.userId }
      },
      update: { role: member.role },
      create: member
    });
  }

  await prisma.leaguePointScheme.upsert({
    where: { id: "seed_lps_nipo_default" },
    update: {
      name: "Padrão Etapas 2026",
      isDefault: true,
      rules: defaultLeagueRules
    },
    create: {
      id: "seed_lps_nipo_default",
      leagueId: "seed_league_nipo",
      name: "Padrão Etapas 2026",
      isDefault: true,
      rules: defaultLeagueRules
    }
  });

  await prisma.leagueSeason.upsert({
    where: { id: "seed_season_nipo_2026" },
    update: {
      name: "2026",
      isActive: true
    },
    create: {
      id: "seed_season_nipo_2026",
      leagueId: "seed_league_nipo",
      name: "2026",
      isActive: true
    }
  });

  const leagueCategories = [
    {
      id: "seed_cat_elite_m",
      seasonId: "seed_season_nipo_2026",
      code: "ELITE_M",
      name: "Absoluto Masculino",
      description: "Categoria principal individual aberta.",
      displayOrder: 1,
      awardsYearEndPrizes: true,
      matchFormat: MatchFormat.SINGLES
    },
    {
      id: "seed_cat_duplas_mista",
      seasonId: "seed_season_nipo_2026",
      code: "DUPLAS_MISTA",
      name: "Duplas Mistas",
      description: "Duplas com pontuação compartilhada para ambos os parceiros.",
      displayOrder: 2,
      awardsYearEndPrizes: true,
      matchFormat: MatchFormat.DOUBLES
    },
    {
      id: "seed_cat_iniciante",
      seasonId: "seed_season_nipo_2026",
      code: "INICIANTE",
      name: "Iniciante",
      description: "Categoria formativa sem premiação anual acumulada.",
      displayOrder: 3,
      awardsYearEndPrizes: false,
      matchFormat: MatchFormat.SINGLES
    }
  ];

  for (const category of leagueCategories) {
    await prisma.leagueCategory.upsert({
      where: { id: category.id },
      update: {
        code: category.code,
        name: category.name,
        description: category.description,
        displayOrder: category.displayOrder,
        awardsYearEndPrizes: category.awardsYearEndPrizes,
        matchFormat: category.matchFormat
      },
      create: category
    });
  }

  const normalizeSeedName = (value: string) =>
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const leaguePlayers = [
    { id: "seed_lp_kenji", displayName: "Kenji Takahashi", clubName: "Centro Paulista TM", affiliation: "FPTM", countryCode: "BR", userId: null, linkStatus: LeaguePlayerLinkStatus.UNLINKED },
    { id: "seed_lp_rafael", displayName: "Rafael Mendes", clubName: "Centro Paulista TM", affiliation: "FPTM", countryCode: "BR", userId: "seed_user_rafael", linkStatus: LeaguePlayerLinkStatus.ACCEPTED },
    { id: "seed_lp_lucas", displayName: "Lucas Sato", clubName: "Nikkei Curitiba TM", affiliation: "FTMP", countryCode: "BR", userId: "seed_user_lucas", linkStatus: LeaguePlayerLinkStatus.PENDING },
    { id: "seed_lp_camila", displayName: "Camila Ferreira", clubName: "Arena Carioca", affiliation: "FTERJ", countryCode: "BR", userId: null, linkStatus: LeaguePlayerLinkStatus.UNLINKED },
    { id: "seed_lp_beatriz", displayName: "Beatriz Oliveira", clubName: "Minas Top Spin", affiliation: "FTMMG", countryCode: "BR", userId: null, linkStatus: LeaguePlayerLinkStatus.UNLINKED },
    { id: "seed_lp_thiago", displayName: "Thiago Costa", clubName: "Ilha da Magia TT", affiliation: "FCATEME", countryCode: "BR", userId: null, linkStatus: LeaguePlayerLinkStatus.UNLINKED },
    { id: "seed_lp_marina", displayName: "Marina Becker", clubName: "Sogipa Gaúcho", affiliation: "FTMRGS", countryCode: "BR", userId: null, linkStatus: LeaguePlayerLinkStatus.UNLINKED },
    { id: "seed_lp_gabriel", displayName: "Gabriel Souza", clubName: "Recife Universitário", affiliation: "FPETM", countryCode: "BR", userId: null, linkStatus: LeaguePlayerLinkStatus.UNLINKED }
  ];

  for (const player of leaguePlayers) {
    await prisma.leaguePlayer.upsert({
      where: { id: player.id },
      update: {
        displayName: player.displayName,
        normalizedName: normalizeSeedName(player.displayName),
        clubName: player.clubName,
        affiliation: player.affiliation,
        countryCode: player.countryCode,
        userId: player.userId,
        linkStatus: player.linkStatus
      },
      create: {
        id: player.id,
        leagueId: "seed_league_nipo",
        displayName: player.displayName,
        normalizedName: normalizeSeedName(player.displayName),
        clubName: player.clubName,
        affiliation: player.affiliation,
        countryCode: player.countryCode,
        userId: player.userId,
        linkStatus: player.linkStatus
      }
    });
  }

  await prisma.leaguePlayerInvite.upsert({
    where: { id: "seed_lpi_rafael" },
    update: {
      status: LeaguePlayerInviteStatus.ACCEPTED,
      respondedAt: now
    },
    create: {
      id: "seed_lpi_rafael",
      leaguePlayerId: "seed_lp_rafael",
      invitedUserId: "seed_user_rafael",
      invitedByUserId: "seed_user_rafael",
      status: LeaguePlayerInviteStatus.ACCEPTED,
      respondedAt: now
    }
  });

  await prisma.leaguePlayerInvite.upsert({
    where: { id: "seed_lpi_lucas" },
    update: {
      status: LeaguePlayerInviteStatus.PENDING,
      respondedAt: null
    },
    create: {
      id: "seed_lpi_lucas",
      leaguePlayerId: "seed_lp_lucas",
      invitedUserId: "seed_user_lucas",
      invitedByUserId: "seed_user_rafael",
      status: LeaguePlayerInviteStatus.PENDING
    }
  });

  const stages = [
    {
      id: "seed_stage_nipo_1",
      stageNumber: 1,
      name: "1ª Etapa — São Paulo",
      location: "São Paulo, SP",
      startsAt: daysFromNow(-45),
      status: TournamentStatus.COMPLETED
    },
    {
      id: "seed_stage_nipo_2",
      stageNumber: 2,
      name: "2ª Etapa — Campinas",
      location: "Campinas, SP",
      startsAt: daysFromNow(-15),
      status: TournamentStatus.COMPLETED
    }
  ];

  for (const stage of stages) {
    await prisma.tournament.upsert({
      where: { id: stage.id },
      update: {
        stageNumber: stage.stageNumber,
        name: stage.name,
        location: stage.location,
        startsAt: stage.startsAt,
        status: stage.status,
        mode: TournamentMode.MANUAL_RESULTS
      },
      create: {
        id: stage.id,
        leagueId: "seed_league_nipo",
        seasonId: "seed_season_nipo_2026",
        createdById: "seed_user_rafael",
        stageNumber: stage.stageNumber,
        name: stage.name,
        location: stage.location,
        startsAt: stage.startsAt,
        status: stage.status,
        mode: TournamentMode.MANUAL_RESULTS
      }
    });
  }

  const stageEntries = [
    {
      id: "seed_tce_s1_elite",
      tournamentId: "seed_stage_nipo_1",
      categoryId: "seed_cat_elite_m",
      status: TournamentCategoryEntryStatus.ACTIVE,
      results: [
        { id: "seed_tr_1", leaguePlayerId: "seed_lp_kenji", partnerPlayerId: null, placement: 1, pointsAwarded: 150, isWalkover: false },
        { id: "seed_tr_2", leaguePlayerId: "seed_lp_rafael", partnerPlayerId: null, placement: 2, pointsAwarded: 105, isWalkover: false },
        { id: "seed_tr_3", leaguePlayerId: "seed_lp_lucas", partnerPlayerId: null, placement: 3, pointsAwarded: 50, isWalkover: false },
        { id: "seed_tr_4", leaguePlayerId: "seed_lp_thiago", partnerPlayerId: null, placement: 3, pointsAwarded: 50, isWalkover: false },
        { id: "seed_tr_5", leaguePlayerId: "seed_lp_gabriel", partnerPlayerId: null, placement: 5, pointsAwarded: 30, isWalkover: false }
      ]
    },
    {
      id: "seed_tce_s2_elite",
      tournamentId: "seed_stage_nipo_2",
      categoryId: "seed_cat_elite_m",
      status: TournamentCategoryEntryStatus.ACTIVE,
      results: [
        { id: "seed_tr_6", leaguePlayerId: "seed_lp_rafael", partnerPlayerId: null, placement: 1, pointsAwarded: 150, isWalkover: false },
        { id: "seed_tr_7", leaguePlayerId: "seed_lp_kenji", partnerPlayerId: null, placement: 2, pointsAwarded: 105, isWalkover: false },
        { id: "seed_tr_8", leaguePlayerId: "seed_lp_thiago", partnerPlayerId: null, placement: 3, pointsAwarded: 50, isWalkover: false },
        { id: "seed_tr_9", leaguePlayerId: "seed_lp_lucas", partnerPlayerId: null, placement: 5, pointsAwarded: 30, isWalkover: false },
        { id: "seed_tr_10", leaguePlayerId: "seed_lp_gabriel", partnerPlayerId: null, placement: 9, pointsAwarded: 0, isWalkover: true }
      ]
    },
    {
      id: "seed_tce_s1_duplas",
      tournamentId: "seed_stage_nipo_1",
      categoryId: "seed_cat_duplas_mista",
      status: TournamentCategoryEntryStatus.ACTIVE,
      results: [
        { id: "seed_tr_11", leaguePlayerId: "seed_lp_rafael", partnerPlayerId: "seed_lp_camila", placement: 1, pointsAwarded: 150, isWalkover: false },
        { id: "seed_tr_12", leaguePlayerId: "seed_lp_lucas", partnerPlayerId: "seed_lp_beatriz", placement: 2, pointsAwarded: 105, isWalkover: false },
        { id: "seed_tr_13", leaguePlayerId: "seed_lp_thiago", partnerPlayerId: "seed_lp_marina", placement: 3, pointsAwarded: 50, isWalkover: false }
      ]
    },
    {
      id: "seed_tce_s2_duplas",
      tournamentId: "seed_stage_nipo_2",
      categoryId: "seed_cat_duplas_mista",
      status: TournamentCategoryEntryStatus.ACTIVE,
      results: [
        { id: "seed_tr_14", leaguePlayerId: "seed_lp_kenji", partnerPlayerId: "seed_lp_marina", placement: 1, pointsAwarded: 150, isWalkover: false },
        { id: "seed_tr_15", leaguePlayerId: "seed_lp_rafael", partnerPlayerId: "seed_lp_camila", placement: 2, pointsAwarded: 105, isWalkover: false }
      ]
    },
    {
      id: "seed_tce_s1_iniciante",
      tournamentId: "seed_stage_nipo_1",
      categoryId: "seed_cat_iniciante",
      status: TournamentCategoryEntryStatus.ACTIVE,
      results: [
        { id: "seed_tr_16", leaguePlayerId: "seed_lp_gabriel", partnerPlayerId: null, placement: 1, pointsAwarded: 150, isWalkover: false },
        { id: "seed_tr_17", leaguePlayerId: "seed_lp_beatriz", partnerPlayerId: null, placement: 2, pointsAwarded: 105, isWalkover: false }
      ]
    },
    {
      id: "seed_tce_s2_iniciante",
      tournamentId: "seed_stage_nipo_2",
      categoryId: "seed_cat_iniciante",
      status: TournamentCategoryEntryStatus.CANCELLED_NO_QUORUM,
      results: []
    }
  ];

  for (const entry of stageEntries) {
    await prisma.tournamentCategoryEntry.upsert({
      where: {
        tournamentId_categoryId: {
          tournamentId: entry.tournamentId,
          categoryId: entry.categoryId
        }
      },
      update: {
        status: entry.status,
        pointSchemeSnapshot: defaultLeagueRules
      },
      create: {
        id: entry.id,
        tournamentId: entry.tournamentId,
        categoryId: entry.categoryId,
        status: entry.status,
        pointSchemeSnapshot: defaultLeagueRules
      }
    });

    await prisma.tournamentResult.deleteMany({
      where: { tournamentCategoryEntryId: entry.id }
    });

    if (entry.results.length > 0) {
      await prisma.tournamentResult.createMany({
        data: entry.results.map((r) => ({
          id: r.id,
          tournamentCategoryEntryId: entry.id,
          leaguePlayerId: r.leaguePlayerId,
          partnerPlayerId: r.partnerPlayerId,
          placement: r.placement,
          pointsAwarded: r.pointsAwarded,
          isWalkover: r.isWalkover
        }))
      });
    }
  }

  // Part 3 Seed: Managed Bracket stage with Group Stage + Crossover Knockout
  await prisma.tournament.upsert({
    where: { id: "seed_stage_nipo_3_bracket" },
    update: {
      stageNumber: 3,
      name: "3ª Etapa — Santos (Chaves Automáticas)",
      location: "Santos, SP",
      startsAt: daysFromNow(7),
      status: TournamentStatus.IN_PROGRESS,
      mode: TournamentMode.MANAGED_BRACKET
    },
    create: {
      id: "seed_stage_nipo_3_bracket",
      leagueId: "seed_league_nipo",
      seasonId: "seed_season_nipo_2026",
      createdById: "seed_user_rafael",
      stageNumber: 3,
      name: "3ª Etapa — Santos (Chaves Automáticas)",
      location: "Santos, SP",
      startsAt: daysFromNow(7),
      status: TournamentStatus.IN_PROGRESS,
      mode: TournamentMode.MANAGED_BRACKET
    }
  });

  const seedBracketEntryId = "seed_tce_s3_elite";
  await prisma.tournamentCategoryEntry.upsert({
    where: {
      tournamentId_categoryId: {
        tournamentId: "seed_stage_nipo_3_bracket",
        categoryId: "seed_cat_elite_m"
      }
    },
    update: {
      status: TournamentCategoryEntryStatus.ACTIVE,
      pointSchemeSnapshot: defaultLeagueRules,
      format: TournamentFormat.GROUPS_AND_KNOCKOUT,
      seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
      hasThirdPlaceMatch: true,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      stageSetRules: {
        defaultBestOf: 5,
        groupStage: 3,
        knockout: 5,
        final: 5,
        thirdPlace: 3
      },
      engineStatus: TournamentEngineStatus.KNOCKOUT_IN_PROGRESS
    },
    create: {
      id: seedBracketEntryId,
      tournamentId: "seed_stage_nipo_3_bracket",
      categoryId: "seed_cat_elite_m",
      status: TournamentCategoryEntryStatus.ACTIVE,
      pointSchemeSnapshot: defaultLeagueRules,
      format: TournamentFormat.GROUPS_AND_KNOCKOUT,
      seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
      hasThirdPlaceMatch: true,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      stageSetRules: {
        defaultBestOf: 5,
        groupStage: 3,
        knockout: 5,
        final: 5,
        thirdPlace: 3
      },
      engineStatus: TournamentEngineStatus.KNOCKOUT_IN_PROGRESS
    }
  });

  await prisma.tournamentMatch.deleteMany({
    where: { tournamentCategoryEntryId: seedBracketEntryId }
  });
  await prisma.tournamentParticipant.deleteMany({
    where: { tournamentCategoryEntryId: seedBracketEntryId }
  });
  await prisma.tournamentGroup.deleteMany({
    where: { tournamentCategoryEntryId: seedBracketEntryId }
  });

  await prisma.tournamentGroup.createMany({
    data: [
      {
        id: "seed_tg_s3_a",
        tournamentCategoryEntryId: seedBracketEntryId,
        name: "Group A",
        displayOrder: 0
      },
      {
        id: "seed_tg_s3_b",
        tournamentCategoryEntryId: seedBracketEntryId,
        name: "Group B",
        displayOrder: 1
      }
    ]
  });

  await prisma.tournamentParticipant.createMany({
    data: [
      {
        id: "seed_tp_s3_rafael",
        tournamentCategoryEntryId: seedBracketEntryId,
        leaguePlayerId: "seed_lp_rafael",
        seedNumber: 1,
        groupId: "seed_tg_s3_a"
      },
      {
        id: "seed_tp_s3_lucas",
        tournamentCategoryEntryId: seedBracketEntryId,
        leaguePlayerId: "seed_lp_lucas",
        seedNumber: 4,
        groupId: "seed_tg_s3_a"
      },
      {
        id: "seed_tp_s3_gabriel",
        tournamentCategoryEntryId: seedBracketEntryId,
        leaguePlayerId: "seed_lp_gabriel",
        seedNumber: null,
        groupId: "seed_tg_s3_a"
      },
      {
        id: "seed_tp_s3_kenji",
        tournamentCategoryEntryId: seedBracketEntryId,
        leaguePlayerId: "seed_lp_kenji",
        seedNumber: 2,
        groupId: "seed_tg_s3_b"
      },
      {
        id: "seed_tp_s3_thiago",
        tournamentCategoryEntryId: seedBracketEntryId,
        leaguePlayerId: "seed_lp_thiago",
        seedNumber: 3,
        groupId: "seed_tg_s3_b"
      },
      {
        id: "seed_tp_s3_camila",
        tournamentCategoryEntryId: seedBracketEntryId,
        leaguePlayerId: "seed_lp_camila",
        seedNumber: null,
        groupId: "seed_tg_s3_b"
      }
    ]
  });

  // Final and Third Place created first so semifinals can link nextMatchId / loserNextMatchId
  await prisma.tournamentMatch.create({
    data: {
      id: "seed_tm_s3_final",
      tournamentCategoryEntryId: seedBracketEntryId,
      stageType: TournamentMatchStageType.KNOCKOUT,
      roundNumber: 2,
      matchOrder: 1,
      bestOfSets: 5,
      status: TournamentMatchStatus.PENDING
    }
  });

  await prisma.tournamentMatch.create({
    data: {
      id: "seed_tm_s3_third",
      tournamentCategoryEntryId: seedBracketEntryId,
      stageType: TournamentMatchStageType.THIRD_PLACE,
      roundNumber: 2,
      matchOrder: 2,
      bestOfSets: 3,
      status: TournamentMatchStatus.PENDING
    }
  });

  await prisma.tournamentMatch.createMany({
    data: [
      {
        id: "seed_tm_s3_ga_1",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 1,
        matchOrder: 1,
        groupId: "seed_tg_s3_a",
        player1Id: "seed_tp_s3_rafael",
        player2Id: "seed_tp_s3_lucas",
        winnerId: "seed_tp_s3_rafael",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 1,
        setScores: [
          { p1: 11, p2: 8 },
          { p1: 9, p2: 11 },
          { p1: 11, p2: 6 }
        ],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_tm_s3_ga_2",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 2,
        matchOrder: 2,
        groupId: "seed_tg_s3_a",
        player1Id: "seed_tp_s3_rafael",
        player2Id: "seed_tp_s3_gabriel",
        winnerId: "seed_tp_s3_rafael",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [
          { p1: 11, p2: 5 },
          { p1: 11, p2: 7 }
        ],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_tm_s3_ga_3",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 3,
        matchOrder: 3,
        groupId: "seed_tg_s3_a",
        player1Id: "seed_tp_s3_lucas",
        player2Id: "seed_tp_s3_gabriel",
        winnerId: "seed_tp_s3_lucas",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [
          { p1: 11, p2: 6 },
          { p1: 11, p2: 8 }
        ],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_tm_s3_gb_1",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 1,
        matchOrder: 1,
        groupId: "seed_tg_s3_b",
        player1Id: "seed_tp_s3_kenji",
        player2Id: "seed_tp_s3_thiago",
        winnerId: "seed_tp_s3_kenji",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [
          { p1: 11, p2: 7 },
          { p1: 11, p2: 9 }
        ],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_tm_s3_gb_2",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 2,
        matchOrder: 2,
        groupId: "seed_tg_s3_b",
        player1Id: "seed_tp_s3_kenji",
        player2Id: "seed_tp_s3_camila",
        winnerId: "seed_tp_s3_kenji",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [
          { p1: 11, p2: 4 },
          { p1: 11, p2: 6 }
        ],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_tm_s3_gb_3",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 3,
        matchOrder: 3,
        groupId: "seed_tg_s3_b",
        player1Id: "seed_tp_s3_thiago",
        player2Id: "seed_tp_s3_camila",
        winnerId: "seed_tp_s3_thiago",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 1,
        setScores: [
          { p1: 11, p2: 9 },
          { p1: 8, p2: 11 },
          { p1: 11, p2: 7 }
        ],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_tm_s3_sf_1",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.KNOCKOUT,
        roundNumber: 1,
        matchOrder: 1,
        player1Id: "seed_tp_s3_rafael",
        player2Id: "seed_tp_s3_thiago",
        bestOfSets: 5,
        status: TournamentMatchStatus.PENDING,
        nextMatchId: "seed_tm_s3_final",
        nextMatchSlot: 1,
        loserNextMatchId: "seed_tm_s3_third",
        loserNextMatchSlot: 1
      },
      {
        id: "seed_tm_s3_sf_2",
        tournamentCategoryEntryId: seedBracketEntryId,
        stageType: TournamentMatchStageType.KNOCKOUT,
        roundNumber: 1,
        matchOrder: 2,
        player1Id: "seed_tp_s3_kenji",
        player2Id: "seed_tp_s3_lucas",
        bestOfSets: 5,
        status: TournamentMatchStatus.PENDING,
        nextMatchId: "seed_tm_s3_final",
        nextMatchSlot: 2,
        loserNextMatchId: "seed_tm_s3_third",
        loserNextMatchSlot: 2
      }
    ]
  });

  // 9. Standalone Tournament (not linked to any league) with 2 categories
  await prisma.tournament.upsert({
    where: { id: "seed_standalone_copa_sp" },
    update: {
      leagueId: null,
      seasonId: null,
      name: "Copa Aberta São Paulo — Torneio Avulso",
      description:
        "Torneio aberto independente com fase de grupos, cruzamento olímpico e disputa de 3º lugar.",
      location: "Ginásio do Ibirapuera, São Paulo, SP",
      startsAt: daysFromNow(14),
      status: TournamentStatus.IN_PROGRESS,
      mode: TournamentMode.MANAGED_BRACKET,
      visibility: LeagueVisibility.PUBLIC
    },
    create: {
      id: "seed_standalone_copa_sp",
      leagueId: null,
      seasonId: null,
      createdById: "seed_user_rafael",
      name: "Copa Aberta São Paulo — Torneio Avulso",
      description:
        "Torneio aberto independente com fase de grupos, cruzamento olímpico e disputa de 3º lugar.",
      location: "Ginásio do Ibirapuera, São Paulo, SP",
      startsAt: daysFromNow(14),
      status: TournamentStatus.IN_PROGRESS,
      mode: TournamentMode.MANAGED_BRACKET,
      visibility: LeagueVisibility.PUBLIC
    }
  });

  await prisma.tournamentCategoryEntry.upsert({
    where: { id: "seed_standalone_entry_singles" },
    update: {
      customCategoryName: "Absoluto Individual",
      customCategoryCode: "ABS_IND",
      matchFormat: MatchFormat.SINGLES,
      displayOrder: 1,
      status: TournamentCategoryEntryStatus.ACTIVE,
      pointSchemeSnapshot: defaultLeagueRules,
      format: TournamentFormat.GROUPS_AND_KNOCKOUT,
      seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
      hasThirdPlaceMatch: true,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      stageSetRules: {
        defaultBestOf: 5,
        groupStage: 3,
        knockout: 5,
        final: 5,
        thirdPlace: 3
      },
      engineStatus: TournamentEngineStatus.KNOCKOUT_IN_PROGRESS
    },
    create: {
      id: "seed_standalone_entry_singles",
      tournamentId: "seed_standalone_copa_sp",
      categoryId: null,
      customCategoryName: "Absoluto Individual",
      customCategoryCode: "ABS_IND",
      matchFormat: MatchFormat.SINGLES,
      displayOrder: 1,
      status: TournamentCategoryEntryStatus.ACTIVE,
      pointSchemeSnapshot: defaultLeagueRules,
      format: TournamentFormat.GROUPS_AND_KNOCKOUT,
      seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
      hasThirdPlaceMatch: true,
      playersPerGroup: 3,
      advancingPerGroup: 2,
      stageSetRules: {
        defaultBestOf: 5,
        groupStage: 3,
        knockout: 5,
        final: 5,
        thirdPlace: 3
      },
      engineStatus: TournamentEngineStatus.KNOCKOUT_IN_PROGRESS
    }
  });

  await prisma.tournamentCategoryEntry.upsert({
    where: { id: "seed_standalone_entry_doubles" },
    update: {
      customCategoryName: "Duplas Mistas",
      customCategoryCode: "DUP_MIS",
      matchFormat: MatchFormat.DOUBLES,
      displayOrder: 2,
      status: TournamentCategoryEntryStatus.ACTIVE,
      pointSchemeSnapshot: defaultLeagueRules,
      format: TournamentFormat.SINGLE_ELIMINATION,
      seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
      hasThirdPlaceMatch: false,
      stageSetRules: {
        defaultBestOf: 5,
        knockout: 5,
        final: 5
      },
      engineStatus: TournamentEngineStatus.SETUP
    },
    create: {
      id: "seed_standalone_entry_doubles",
      tournamentId: "seed_standalone_copa_sp",
      categoryId: null,
      customCategoryName: "Duplas Mistas",
      customCategoryCode: "DUP_MIS",
      matchFormat: MatchFormat.DOUBLES,
      displayOrder: 2,
      status: TournamentCategoryEntryStatus.ACTIVE,
      pointSchemeSnapshot: defaultLeagueRules,
      format: TournamentFormat.SINGLE_ELIMINATION,
      seedingMode: TournamentSeedingMode.SEEDED_SNAKE,
      hasThirdPlaceMatch: false,
      stageSetRules: {
        defaultBestOf: 5,
        knockout: 5,
        final: 5
      },
      engineStatus: TournamentEngineStatus.SETUP
    }
  });

  await prisma.tournamentMatch.deleteMany({
    where: { tournamentCategoryEntryId: "seed_standalone_entry_singles" }
  });
  await prisma.tournamentParticipant.deleteMany({
    where: { tournamentCategoryEntryId: "seed_standalone_entry_singles" }
  });
  await prisma.tournamentGroup.deleteMany({
    where: { tournamentCategoryEntryId: "seed_standalone_entry_singles" }
  });

  await prisma.tournamentGroup.createMany({
    data: [
      {
        id: "seed_st_grp_a",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        name: "Group A",
        displayOrder: 1
      },
      {
        id: "seed_st_grp_b",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        name: "Group B",
        displayOrder: 2
      }
    ]
  });

  await prisma.tournamentParticipant.createMany({
    data: [
      {
        id: "seed_st_p1",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        guestDisplayName: "Hugo Silva",
        guestClubName: "São Caetano TM",
        seedNumber: 1,
        groupId: "seed_st_grp_a"
      },
      {
        id: "seed_st_p2",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        guestDisplayName: "Bruna Almeida",
        guestClubName: "Itaim Keiko",
        seedNumber: 4,
        groupId: "seed_st_grp_a"
      },
      {
        id: "seed_st_p3",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        guestDisplayName: "Felipe Rocha",
        guestClubName: "Osasco TT",
        groupId: "seed_st_grp_a"
      },
      {
        id: "seed_st_p4",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        guestDisplayName: "Vitor Santos",
        guestClubName: "Bauru Tênis de Mesa",
        seedNumber: 2,
        groupId: "seed_st_grp_b"
      },
      {
        id: "seed_st_p5",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        guestDisplayName: "Daniela Ribeiro",
        guestClubName: "Santo André TM",
        seedNumber: 3,
        groupId: "seed_st_grp_b"
      },
      {
        id: "seed_st_p6",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        guestDisplayName: "Caio Nogueira",
        guestClubName: "Pinheiros",
        groupId: "seed_st_grp_b"
      }
    ]
  });

  await prisma.tournamentMatch.create({
    data: {
      id: "seed_st_m_final",
      tournamentCategoryEntryId: "seed_standalone_entry_singles",
      stageType: TournamentMatchStageType.KNOCKOUT,
      roundNumber: 2,
      matchOrder: 1,
      bestOfSets: 5,
      status: TournamentMatchStatus.PENDING
    }
  });
  await prisma.tournamentMatch.create({
    data: {
      id: "seed_st_m_third",
      tournamentCategoryEntryId: "seed_standalone_entry_singles",
      stageType: TournamentMatchStageType.THIRD_PLACE,
      roundNumber: 2,
      matchOrder: 2,
      bestOfSets: 3,
      status: TournamentMatchStatus.PENDING
    }
  });
  await prisma.tournamentMatch.createMany({
    data: [
      {
        id: "seed_st_ga_1",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 1,
        matchOrder: 1,
        groupId: "seed_st_grp_a",
        player1Id: "seed_st_p1",
        player2Id: "seed_st_p2",
        winnerId: "seed_st_p1",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [{ p1: 11, p2: 6 }, { p1: 11, p2: 8 }],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_st_ga_2",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 2,
        matchOrder: 2,
        groupId: "seed_st_grp_a",
        player1Id: "seed_st_p1",
        player2Id: "seed_st_p3",
        winnerId: "seed_st_p1",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [{ p1: 11, p2: 5 }, { p1: 11, p2: 4 }],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_st_ga_3",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 3,
        matchOrder: 3,
        groupId: "seed_st_grp_a",
        player1Id: "seed_st_p2",
        player2Id: "seed_st_p3",
        winnerId: "seed_st_p2",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 1,
        setScores: [{ p1: 11, p2: 9 }, { p1: 8, p2: 11 }, { p1: 11, p2: 7 }],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_st_gb_1",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 1,
        matchOrder: 1,
        groupId: "seed_st_grp_b",
        player1Id: "seed_st_p4",
        player2Id: "seed_st_p5",
        winnerId: "seed_st_p4",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [{ p1: 11, p2: 7 }, { p1: 11, p2: 9 }],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_st_gb_2",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 2,
        matchOrder: 2,
        groupId: "seed_st_grp_b",
        player1Id: "seed_st_p4",
        player2Id: "seed_st_p6",
        winnerId: "seed_st_p4",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [{ p1: 11, p2: 4 }, { p1: 11, p2: 5 }],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_st_gb_3",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.GROUP,
        roundNumber: 3,
        matchOrder: 3,
        groupId: "seed_st_grp_b",
        player1Id: "seed_st_p5",
        player2Id: "seed_st_p6",
        winnerId: "seed_st_p5",
        bestOfSets: 3,
        player1SetsWon: 2,
        player2SetsWon: 0,
        setScores: [{ p1: 11, p2: 6 }, { p1: 11, p2: 8 }],
        status: TournamentMatchStatus.COMPLETED
      },
      {
        id: "seed_st_sf_1",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.KNOCKOUT,
        roundNumber: 1,
        matchOrder: 1,
        player1Id: "seed_st_p1",
        player2Id: "seed_st_p5",
        bestOfSets: 5,
        status: TournamentMatchStatus.PENDING,
        nextMatchId: "seed_st_m_final",
        nextMatchSlot: 1,
        loserNextMatchId: "seed_st_m_third",
        loserNextMatchSlot: 1
      },
      {
        id: "seed_st_sf_2",
        tournamentCategoryEntryId: "seed_standalone_entry_singles",
        stageType: TournamentMatchStageType.KNOCKOUT,
        roundNumber: 1,
        matchOrder: 2,
        player1Id: "seed_st_p4",
        player2Id: "seed_st_p2",
        bestOfSets: 5,
        status: TournamentMatchStatus.PENDING,
        nextMatchId: "seed_st_m_final",
        nextMatchSlot: 2,
        loserNextMatchId: "seed_st_m_third",
        loserNextMatchSlot: 2
      }
    ]
  });

  const [
    totalUsers,
    totalProfiles,
    totalClubs,
    totalEvents,
    totalWallets,
    totalLedgerEntries,
    totalMatches,
    totalLeagues
  ] = await Promise.all([
    prisma.user.count(),
    prisma.profile.count(),
    prisma.club.count(),
    prisma.event.count(),
    prisma.wallet.count(),
    prisma.ledgerEntry.count(),
    prisma.match.count(),
    prisma.league.count()
  ]);

  console.log("Seed completed successfully:", {
    users: totalUsers,
    profiles: totalProfiles,
    clubs: totalClubs,
    events: totalEvents,
    wallets: totalWallets,
    ledgerEntries: totalLedgerEntries,
    matches: totalMatches,
    leagues: totalLeagues,
    realDevUsersCredited: realUsers.length
  });
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
