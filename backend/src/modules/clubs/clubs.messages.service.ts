import { AppError } from "../../shared/errors/app-error.js";
import {
  ClubNotFoundError,
  UnauthorizedClubActionError,
  type ClubMemberRole
} from "./clubs.types.js";
import { decodeCursor } from "./clubs.messages.schemas.js";
import type {
  ClubMessagesRepository,
  CreateMessage,
  ListMessagesQuery,
  MessageLimiter,
  MessageRecord
} from "./clubs.messages.types.js";

type Viewer = { userId: string; role?: "USER" | "PLATFORM_ADMIN" };

function canDelete(
  role: ClubMemberRole | null,
  userId: string,
  authorId: string
) {
  return (
    role !== null &&
    (userId === authorId || role === "OWNER" || role === "ADMIN")
  );
}

function view(row: MessageRecord, role: ClubMemberRole | null, userId: string) {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.createdAt,
    author: row.author,
    clientMessageId: row.author.id === userId ? row.clientMessageId : null,
    canDelete: canDelete(role, userId, row.author.id)
  };
}

export class ClubMessagesService {
  constructor(
    private readonly repository: ClubMessagesRepository,
    private readonly limiter: MessageLimiter
  ) {}

  private async access(clubId: string, viewer: Viewer, readOnly = false) {
    const access = await this.repository.access(clubId, viewer.userId);
    if (!access) throw new ClubNotFoundError(clubId);
    if (!access.role && !(readOnly && viewer.role === "PLATFORM_ADMIN")) {
      throw new UnauthorizedClubActionError();
    }
    return access.role;
  }

  async list(
    clubId: string,
    viewer: Viewer,
    { limit, cursor }: ListMessagesQuery
  ) {
    const role = await this.access(clubId, viewer, true);
    const rows = await this.repository.list(
      clubId,
      limit + 1,
      cursor ? decodeCursor(cursor) : undefined
    );
    const last = rows[limit - 1];
    const nextCursor =
      rows.length > limit && last
        ? Buffer.from(
            JSON.stringify({ createdAt: last.createdAt, id: last.id })
          ).toString("base64url")
        : null;
    return {
      items: rows.slice(0, limit).map((row) => view(row, role, viewer.userId)),
      nextCursor,
      canSend: !!role
    };
  }

  async send(clubId: string, viewer: Viewer, input: CreateMessage) {
    const role = await this.access(clubId, viewer);
    const key = {
      clubId,
      authorId: viewer.userId,
      clientMessageId: input.clientMessageId.toLowerCase()
    };
    let row = await this.repository.find(key);
    if (!row) {
      const retryAfter = await this.limiter.retryAfterSeconds(key).catch(() => {
        throw new AppError({
          code: "CHAT_UNAVAILABLE",
          messageKey: "errors.clubs.chat_unavailable",
          statusCode: 503
        });
      });
      if (retryAfter > 0) {
        throw new AppError({
          code: "RATE_LIMIT_EXCEEDED",
          messageKey: "errors.rate_limit.too_many_requests",
          statusCode: 429,
          details: { retryAfter }
        });
      }
      row = await this.repository.createOnce({ ...key, body: input.body });
    }
    if (row.deletedAt || row.body !== input.body) {
      throw new AppError({
        code: "MESSAGE_CONFLICT",
        messageKey: "errors.clubs.message_conflict",
        statusCode: 409
      });
    }
    return view(row, role, viewer.userId);
  }

  async remove(clubId: string, messageId: string, viewer: Viewer) {
    const role = await this.access(clubId, viewer);
    const authorId = await this.repository.authorOf(clubId, messageId);
    if (!authorId)
      throw new AppError({
        code: "MESSAGE_NOT_FOUND",
        messageKey: "errors.clubs.message_not_found",
        statusCode: 404
      });
    if (!canDelete(role, viewer.userId, authorId))
      throw new UnauthorizedClubActionError();
    await this.repository.softDelete(clubId, messageId);
  }
}
