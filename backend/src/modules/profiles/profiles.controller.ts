import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { ProfilesService } from "./profiles.service.js";
import type {
  CreateProfileInput,
  ProfileAuthenticatedHeaders,
  PublicProfileParams,
  SearchPublicProfilesQuery,
  UpdateProfileInput,
  UsernameAvailabilityQuery
} from "./profiles.types.js";

type AuthenticatedProfileRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
}>;

type CreateProfileRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
  Body: CreateProfileInput;
}>;

type UpdateOwnProfileRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
  Body: UpdateProfileInput;
}>;

type UpdateProfileByUsernameRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
  Params: PublicProfileParams;
  Body: UpdateProfileInput;
}>;

type PublicProfileRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
  Params: PublicProfileParams;
}>;

type SearchProfilesRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
  Querystring: SearchPublicProfilesQuery;
}>;

type UsernameAvailabilityRequest = FastifyRequest<{
  Headers: ProfileAuthenticatedHeaders;
  Querystring: UsernameAvailabilityQuery;
}>;

const getAuthenticatedUserId = (
  request: AuthenticatedProfileRequest
): string => {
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

export class ProfilesController {
  public constructor(private readonly profilesService: ProfilesService) {}

  public createProfile = async (
    request: CreateProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.createProfile(
      getAuthenticatedUserId(request),
      request.body,
      request.locale
    );

    return reply.status(201).send(result);
  };

  public updateOwnProfile = async (
    request: UpdateOwnProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.updateOwnProfile(
      getAuthenticatedUserId(request),
      request.body
    );

    return reply.status(200).send(result);
  };

  public updateProfileByUsername = async (
    request: UpdateProfileByUsernameRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.updateProfileByUsername(
      request.params.username,
      request.body,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public getOwnProfile = async (
    request: AuthenticatedProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.getOwnProfile(
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(result);
  };

  public getPublicProfileByUsername = async (
    request: PublicProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.getPublicProfileByUsername(
      request.params.username,
      {
        userId: request.authUser?.userId,
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public searchPublicProfiles = async (
    request: SearchProfilesRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.searchPublicProfiles(
      request.query,
      request.authUser?.userId
    );

    return reply.status(200).send(result);
  };

  public checkUsernameAvailability = async (
    request: UsernameAvailabilityRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.checkUsernameAvailability(
      request.query.username,
      request.authUser?.userId
    );

    return reply.status(200).send(result);
  };

  public followProfile = async (
    request: PublicProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.followProfile(
      request.params.username,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public unfollowProfile = async (
    request: PublicProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.unfollowProfile(
      request.params.username,
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(result);
  };

  public removeFollower = async (
    request: PublicProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.removeFollower(
      request.params.username,
      getAuthenticatedUserId(request)
    );

    return reply.status(200).send(result);
  };

  public listFollowers = async (
    request: PublicProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.listProfileFollowers(
      request.params.username,
      {
        userId: request.authUser?.userId,
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public listFollowing = async (
    request: PublicProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.profilesService.listProfileFollowing(
      request.params.username,
      {
        userId: request.authUser?.userId,
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };
}
