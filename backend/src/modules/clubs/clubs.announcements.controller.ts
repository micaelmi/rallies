import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { ClubAnnouncementsService } from "./clubs.announcements.service.js";
import type {
  CreateClubAnnouncementInput,
  ListClubAnnouncementsFeedQuery,
  ListClubAnnouncementsQuery,
  UpdateClubAnnouncementInput
} from "./clubs.announcements.types.js";

type ListFeedRequest = FastifyRequest<{
  Querystring: ListClubAnnouncementsFeedQuery;
}>;

type ListClubAnnouncementsRequest = FastifyRequest<{
  Params: { id: string };
  Querystring: ListClubAnnouncementsQuery;
}>;

type CreateClubAnnouncementRequest = FastifyRequest<{
  Params: { id: string };
  Body: CreateClubAnnouncementInput;
}>;

type UpdateClubAnnouncementRequest = FastifyRequest<{
  Params: { id: string; announcementId: string };
  Body: UpdateClubAnnouncementInput;
}>;

type DeleteClubAnnouncementRequest = FastifyRequest<{
  Params: { id: string; announcementId: string };
}>;

const requireAuthContext = (request: FastifyRequest) => {
  const userId = request.authUser?.userId;
  if (!userId) {
    throw new AppError({
      code: "AUTHENTICATION_REQUIRED",
      messageKey: "errors.auth.authentication_required",
      statusCode: 401
    });
  }

  return {
    userId,
    role: request.authUser?.role ?? ("USER" as const)
  };
};

export class ClubAnnouncementsController {
  public constructor(
    private readonly announcementsService: ClubAnnouncementsService
  ) {}

  public listFeed = async (request: ListFeedRequest, reply: FastifyReply) => {
    const auth = requireAuthContext(request);
    const result = await this.announcementsService.listFeed(
      auth.userId,
      request.query
    );
    return reply.status(200).send(result);
  };

  public listClubAnnouncements = async (
    request: ListClubAnnouncementsRequest,
    reply: FastifyReply
  ) => {
    const result = await this.announcementsService.listClubAnnouncements(
      request.params.id,
      {
        userId: request.authUser?.userId,
        role: request.authUser?.role
      },
      request.query
    );
    return reply.status(200).send(result);
  };

  public createAnnouncement = async (
    request: CreateClubAnnouncementRequest,
    reply: FastifyReply
  ) => {
    const auth = requireAuthContext(request);
    const created = await this.announcementsService.createAnnouncement(
      request.params.id,
      auth,
      request.body
    );
    return reply.status(201).send(created);
  };

  public updateAnnouncement = async (
    request: UpdateClubAnnouncementRequest,
    reply: FastifyReply
  ) => {
    const auth = requireAuthContext(request);
    const updated = await this.announcementsService.updateAnnouncement(
      request.params.id,
      request.params.announcementId,
      auth,
      request.body
    );
    return reply.status(200).send(updated);
  };

  public deleteAnnouncement = async (
    request: DeleteClubAnnouncementRequest,
    reply: FastifyReply
  ) => {
    const auth = requireAuthContext(request);
    const result = await this.announcementsService.deleteAnnouncement(
      request.params.id,
      request.params.announcementId,
      auth
    );
    return reply.status(200).send(result);
  };
}
