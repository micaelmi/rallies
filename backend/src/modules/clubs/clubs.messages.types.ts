import type { z } from "zod";
import type {
  createMessageBody,
  listMessagesQuery
} from "./clubs.messages.schemas.js";
import type { ClubMemberRole } from "./clubs.types.js";

export type ListMessagesQuery = z.infer<typeof listMessagesQuery>;
export type CreateMessage = z.infer<typeof createMessageBody>;
export type MessageKey = {
  clubId: string;
  authorId: string;
  clientMessageId: string;
};
export type MessageRecord = {
  id: string;
  body: string;
  createdAt: Date;
  deletedAt: Date | null;
  clientMessageId: string;
  author: { id: string; name: string | null; avatarUrl: string | null };
};

export interface ClubMessagesRepository {
  access(
    clubId: string,
    userId: string
  ): Promise<{ role: ClubMemberRole | null } | null>;
  list(
    clubId: string,
    take: number,
    before?: { createdAt: Date; id: string }
  ): Promise<MessageRecord[]>;
  find(key: MessageKey): Promise<MessageRecord | null>;
  createOnce(input: MessageKey & CreateMessage): Promise<MessageRecord>;
  authorOf(clubId: string, messageId: string): Promise<string | null>;
  softDelete(clubId: string, messageId: string): Promise<void>;
}

export interface MessageLimiter {
  retryAfterSeconds(key: MessageKey): Promise<number>;
}
