import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { ClubsService } from "./clubs.service.js";
import type {
  ChangeClubPlanInput,
  CreateClubInput,
  SearchClubsFilters,
  UpdateClubInput,
  UpdateClubMemberInput
} from "./clubs.types.js";

type SearchClubsRequest = FastifyRequest<{
  Querystring: SearchClubsFilters;
}>;

type ClubIdRequest = FastifyRequest<{
  Params: { id: string };
}>;

type CreateClubRequest = FastifyRequest<{
  Body: CreateClubInput;
}>;

type UpdateClubRequest = FastifyRequest<{
  Params: { id: string };
  Body: UpdateClubInput;
}>;

type ChangeClubPlanRequest = FastifyRequest<{
  Params: { id: string };
  Body: ChangeClubPlanInput;
}>;

type UpdateClubMemberRequest = FastifyRequest<{
  Params: { id: string; userId: string };
  Body: UpdateClubMemberInput;
}>;

type ProfileClubsRequest = FastifyRequest<{
  Params: { username: string };
}>;

type UpdateClubVisibilityRequest = FastifyRequest<{
  Params: { clubId: string };
  Body: { showOnProfile: boolean };
}>;

const getAuthenticatedUserId = (request: FastifyRequest): string => {
  const userId = request.authUser?.userId;

  if (!userId) {
    throw new AppError({
      code: "AUTHENTICATION_REQUIRED",
      messageKey: "errors.auth.authentication_required",
      statusCode: 401
    });
  }

  return userId;
};

export class ClubsController {
  public constructor(private readonly clubsService: ClubsService) {}

  public searchClubs = async (
    request: SearchClubsRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.searchClubs(request.query);
    return reply.status(200).send(result);
  };

  public listOwnedClubs = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.listOwnedClubs(
      getAuthenticatedUserId(request)
    );
    return reply.status(200).send(result);
  };

  public listMemberClubs = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.listMemberClubs(
      getAuthenticatedUserId(request)
    );
    return reply.status(200).send(result);
  };

  public getClubById = async (request: ClubIdRequest, reply: FastifyReply) => {
    const result = await this.clubsService.getClubById(request.params.id, {
      userId: request.authUser?.userId,
      role: request.authUser?.role
    });
    return reply.status(200).send(result);
  };

  public createClub = async (
    request: CreateClubRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.createClub(
      getAuthenticatedUserId(request),
      request.body
    );

    return reply.status(201).send(result);
  };

  public updateClub = async (
    request: UpdateClubRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.updateClub(
      request.params.id,
      request.body,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public changeClubPlan = async (
    request: ChangeClubPlanRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.changeClubPlan(
      request.params.id,
      request.body,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public deactivateClub = async (
    request: ClubIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.deactivateClub(request.params.id, {
      userId: getAuthenticatedUserId(request),
      role: request.authUser?.role
    });

    return reply.status(200).send(result);
  };

  public archiveClub = async (
    request: ClubIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.archiveClub(
      request.params.id,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public requestMembership = async (
    request: ClubIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.requestMembership(
      request.params.id,
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(result);
  };

  public updateMember = async (
    request: UpdateClubMemberRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.respondToMembership(
      request.params.id,
      request.params.userId,
      request.body,
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(result);
  };

  public listProfileClubs = async (
    request: ProfileClubsRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.listProfileClubs(
      request.params.username,
      {
        userId: request.authUser?.userId,
        role: request.authUser?.role
      }
    );
    return reply.status(200).send(result);
  };

  public updateMyClubVisibility = async (
    request: UpdateClubVisibilityRequest,
    reply: FastifyReply
  ) => {
    const result = await this.clubsService.updateMyProfileMembershipVisibility(
      request.params.clubId,
      getAuthenticatedUserId(request),
      request.body.showOnProfile
    );
    return reply.status(200).send(result);
  };
}
