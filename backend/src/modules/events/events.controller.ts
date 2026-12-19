import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../shared/errors/app-error.js";
import type { EventsService } from "./events.service.js";
import type {
  BoostEventInput,
  CreateEventDraftInput,
  MarketplaceEventsQuery,
  PublishEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from "./events.types.js";

type SearchEventsRequest = FastifyRequest<{
  Querystring: SearchEventsQuery;
}>;

type MarketplaceEventsRequest = FastifyRequest<{
  Querystring: MarketplaceEventsQuery;
}>;

type EventIdRequest = FastifyRequest<{
  Params: { id: string };
}>;

type CreateEventDraftRequest = FastifyRequest<{
  Body: CreateEventDraftInput;
}>;

type UpdateEventRequest = FastifyRequest<{
  Params: { id: string };
  Body: UpdateEventInput;
}>;

type PublishEventRequest = FastifyRequest<{
  Params: { id: string };
  Body: PublishEventInput;
}>;

type BoostEventRequest = FastifyRequest<{
  Params: { id: string };
  Body: BoostEventInput;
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

export class EventsController {
  public constructor(private readonly eventsService: EventsService) {}

  public listTags = async (_request: FastifyRequest, reply: FastifyReply) => {
    const result = await this.eventsService.listActiveTags();
    return reply.status(200).send(result);
  };

  public getMarketplace = async (
    request: MarketplaceEventsRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.getMarketplace(
      request.query,
      request.authUser?.userId,
      request.authUser?.role
    );
    return reply.status(200).send(result);
  };

  public searchEvents = async (
    request: SearchEventsRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.searchEvents(
      request.query,
      request.authUser?.userId,
      request.authUser?.role
    );
    return reply.status(200).send(result);
  };

  public listOwnedEvents = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.listOwnedEvents(
      getAuthenticatedUserId(request)
    );
    return reply.status(200).send(result);
  };

  public getEventById = async (
    request: EventIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.getEventById(
      request.params.id,
      request.authUser?.userId,
      request.authUser?.role
    );
    return reply.status(200).send(result);
  };

  public createDraft = async (
    request: CreateEventDraftRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.createDraft(
      getAuthenticatedUserId(request),
      request.body
    );

    return reply.status(201).send(result);
  };

  public updateEvent = async (
    request: UpdateEventRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.updateEvent(
      request.params.id,
      request.body,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public archiveEvent = async (
    request: EventIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.archiveEvent(
      request.params.id,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public deleteDraft = async (
    request: EventIdRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.deleteDraftEvent(
      request.params.id,
      {
        userId: getAuthenticatedUserId(request),
        role: request.authUser?.role
      }
    );

    return reply.status(200).send(result);
  };

  public publishEvent = async (
    request: PublishEventRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.publishEvent(
      request.params.id,
      getAuthenticatedUserId(request),
      request.body.idempotencyKey
    );

    return reply.status(200).send(result);
  };

  public boostEvent = async (
    request: BoostEventRequest,
    reply: FastifyReply
  ) => {
    const result = await this.eventsService.boostEvent(
      request.params.id,
      getAuthenticatedUserId(request),
      request.body.durationDays,
      request.body.idempotencyKey
    );

    return reply.status(200).send(result);
  };
}
