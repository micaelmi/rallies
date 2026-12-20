import type { ClubPennantItem } from "@/components/clubs/club-pennant-card";
import type { EventPassCardItem } from "@/components/events/event-pass-card";

function makeTag(id: string, slug: string, labelEn: string, labelPtBr: string, sortOrder = 0) {
  return { id, slug, labelEn, labelPtBr, sortOrder };
}

export function getShowcaseEvents(locale: string): EventPassCardItem[] {
  const isPt = locale === "pt-BR";

  if (isPt) {
    return [
      {
        id: "example-event-1",
        title: "Copa Aberta Paulista de Tênis de Mesa",
        city: "São Paulo",
        state: "SP",
        country: "Brasil",
        startAt: "2027-02-14T12:00:00.000Z",
        endAt: "2027-02-15T21:00:00.000Z",
        isBoosted: true,
        boostedUntil: "2027-03-01T00:00:00.000Z",
        description: "Categorias Absoluto, Rating e Duplas com fase de grupos e mata-mata ao vivo.",
        tags: [
          makeTag("ex-t1", "torneio-oficial", "Official Tournament", "Torneio Oficial"),
          makeTag("ex-t2", "com-premiacao", "Prize Pool", "Com Premiação")
        ]
      },
      {
        id: "example-event-2",
        title: "Etapa Regional Sul — Liga de Clubes",
        city: "Curitiba",
        state: "PR",
        country: "Brasil",
        startAt: "2027-03-06T12:00:00.000Z",
        endAt: "2027-03-06T20:00:00.000Z",
        isBoosted: false,
        description: "Disputa por equipes e simples com placar digital em todas as mesas.",
        tags: [
          makeTag("ex-t3", "individual", "Singles", "Individual"),
          makeTag("ex-t4", "venha-assistir", "Spectators Welcome", "Venha Assistir")
        ]
      },
      {
        id: "example-event-3",
        title: "Desafio Noturno de Duplas & Ping Pong",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brasil",
        startAt: "2027-03-20T22:00:00.000Z",
        isBoosted: false,
        description: "Encontro aberto para iniciantes e intermediários com chaves sorteadas na hora.",
        tags: [
          makeTag("ex-t5", "gratuito", "Free Entry", "Gratuito"),
          makeTag("ex-t6", "duplas", "Doubles", "Duplas")
        ]
      },
      {
        id: "example-event-4",
        title: "Torneio Universitário de Outono",
        city: "Belo Horizonte",
        state: "MG",
        country: "Brasil",
        startAt: "2027-04-04T13:00:00.000Z",
        isBoosted: false,
        description: "Ranking válido para a temporada 2027 com transmissão de placar para o pódio.",
        tags: [
          makeTag("ex-t7", "torneio-oficial", "Official Tournament", "Torneio Oficial"),
          makeTag("ex-t8", "individual", "Singles", "Individual")
        ]
      }
    ];
  }

  return [
    {
      id: "example-event-1",
      title: "City Open Table Tennis Championship",
      city: "Austin",
      state: "TX",
      country: "USA",
      startAt: "2027-02-14T15:00:00.000Z",
      endAt: "2027-02-15T22:00:00.000Z",
      isBoosted: true,
      boostedUntil: "2027-03-01T00:00:00.000Z",
      description: "Open, U1800, and Doubles divisions with automated groups and knockout brackets.",
      tags: [
        makeTag("ex-t1", "official-tournament", "Official Tournament", "Torneio Oficial"),
        makeTag("ex-t2", "prize-pool", "Prize Pool", "Com Premiação")
      ]
    },
    {
      id: "example-event-2",
      title: "Weekend Club League — Round 3",
      city: "London",
      state: null,
      country: "UK",
      startAt: "2027-03-06T10:00:00.000Z",
      isBoosted: false,
      description: "Regional league showdown featuring live touch scoreboards on every court.",
      tags: [
        makeTag("ex-t3", "singles", "Singles", "Individual"),
        makeTag("ex-t4", "free-watch", "Spectators Welcome", "Venha Assistir")
      ]
    },
    {
      id: "example-event-3",
      title: "Friday Night Ping Pong Doubles Social",
      city: "Toronto",
      state: "ON",
      country: "Canada",
      startAt: "2027-03-19T23:00:00.000Z",
      isBoosted: false,
      description: "Casual doubles mixer for beginners and club regulars—instant bracket draw.",
      tags: [
        makeTag("ex-t5", "free", "Free Entry", "Gratuito"),
        makeTag("ex-t6", "doubles", "Doubles", "Duplas")
      ]
    },
    {
      id: "example-event-4",
      title: "Spring Collegiate Table Tennis Cup",
      city: "Chicago",
      state: "IL",
      country: "USA",
      startAt: "2027-04-04T14:00:00.000Z",
      isBoosted: false,
      description: "Inter-university tournament counting toward live seasonal rankings.",
      tags: [
        makeTag("ex-t7", "official-tournament", "Official Tournament", "Torneio Oficial"),
        makeTag("ex-t8", "singles", "Singles", "Individual")
      ]
    }
  ];
}

