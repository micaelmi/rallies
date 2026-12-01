import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  IdentityService,
  VerifyClerkUserExistsFn
} from "./identity.service.js";
import type {
  ClerkProfileFieldsUpdate,
  CreateIdentityProfileInput,
  IdentityProfileListQuery,
  ReconcileDeletedClerkUserInput,
  SyncCurrentIdentityInput,
  UpdateIdentityProfileInput
} from "./identity.types.js";

type IdentityProfileParams = {
  userId: string;
};

type CreateIdentityProfileRequest = FastifyRequest<{
  Body: CreateIdentityProfileInput;
}>;

type ListIdentityProfilesRequest = FastifyRequest<{
  Querystring: IdentityProfileListQuery;
}>;

type IdentityProfileByIdRequest = FastifyRequest<{
  Params: IdentityProfileParams;
}>;

type UpdateIdentityProfileRequest = FastifyRequest<{
  Params: IdentityProfileParams;
  Body: UpdateIdentityProfileInput;
}>;

type SyncCurrentIdentityRequest = FastifyRequest<{
  Body: SyncCurrentIdentityInput;
}>;

type ReconcileDeletedClerkUserRequest = FastifyRequest<{
  Body: ReconcileDeletedClerkUserInput;
}>;

export type FetchClerkProfileFieldsFn = (
  clerkUserId: string
) => Promise<ClerkProfileFieldsUpdate | null>;

export class IdentityController {
  public constructor(
    private readonly identityService: IdentityService,
    private readonly fetchClerkProfileFields?: FetchClerkProfileFieldsFn,
    private readonly verifyClerkUserExists?: VerifyClerkUserExistsFn
  ) {}

  public createProfile = async (
    request: CreateIdentityProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.identityService.createProfile(request.body);
    return reply.status(201).send(result);
  };

  public listProfiles = async (
    request: ListIdentityProfilesRequest,
    reply: FastifyReply
  ) => {
    const result = await this.identityService.listProfiles(request.query);
    return reply.status(200).send(result);
  };

  public getProfileByUserId = async (
    request: IdentityProfileByIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.identityService.getProfileByUserId(request.params.userId);
    return reply.status(200).send(result);
  };

  public updateProfile = async (
    request: UpdateIdentityProfileRequest,
    reply: FastifyReply
  ) => {
    const result = await this.identityService.updateProfile(request.params.userId, request.body);
    return reply.status(200).send(result);
  };

  public deleteIdentity = async (
    request: IdentityProfileByIdRequest,
    reply: FastifyReply
  ) => {
    await this.identityService.deleteIdentity(request.params.userId);
    return reply.status(204).send(null);
  };

  public getCurrentUser = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const userId = request.authUser?.userId;
    if (!userId) {
      throw new AppError({
        code: "AUTHENTICATION_REQUIRED",
        messageKey: "errors.auth.authentication_required",
        statusCode: 401
      });
    }

    const result = await this.identityService.getCurrentUser(userId);
    return reply.status(200).send(result);
  };

  public syncCurrentUser = async (
    request: SyncCurrentIdentityRequest,
    reply: FastifyReply
  ) => {
    const userId = request.authUser?.userId;
    if (!userId) {
      throw new AppError({
        code: "AUTHENTICATION_REQUIRED",
        messageKey: "errors.auth.authentication_required",
        statusCode: 401
      });
    }

    const result = await this.identityService.syncCurrentUserProfile(
      userId,
      request.body,
      this.fetchClerkProfileFields
    );
    return reply.status(200).send(result);
  };

  public reconcileDeletedClerkUser = async (
    request: ReconcileDeletedClerkUserRequest,
    reply: FastifyReply
  ) => {
    const result = await this.identityService.reconcileDeletedClerkUser(
      request.body.clerkUserId,
      this.verifyClerkUserExists
    );
    return reply.status(200).send(result);
  };
}
