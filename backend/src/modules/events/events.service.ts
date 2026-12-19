import { AppError } from "../../shared/errors/app-error.js";
import type { WalletService } from "../wallet/wallet.service.js";
import { phoneHasDigits } from "./events.schemas.js";
import {
  EVENT_BOOST_COST,
  EVENT_DATE_SHIFT_WINDOW_DAYS,
  EVENT_PUBLISH_COST,
  EventAlreadyBoostedError,
  EventEditLockedError,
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

const isEventManagerOrAdmin = (
  event: EventRecord,
  requester?: { userId?: string | undefined; role?: "USER" | "PLATFORM_ADMIN" | undefined }
): boolean => {
  if (!requester?.userId) return false;
  if (requester.role === "PLATFORM_ADMIN") return true;
  return event.createdById === requester.userId;
};

const redactBoostExpiry = (
  event: EventRecord,
  requester?: { userId?: string | undefined; role?: "USER" | "PLATFORM_ADMIN" | undefined }
): EventRecord => {
  if (isEventManagerOrAdmin(event, requester)) {
    return event;
  }
  return {
    ...event,
    boostedUntil: null
  };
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
    requesterUserId?: string,
    requesterRole?: "USER" | "PLATFORM_ADMIN"
  ): Promise<SearchEventsResponse> {
    const result = await this.eventsRepository.search(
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
    const requester = { userId: requesterUserId, role: requesterRole };
    return {
      ...result,
      items: result.items.map((item) => redactBoostExpiry(item, requester))
    };
  }

  public async getMarketplace(
    query: MarketplaceEventsQuery,
    requesterUserId?: string,
    requesterRole?: "USER" | "PLATFORM_ADMIN"
  ): Promise<EventsMarketplaceResponse> {
    const result = await this.eventsRepository.getMarketplaceSections(
      {
        name: query.name,
        location: query.location,
        tags: parseTagSlugsQuery(query.tags),
        limitPerSection: query.limitPerSection
      },
      new Date()
    );
    const requester = { userId: requesterUserId, role: requesterRole };
    return {
      promoted: result.promoted.map((item) => redactBoostExpiry(item, requester)),
      upcoming: result.upcoming.map((item) => redactBoostExpiry(item, requester)),
      ongoing: result.ongoing.map((item) => redactBoostExpiry(item, requester)),
      finished: result.finished.map((item) => redactBoostExpiry(item, requester))
    };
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

    return redactBoostExpiry(event, {
      userId: requesterUserId,
      role: requesterRole
    });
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

    if (input.status === "DRAFT" && event.status !== "DRAFT") {
      throw new InvalidEventStateError(event.status, "DRAFT");
    }

    if (input.status === "ARCHIVED" && event.status === "DRAFT") {
      throw new InvalidEventStateError("DRAFT", "PUBLISHED");
    }

    // Anti-abuse protections (Option A) for published events edited by non-admins
    if (event.status === "PUBLISHED" && actor.role !== "PLATFORM_ADMIN") {
      const nowMs = Date.now();
      const isArchivingOnly =
        input.status === "ARCHIVED" &&
        Object.keys(input).every((key) => key === "status");

      if (!isArchivingOnly) {
        if (nowMs > event.endAt.getTime()) {
          throw new EventEditLockedError({ reason: "EVENT_ENDED" });
        }

        if (
          nowMs >= event.startAt.getTime() &&
          input.title !== undefined &&
          input.title.trim() !== event.title.trim()
        ) {
          throw new EventEditLockedError({ reason: "TITLE_LOCKED_AFTER_START" });
        }

        const maxShiftMs = EVENT_DATE_SHIFT_WINDOW_DAYS * DAY_IN_MS;
        const anchorStart = event.publishedStartAt ?? event.startAt;
        const anchorEnd = event.publishedEndAt ?? event.endAt;

        if (
          input.startDate !== undefined &&
          Math.abs(new Date(input.startDate).getTime() - anchorStart.getTime()) >
            maxShiftMs
        ) {
          throw new EventEditLockedError({
            reason: "DATE_SHIFT_LIMIT_EXCEEDED",
            field: "startDate",
            maxShiftDays: EVENT_DATE_SHIFT_WINDOW_DAYS
          });
        }

        if (
          input.endDate !== undefined &&
          Math.abs(new Date(input.endDate).getTime() - anchorEnd.getTime()) >
            maxShiftMs
        ) {
          throw new EventEditLockedError({
            reason: "DATE_SHIFT_LIMIT_EXCEEDED",
            field: "endDate",
            maxShiftDays: EVENT_DATE_SHIFT_WINDOW_DAYS
          });
        }
      }
    }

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

    if (event.status === "DRAFT") {
      throw new InvalidEventStateError("DRAFT", "PUBLISHED");
    }

    if (event.status === "ARCHIVED") {
      return event;
    }

    return this.eventsRepository.archive(eventId);
  }

  public async deleteDraftEvent(
    eventId: string,
    actor: { userId: string; role?: "USER" | "PLATFORM_ADMIN" | undefined }
  ): Promise<{ id: string; deleted: true }> {
    const event = await this.eventsRepository.findById(eventId);

    if (!event) {
      throw new EventNotFoundError(eventId);
    }

    this.assertCreatorOrAdmin(event, actor);

    if (event.status !== "DRAFT") {
      throw new InvalidEventStateError(event.status, "DRAFT");
    }

    await this.eventsRepository.deleteDraft(eventId);
    return { id: event.id, deleted: true };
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

    if (event.status !== "DRAFT" && event.status !== "ARCHIVED") {
      throw new InvalidEventStateError(event.status, "DRAFT");
    }

    await this.walletService.consumeCredits(
      ownerId,
      EVENT_PUBLISH_COST,
      "EVENT_PUBLISH",
      idempotencyKey,
      event.status === "ARCHIVED"
        ? `Republish event ${event.title}`
        : `Publish event ${event.title}`
    );

    return this.eventsRepository.publish(
      eventId,
      new Date(),
      event.startAt,
      event.endAt
    );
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

    const nowMs = Date.now();
    if (nowMs > event.endAt.getTime()) {
      throw new EventEditLockedError({ reason: "EVENT_ENDED" });
    }

    if (
      event.isBoosted &&
      (!event.boostedUntil || event.boostedUntil.getTime() > nowMs)
    ) {
      throw new EventAlreadyBoostedError(eventId);
    }

    await this.walletService.consumeCredits(
      ownerId,
      EVENT_BOOST_COST,
      "EVENT_BOOST",
      idempotencyKey,
      `Boost event ${event.title} (${durationDays}d)`
    );

    const boostedUntil = new Date(nowMs + durationDays * DAY_IN_MS);

    return this.eventsRepository.markBoosted(eventId, boostedUntil);
  }
}