export function getShowcaseClubs(locale: string): ClubPennantItem[] {
  const isPt = locale === "pt-BR";

  if (isPt) {
    return [
      {
        id: "example-club-1",
        name: "Arena Spin São Paulo",
        slug: "arena-spin-sp",
        city: "São Paulo",
        state: "SP",
        country: "Brasil",
        memberCount: 38,
        maxMembers: 50,
        tier: "SUPER",
        backgroundColorHex: "#1D4ED8",
        description: "8 mesas oficiais ITTF, treinos diários e liga interna mensal."
      },
      {
        id: "example-club-2",
        name: "Curitiba Mesa Clube",
        slug: "curitiba-mesa-clube",
        city: "Curitiba",
        state: "PR",
        country: "Brasil",
        memberCount: 24,
        maxMembers: 35,
        backgroundColorHex: "#991B1B",
        description: "Ambiente acolhedor para atletas de base, adultos e veteranos."
      },
      {
        id: "example-club-3",
        name: "Litoral Topspin RJ",
        slug: "litoral-topspin-rj",
        city: "Rio de Janeiro",
        state: "RJ",
        country: "Brasil",
        memberCount: 29,
        maxMembers: 40,
        backgroundColorHex: "#0F766E",
        description: "Aulas em grupo, sparring noturno e torneios relâmpago toda sexta."
      },
      {
        id: "example-club-4",
        name: "Minas Smash Academy",
        slug: "minas-smash-academy",
        city: "Belo Horizonte",
        state: "MG",
        country: "Brasil",
        memberCount: 19,
        maxMembers: 30,
        backgroundColorHex: "#1E3A8A",
        description: "Treinamento tático, rankings internos e preparação para estaduais."
      }
    ];
  }

  return [
    {
      id: "example-club-1",
      name: "Metro Spin Table Tennis Club",
      slug: "metro-spin-club",
      city: "Austin",
      state: "TX",
      country: "USA",
      memberCount: 38,
      maxMembers: 50,
      tier: "SUPER",
      backgroundColorHex: "#1D4ED8",
      description: "8 ITTF-approved tables, coached sessions, and monthly club leagues."
    },
    {
      id: "example-club-2",
      name: "Riverfront Ping Pong Guild",
      slug: "riverfront-guild",
      city: "London",
      state: null,
      country: "UK",
      memberCount: 24,
      maxMembers: 35,
      backgroundColorHex: "#991B1B",
      description: "Friendly drop-in nights, ladder rankings, and weekend open play."
    },
    {
      id: "example-club-3",
      name: "Northside Topspin Academy",
      slug: "northside-topspin",
      city: "Toronto",
      state: "ON",
      country: "Canada",
      memberCount: 29,
      maxMembers: 40,
      backgroundColorHex: "#0F766E",
      description: "Structured footwork drills, sparring nights, and seasonal cups."
    },
    {
      id: "example-club-4",
      name: "Lakeshore Smash Club",
      slug: "lakeshore-smash",
      city: "Chicago",
      state: "IL",
      country: "USA",
      memberCount: 19,
      maxMembers: 30,
      backgroundColorHex: "#1E3A8A",
      description: "Community training hub welcoming beginners through tournament players."
    }
  ];
}
