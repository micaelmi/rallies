import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AnnouncementStatus,
  ClubMemberRole,
  ClubMemberStatus,
  ClubStatus,
  EventStatus,
  MatchFormat,
  MatchStatus,
  ParticipantType,
  PrismaClient,
  ProfileStatus,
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

  const events = [
    {
      id: "seed_event_sp_masters",
      clubId: "seed_club_paulista",
      title: "Aberto de São Paulo — Copa Verão 2026",
      description:
        "Etapa oficial com categorias Rating A, B, C, Absoluto Masculino/Feminino e Veteranos 40+. Bolas 3 estrelas Butterfly.",
      city: "São Paulo",
      state: "SP",
      country: "Brazil",
      address: "Rua Pamplona, 1140 - Jardim Paulista",
      startAt: new Date("2026-12-12T09:00:00.000Z"),
      endAt: new Date("2026-12-13T19:00:00.000Z"),
      createdById: "seed_user_rafael",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: new Date("2026-12-13T23:59:59.000Z")
    },
    {
      id: "seed_event_rio_open",
      clubId: "seed_club_carioca",
      title: "Rio Open de Tênis de Mesa — Tijuca",
      description:
        "Torneio aberto carioca com fase de grupos + eliminatória simples e premiação em troféus e créditos Rallies.",
      city: "Rio de Janeiro",
      state: "RJ",
      country: "Brazil",
      address: "Rua Conde de Bonfim, 480 - Tijuca",
      startAt: new Date("2026-12-19T09:00:00.000Z"),
      endAt: new Date("2026-12-20T18:00:00.000Z"),
      createdById: "seed_user_camila",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: new Date("2026-12-20T23:59:59.000Z")
    },
    {
      id: "seed_event_curitiba_grand_prix",
      clubId: "seed_club_curitiba",
      title: "Grand Prix Sul Brasileiro — Etapa Curitiba",
      description:
        "Competição interestadual reunindo clubes do Paraná, Santa Catarina e Rio Grande do Sul em 16 mesas.",
      city: "Curitiba",
      state: "PR",
      country: "Brazil",
      address: "Av. das Torres, 2300 - Jardim das Américas",
      startAt: new Date("2027-01-16T08:30:00.000Z"),
      endAt: new Date("2027-01-17T19:00:00.000Z"),
      createdById: "seed_user_lucas",
      status: EventStatus.PUBLISHED,
      isBoosted: true,
      boostedUntil: new Date("2027-01-17T23:59:59.000Z")
    },
    {
      id: "seed_event_sp_ranking",
      clubId: "seed_club_paulista",
      title: "Desafio Noturno Paulista — Divisões Livres",
      description:
        "Torneio rápido de quinta-feira à noite em melhor de 5 sets com subida e descida de grupos.",
      city: "São Paulo",
      state: "SP",
      country: "Brazil",
      address: "Rua Pamplona, 1140 - Jardim Paulista",
      startAt: new Date("2026-12-03T19:00:00.000Z"),
      endAt: new Date("2026-12-03T22:30:00.000Z"),
      createdById: "seed_user_rafael",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null
    },
    {
      id: "seed_event_floripa_lagoa",
      clubId: "seed_club_floripa",
      title: "Torneio da Ilha — Lagoa Open",
      description:
        "Edição de verão em Florianópolis com categorias iniciante, intermediário, duplas sorteadas e absoluto.",
      city: "Florianópolis",
      state: "SC",
      country: "Brazil",
      address: "Rua Henrique Veras do Nascimento, 210 - Lagoa da Conceição",
      startAt: new Date("2027-01-09T09:00:00.000Z"),
      endAt: new Date("2027-01-09T18:00:00.000Z"),
      createdById: "seed_user_thiago",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null
    },
    {
      id: "seed_event_bh_copa",
      clubId: "seed_club_bh",
      title: "Copa Horizonte de Duplas & Individuais",
      description:
        "Evento clássico mineiro com foco em integração entre clubes da região metropolitana de BH.",
      city: "Belo Horizonte",
      state: "MG",
      country: "Brazil",
      address: "Av. do Contorno, 4120 - Funcionários",
      startAt: new Date("2027-01-23T09:00:00.000Z"),
      endAt: new Date("2027-01-24T17:00:00.000Z"),
      createdById: "seed_user_beatriz",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null
    },
    {
      id: "seed_event_recife_nordeste",
      clubId: null,
      title: "Circuito Universitário do Recife",
      description:
        "Aberto universitário e amador de Pernambuco no Ginásio Poliesportivo da Boa Viagem.",
      city: "Recife",
      state: "PE",
      country: "Brazil",
      address: "Av. Boa Viagem, 1500 - Boa Viagem",
      startAt: new Date("2027-02-06T09:00:00.000Z"),
      endAt: new Date("2027-02-06T18:30:00.000Z"),
      createdById: "seed_user_gabriel",
      status: EventStatus.PUBLISHED,
      isBoosted: false,
      boostedUntil: null
    },
    {
      id: "seed_event_campinas_draft",
      clubId: null,
      title: "Etapa Interior Campinas (Rascunho)",
      description:
        "Evento ainda em planejamento para validar que rascunhos não aparecem na busca pública.",
      city: "Campinas",
      state: "SP",
      country: "Brazil",
      address: "Av. Norte-Sul, 900 - Cambuí",
      startAt: new Date("2027-02-20T09:00:00.000Z"),
      endAt: new Date("2027-02-20T18:00:00.000Z"),
      createdById: "seed_user_fernanda",
      status: EventStatus.DRAFT,
      isBoosted: false,
      boostedUntil: null
    }
  ];

  for (const event of events) {
    await prisma.event.upsert({
      where: { id: event.id },
      update: {
        clubId: event.clubId,
        title: event.title,
        description: event.description,
        city: event.city,
        state: event.state,
        country: event.country,
        address: event.address,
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
        city: event.city,
        state: event.state,
        country: event.country,
        address: event.address,
        startAt: event.startAt,
        endAt: event.endAt,
        createdById: event.createdById,
        status: event.status,
        isBoosted: event.isBoosted,
        boostedUntil: event.boostedUntil
      }
    });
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

  const [
    totalUsers,
    totalProfiles,
    totalClubs,
    totalEvents,
    totalWallets,
    totalLedgerEntries,
    totalMatches
  ] = await Promise.all([
    prisma.user.count(),
    prisma.profile.count(),
    prisma.club.count(),
    prisma.event.count(),
    prisma.wallet.count(),
    prisma.ledgerEntry.count(),
    prisma.match.count()
  ]);

  console.log("Seed completed successfully:", {
    users: totalUsers,
    profiles: totalProfiles,
    clubs: totalClubs,
    events: totalEvents,
    wallets: totalWallets,
    ledgerEntries: totalLedgerEntries,
    matches: totalMatches,
    realDevUsersCredited: realUsers.length
  });
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
