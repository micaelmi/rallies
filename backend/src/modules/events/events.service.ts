import { AppError } from "../../shared/errors/app-error.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { phoneHasDigits } from "./events.schemas.js";
import {
  EVENT_BOOST_COST,
  EVENT_PUBLISH_COST,
  EventNotFoundError,
  InvalidEventStateError,
  UnauthorizedEventActionError,
  type CreateEventDraftInput,
  type EventRecord,
  type EventsMarketplaceResponse,
  type EventsRepository,
  type EventTagsResponse,
  type MarketplaceEventsQuery,
  type OwnedEventsResponse,
  type SearchEventsQuery,
  type SearchEventsResponse,
  type UpdateEventInput
} from "./events.types.js";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const parseTagSlugsQuery = (raw?: string): string[] | undefined => {
  if (!raw) return undefined;
  const parsed = Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    )
  );
  return parsed.length > 0 ? parsed : undefined;
};

export class EventsService {
  public constructor(
    private readonly eventsRepository: EventsRepository,
    private readonly walletService: WalletService
  ) {}

  private async resolveTagIds(tagSlugs?: string[]): Promise<string[] | undefined> {
    if (tagSlugs === undefined) {
      return undefined;
    }

    const uniqueSlugs = Array.from(
      new Set(tagSlugs.map((slug) => slug.trim()).filter((slug) => slug.length > 0))
    );

    if (uniqueSlugs.length === 0) {
      return [];
    }

    const matched = await this.eventsRepository.findTagsBySlugs(uniqueSlugs);
    if (matched.length !== uniqueSlugs.length) {
      const matchedSet = new Set(matched.map((item) => item.slug));
      const unknownSlugs = uniqueSlugs.filter((slug) => !matchedSet.has(slug));
      throw new AppError({
        code: "VALIDATION_ERROR",
        messageKey: "errors.validation.invalid_request",
        statusCode: 400,
        details: { field: "tagSlugs", unknownSlugs }
      });
    }

    const idBySlug = new Map(matched.map((tag) => [tag.slug, tag.id]));
    return uniqueSlugs
      .map((slug) => idBySlug.get(slug))
      .filter((id): id is string => Boolean(id));
  }

  public async listActiveTags(): Promise<EventTagsResponse> {
    const items = await this.eventsRepository.listActiveTags();
    return { items };
  }

  public async createDraft(
    ownerId: string,
    input: CreateEventDraftInput
  ): Promise<EventRecord> {
    const tagIds = (await this.resolveTagIds(input.tagSlugs)) ?? [];
    return this.eventsRepository.create(ownerId, input, tagIds);
  }

  public async searchEvents(
    query: SearchEventsQuery,
    requesterUserId?: string
  ): Promise<SearchEventsResponse> {
    return this.eventsRepository.search(
      {
        name: query.name,
        location: query.location,
        tags: parseTagSlugsQuery(query.tags),
        status: query.status,
        page: query.page,
        limit: query.limit
      },
      requesterUserId
    );
  }

  public async getMarketplace(
    query: MarketplaceEventsQuery
  ): Promise<EventsMarketplaceResponse> {
    return this.eventsRepository.getMarketplaceSections(
      {
        name: query.name,
        location: query.location,
        tags: parseTagSlugsQuery(query.tags),
        limitPerSection: query.limitPerSection
      },
      new Date()
    );
  }

  public async listOwnedEvents(ownerId: string): Promise<OwnedEventsResponse> {
    const items = await this.eventsRepository.listOwned(ownerId);
    return { items };
  }

  public async getEventById(
    eventId: string,
    requesterUserId?: string | undefined,
    requesterRole?: "USER" | "PLATFORM_ADMIN" | undefined
  ): Promise<EventRecord> {
    const event = await this.eventsRepository.findById(eventId);

    if (!event) {
      throw new EventNotFoundError(eventId);
    }

    if (
      event.status !== "PUBLISHED" &&
      event.createdById !== requesterUserId &&
      requesterRole !== "PLATFORM_ADMIN"
    ) {
      throw new EventNotFoundError(eventId);
    }

    return event;
  }

