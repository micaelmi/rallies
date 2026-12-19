import {
  EventStatus as PrismaEventStatus,
  type Prisma,
  type PrismaClient
} from "@prisma/client";
import { mapPrismaError } from "../../infra/database/prisma-errors.js";
import type {
  CreateEventDraftInput,
  EventRecord,
  EventsMarketplaceResponse,
  EventsRepository,
  EventStatus,
  EventTagRecord,
  MarketplaceEventsFilters,
  SearchEventsFilters,
  SearchEventsResponse,
  UpdateEventInput
} from "./events.types.js";

const eventTagSelect = {
  id: true,
  slug: true,
  labelEn: true,
  labelPtBr: true,
  sortOrder: true
} satisfies Prisma.EventTagSelect;

const eventSelect = {
  id: true,
  clubId: true,
  title: true,
  description: true,
  imageUrl: true,
  city: true,
  state: true,
  country: true,
  address: true,
  mapsUrl: true,
  externalUrl: true,
  contactName: true,
  contactPhone: true,
  contactEmail: true,
  whatsappEnabled: true,
  whatsappDefaultMessage: true,
  startAt: true,
  endAt: true,
  registrationUrl: true,
  createdById: true,
  status: true,
  publishedAt: true,
  publishedStartAt: true,
  publishedEndAt: true,
  isBoosted: true,
  boostedUntil: true,
  createdAt: true,
  updatedAt: true,
  tags: {
    orderBy: {
      tag: {
        sortOrder: "asc"
      }
    },
    select: {
      tag: {
        select: eventTagSelect
      }
    }
  }
} satisfies Prisma.EventSelect;

