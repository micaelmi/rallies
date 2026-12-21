import { Prisma, type PrismaClient } from "@prisma/client";
import type {
  ClubMessagesRepository,
  CreateMessage,
  MessageKey,
  MessageRecord
} from "./clubs.messages.types.js";

const select = {
  id: true,
  body: true,
  createdAt: true,
  deletedAt: true,
  clientMessageId: true,
  author: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      profile: { select: { username: true } }
    }
  }
} satisfies Prisma.ClubMessageSelect;

function mapMessage({
  author,
  ...row
}: Prisma.ClubMessageGetPayload<{ select: typeof select }>): MessageRecord {
  return {
    ...row,
    author: {
      id: author.id,
      name: author.fullName?.trim() || author.profile?.username || null,
      avatarUrl: author.avatarUrl
    }
  };
}

export class PrismaClubMessagesRepository implements ClubMessagesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async access(clubId: string, userId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId, status: "ACTIVE" },
      select: {
        members: { where: { userId, status: "ACTIVE" }, select: { role: true } }
      }
    });
    return club ? { role: club.members[0]?.role ?? null } : null;
  }

  async list(
    clubId: string,
    take: number,
    before?: { createdAt: Date; id: string }
  ) {
    const rows = await this.prisma.clubMessage.findMany({
      where: {
        clubId,
        deletedAt: null,
        ...(before
          ? {
              OR: [
                { createdAt: { lt: before.createdAt } },
                { createdAt: before.createdAt, id: { lt: before.id } }
              ]
            }
          : {})
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      select
    });
    return rows.map(mapMessage);
  }

  async find(key: MessageKey) {
    const row = await this.prisma.clubMessage.findUnique({
      where: { clubId_authorId_clientMessageId: key },
      select
    });
    return row ? mapMessage(row) : null;
  }

  async createOnce(input: MessageKey & CreateMessage) {
    try {
      return mapMessage(
        await this.prisma.clubMessage.create({ data: input, select })
      );
    } catch (err) {
      // A concurrent retry can win the unique constraint after the service lookup.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        const { clubId, authorId, clientMessageId } = input;
        const existing = await this.find({ clubId, authorId, clientMessageId });
        if (existing) return existing;
      }
      throw err;
    }
  }

  async authorOf(clubId: string, messageId: string) {
    const row = await this.prisma.clubMessage.findUnique({
      where: { id: messageId, clubId, deletedAt: null },
      select: { authorId: true }
    });
    return row?.authorId ?? null;
  }

  async softDelete(clubId: string, messageId: string) {
    await this.prisma.clubMessage.updateMany({
      where: { id: messageId, clubId, deletedAt: null },
      data: { deletedAt: new Date() }
    });
  }
}