  private assertCreatorOrAdmin(
    event: EventRecord,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): void {
    if (event.createdById !== actor.userId && actor.role !== "PLATFORM_ADMIN") {
      throw new UnauthorizedEventActionError({
        eventId: event.id,
        actorUserId: actor.userId
      });
    }
  }

  public async updateEvent(
    eventId: string,
    input: UpdateEventInput,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<EventRecord> {
    const event = await this.eventsRepository.findById(eventId);

    if (!event) {
      throw new EventNotFoundError(eventId);
    }

    this.assertCreatorOrAdmin(event, actor);

    const nextStart = input.startDate ? new Date(input.startDate) : event.startAt;
    const nextEnd = input.endDate ? new Date(input.endDate) : event.endAt;
    if (nextEnd.getTime() < nextStart.getTime()) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        messageKey: "errors.validation.invalid_request",
        statusCode: 400,
        details: { field: "endDate" }
      });
    }

    const nextWhatsappEnabled = input.whatsappEnabled ?? event.whatsappEnabled;
    const nextContactPhone =
      input.contactPhone !== undefined ? input.contactPhone : event.contactPhone;
    if (nextWhatsappEnabled && !phoneHasDigits(nextContactPhone)) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        messageKey: "errors.validation.invalid_request",
        statusCode: 400,
        details: { field: "contactPhone" }
      });
    }

    const tagIds = await this.resolveTagIds(input.tagSlugs);

    return this.eventsRepository.update(eventId, input, tagIds);
  }

  public async archiveEvent(
    eventId: string,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<EventRecord> {
    const event = await this.eventsRepository.findById(eventId);

    if (!event) {
      throw new EventNotFoundError(eventId);
    }

    this.assertCreatorOrAdmin(event, actor);

    return this.eventsRepository.updateStatus(eventId, "ARCHIVED");
  }

  public async publishEvent(
    eventId: string,
    ownerId: string,
    idempotencyKey: string
  ): Promise<EventRecord> {
    const event = await this.eventsRepository.findById(eventId);

    if (!event) {
      throw new EventNotFoundError(eventId);
    }

    if (event.createdById !== ownerId) {
      throw new UnauthorizedEventActionError({ eventId, ownerId });
    }

    if (event.status !== "DRAFT") {
      throw new InvalidEventStateError(event.status, "DRAFT");
    }

    await this.walletService.consumeCredits(
      ownerId,
      EVENT_PUBLISH_COST,
      "EVENT_PUBLISH",
      idempotencyKey,
      `Publish event ${event.title}`
    );

    return this.eventsRepository.updateStatus(eventId, "PUBLISHED");
  }

  public async boostEvent(
    eventId: string,
    ownerId: string,
    durationDays: number,
    idempotencyKey: string
  ): Promise<EventRecord> {
    const event = await this.eventsRepository.findById(eventId);

    if (!event) {
      throw new EventNotFoundError(eventId);
    }

    if (event.createdById !== ownerId) {
      throw new UnauthorizedEventActionError({ eventId, ownerId });
    }

    if (event.status !== "PUBLISHED") {
      throw new InvalidEventStateError(event.status, "PUBLISHED");
    }

    await this.walletService.consumeCredits(
      ownerId,
      EVENT_BOOST_COST,
      "EVENT_BOOST",
      idempotencyKey,
      `Boost event ${event.title} (${durationDays}d)`
    );

    const baseDate =
      event.boostedUntil && event.boostedUntil.getTime() > Date.now()
        ? event.boostedUntil
        : new Date();
    const boostedUntil = new Date(baseDate.getTime() + durationDays * DAY_IN_MS);

    return this.eventsRepository.markBoosted(eventId, boostedUntil);
  }
}