const toEventRecord = (
  record: Prisma.EventGetPayload<{ select: typeof eventSelect }>,
  now: Date = new Date()
): EventRecord => {
  const isActivelyBoosted = Boolean(
    record.isBoosted &&
      record.status === PrismaEventStatus.PUBLISHED &&
      (!record.boostedUntil || record.boostedUntil.getTime() > now.getTime())
  );

  return {
    id: record.id,
    clubId: record.clubId,
    title: record.title,
    description: record.description,
    imageUrl: record.imageUrl,
    city: record.city,
    state: record.state,
    country: record.country,
    address: record.address,
    mapsUrl: record.mapsUrl,
    externalUrl: record.externalUrl,
    contactName: record.contactName,
    contactPhone: record.contactPhone,
    contactEmail: record.contactEmail,
    whatsappEnabled: record.whatsappEnabled,
    whatsappDefaultMessage: record.whatsappDefaultMessage,
    startAt: record.startAt,
    endAt: record.endAt,
    registrationUrl: record.registrationUrl,
    tags: record.tags.map((assignment) => assignment.tag),
    createdById: record.createdById,
    status: record.status,
    publishedAt: record.publishedAt,
    publishedStartAt: record.publishedStartAt,
    publishedEndAt: record.publishedEndAt,
    isBoosted: isActivelyBoosted,
    boostedUntil: isActivelyBoosted ? record.boostedUntil : null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
};

const buildDiscoveryWhere = (filters: {
  name?: string | undefined;
  location?: string | undefined;
  tags?: string[] | undefined;
}): Prisma.EventWhereInput => {
  const andClauses: Prisma.EventWhereInput[] = [];

  if (filters.name) {
    andClauses.push({
      title: { contains: filters.name, mode: "insensitive" }
    });
  }

  if (filters.location) {
    andClauses.push({
      OR: [
        { city: { contains: filters.location, mode: "insensitive" } },
        { state: { contains: filters.location, mode: "insensitive" } },
        { country: { contains: filters.location, mode: "insensitive" } },
        { address: { contains: filters.location, mode: "insensitive" } }
      ]
    });
  }

  if (filters.tags && filters.tags.length > 0) {
    for (const slug of filters.tags) {
      andClauses.push({
        tags: {
          some: {
            tag: {
              slug,
              isActive: true
            }
          }
        }
      });
    }
  }

  return andClauses.length > 0 ? { AND: andClauses } : {};
};

export class PrismaEventsRepository implements EventsRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async listActiveTags(): Promise<EventTagRecord[]> {
    return this.prisma.eventTag.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { labelEn: "asc" }],
      select: eventTagSelect
    });
  }

  public async findTagsBySlugs(slugs: string[]): Promise<EventTagRecord[]> {
    if (slugs.length === 0) {
      return [];
    }

    return this.prisma.eventTag.findMany({
      where: {
        slug: { in: slugs },
        isActive: true
      },
      orderBy: [{ sortOrder: "asc" }],
      select: eventTagSelect
    });
  }

  public async create(
    ownerId: string,
    data: CreateEventDraftInput,
    tagIds: string[] = []
  ): Promise<EventRecord> {
    try {
      const event = await this.prisma.event.create({
        data: {
          clubId: data.clubId ?? null,
          title: data.title,
          description: data.description,
          imageUrl: data.imageUrl ?? null,
          city: data.city,
          state: data.state ?? null,
          country: data.country,
          address: data.address,
          mapsUrl: data.mapsUrl ?? null,
          externalUrl: data.externalUrl ?? null,
          contactName: data.contactName ?? null,
          contactPhone: data.contactPhone ?? null,
          contactEmail: data.contactEmail ?? null,
          whatsappEnabled: data.whatsappEnabled ?? false,
          whatsappDefaultMessage: data.whatsappDefaultMessage ?? null,
          startAt: new Date(data.startDate),
          endAt: new Date(data.endDate),
          registrationUrl: data.registrationUrl ?? null,
          createdById: ownerId,
          status: PrismaEventStatus.DRAFT,
          isBoosted: false,
          ...(tagIds.length > 0
            ? {
                tags: {
                  create: tagIds.map((tagId) => ({ tagId }))
                }
              }
            : {})
        },
        select: eventSelect
      });

      return toEventRecord(event);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async findById(eventId: string): Promise<EventRecord | null> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: eventSelect
    });

    return event ? toEventRecord(event) : null;
  }

  public async listOwned(ownerId: string): Promise<EventRecord[]> {
    const events = await this.prisma.event.findMany({
      where: { createdById: ownerId },
      orderBy: [{ updatedAt: "desc" }],
      select: eventSelect
    });

    const now = new Date();
    return events.map((event) => toEventRecord(event, now));
  }

  public async expireStaleBoosts(now: Date): Promise<void> {
    if (typeof this.prisma.event.updateMany !== "function") {
      return;
    }

    await this.prisma.event.updateMany({
      where: {
        isBoosted: true,
        boostedUntil: { lte: now }
      },
      data: {
        isBoosted: false
      }
    });
  }

  public async search(
    filters: SearchEventsFilters,
    requesterUserId?: string
  ): Promise<SearchEventsResponse> {
    const now = new Date();
    await this.expireStaleBoosts(now);

    const statusFilter: Prisma.EventWhereInput =
      requesterUserId !== undefined &&
      filters.status !== undefined &&
      filters.status !== "PUBLISHED"
        ? {
            status: filters.status as PrismaEventStatus,
            createdById: requesterUserId
          }
        : {
            status: PrismaEventStatus.PUBLISHED
          };

    const where: Prisma.EventWhereInput = {
      ...statusFilter,
      ...buildDiscoveryWhere({
        name: filters.name,
        location: filters.location,
        tags: filters.tags
      })
    };

    const skip = (filters.page - 1) * filters.limit;

    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: [
          { isBoosted: "desc" },
          { startAt: "asc" },
          { createdAt: "desc" }
        ],
        skip,
        take: filters.limit,
        select: eventSelect
      }),
      this.prisma.event.count({ where })
    ]);

    return {
      items: rows.map((row) => toEventRecord(row, now)),
      page: filters.page,
      limit: filters.limit,
      total
    };
  }

  public async getMarketplaceSections(
    filters: MarketplaceEventsFilters,
    now: Date
  ): Promise<EventsMarketplaceResponse> {
    await this.expireStaleBoosts(now);

    const baseWhere: Prisma.EventWhereInput = {
      status: PrismaEventStatus.PUBLISHED,
      ...buildDiscoveryWhere({
        name: filters.name,
        location: filters.location,
        tags: filters.tags
      })
    };

    const [promotedRows, upcomingRows, ongoingRows, finishedRows] =
      await Promise.all([
        this.prisma.event.findMany({
          where: {
            ...baseWhere,
            isBoosted: true,
            OR: [{ boostedUntil: null }, { boostedUntil: { gt: now } }]
          },
          orderBy: [{ startAt: "asc" }, { createdAt: "desc" }],
          take: filters.limitPerSection,
          select: eventSelect
        }),
        this.prisma.event.findMany({
          where: {
            ...baseWhere,
            startAt: { gt: now }
          },
          orderBy: [{ isBoosted: "desc" }, { startAt: "asc" }],
          take: filters.limitPerSection,
          select: eventSelect
        }),
        this.prisma.event.findMany({
          where: {
            ...baseWhere,
            startAt: { lte: now },
            endAt: { gte: now }
          },
          orderBy: [{ isBoosted: "desc" }, { endAt: "asc" }],
          take: filters.limitPerSection,
          select: eventSelect
        }),
        this.prisma.event.findMany({
          where: {
            ...baseWhere,
            endAt: { lt: now }
          },
          orderBy: [{ endAt: "desc" }],
          take: filters.limitPerSection,
          select: eventSelect
        })
      ]);

    return {
      promoted: promotedRows.map((row) => toEventRecord(row, now)),
      upcoming: upcomingRows.map((row) => toEventRecord(row, now)),
      ongoing: ongoingRows.map((row) => toEventRecord(row, now)),
      finished: finishedRows.map((row) => toEventRecord(row, now))
    };
  }

  public async update(
    eventId: string,
    data: UpdateEventInput,
    tagIds?: string[]
  ): Promise<EventRecord> {
    try {
      const updateData: Prisma.EventUpdateInput = {};

      if (data.title !== undefined) updateData.title = data.title;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.clubId !== undefined) {
        updateData.club = data.clubId
          ? { connect: { id: data.clubId } }
          : { disconnect: true };
      }
      if (data.city !== undefined) updateData.city = data.city;
      if (data.state !== undefined) updateData.state = data.state;
      if (data.country !== undefined) updateData.country = data.country;
      if (data.address !== undefined) updateData.address = data.address;
      if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;
      if (data.mapsUrl !== undefined) updateData.mapsUrl = data.mapsUrl;
      if (data.externalUrl !== undefined) updateData.externalUrl = data.externalUrl;
      if (data.registrationUrl !== undefined) {
        updateData.registrationUrl = data.registrationUrl;
      }
      if (data.contactName !== undefined) updateData.contactName = data.contactName;
      if (data.contactPhone !== undefined) updateData.contactPhone = data.contactPhone;
      if (data.contactEmail !== undefined) updateData.contactEmail = data.contactEmail;
      if (data.whatsappEnabled !== undefined) {
        updateData.whatsappEnabled = data.whatsappEnabled;
      }
      if (data.whatsappDefaultMessage !== undefined) {
        updateData.whatsappDefaultMessage = data.whatsappDefaultMessage;
      }
      if (data.startDate !== undefined) {
        updateData.startAt = new Date(data.startDate);
      }
      if (data.endDate !== undefined) {
        updateData.endAt = new Date(data.endDate);
      }
      if (data.status !== undefined) {
        updateData.status = data.status as PrismaEventStatus;
        if (data.status === "ARCHIVED") {
          updateData.isBoosted = false;
          updateData.boostedUntil = null;
        }
      }
      if (tagIds !== undefined) {
        updateData.tags = {
          deleteMany: {},
          ...(tagIds.length > 0
            ? {
                create: tagIds.map((tagId) => ({ tagId }))
              }
            : {})
        };
      }

      const updated = await this.prisma.event.update({
        where: { id: eventId },
        data: updateData,
        select: eventSelect
      });

      return toEventRecord(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async updateStatus(
    eventId: string,
    status: EventStatus
  ): Promise<EventRecord> {
    try {
      const updated = await this.prisma.event.update({
        where: { id: eventId },
        data: {
          status: status as PrismaEventStatus,
          ...(status === "ARCHIVED"
            ? { isBoosted: false, boostedUntil: null }
            : {})
        },
        select: eventSelect
      });

      return toEventRecord(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async publish(
    eventId: string,
    publishedAt: Date,
    publishedStartAt: Date,
    publishedEndAt: Date
  ): Promise<EventRecord> {
    try {
      const updated = await this.prisma.event.update({
        where: { id: eventId },
        data: {
          status: PrismaEventStatus.PUBLISHED,
          isBoosted: false,
          boostedUntil: null,
          publishedAt,
          publishedStartAt,
          publishedEndAt
        },
        select: eventSelect
      });

      return toEventRecord(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async archive(eventId: string): Promise<EventRecord> {
    try {
      const updated = await this.prisma.event.update({
        where: { id: eventId },
        data: {
          status: PrismaEventStatus.ARCHIVED,
          isBoosted: false,
          boostedUntil: null
        },
        select: eventSelect
      });

      return toEventRecord(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }

  public async deleteDraft(eventId: string): Promise<void> {
    try {
      await this.prisma.event.delete({
        where: { id: eventId }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  public async markBoosted(
    eventId: string,
    boostedUntil: Date
  ): Promise<EventRecord> {
    try {
      const updated = await this.prisma.event.update({
        where: { id: eventId },
        data: {
          isBoosted: true,
          boostedUntil
        },
        select: eventSelect
      });

      return toEventRecord(updated);
    } catch (error) {
      return mapPrismaError(error);
    }
  }
}
