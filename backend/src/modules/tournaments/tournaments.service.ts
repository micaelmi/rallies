import type { WalletService } from "../wallet/wallet.service.js";
import {
  attachProjectedSourcesToPersistedMatches,
  buildKnockoutBracket,
  buildKnockoutSlotsFromGroups,
  buildProjectedKnockoutBracket,
  collectDownstreamKnockoutMatchIds,
  computeFinalPlacements,
  computeGroupStandings,
  generateGroupAssignments,
  generateRoundRobinMatches,
  resolveBestOfForMatch,
  validateAndNormalizeMatchScore
} from "../leagues/leagues.tournament-engine.js";
import {
  BracketDownstreamStartedError,
  type ScoreboardMatchLookup,
  type SetScoreItem,
  type StageSetRules,
  type TournamentEngineStatus,
  type TournamentFormat,
  type TournamentGroupStandingRow,
  type TournamentGroupView,
  type TournamentSeedingMode
} from "../leagues/leagues.tournaments.types.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  type LeagueMatchFormat,
  type LeaguePlayerLinkStatus,
  type LeagueVisibility,
  type TournamentStatus
} from "../leagues/leagues.types.js";
import type { NotificationsWriter } from "../notifications/notifications.types.js";
import {
  STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS,
  STANDALONE_TOURNAMENT_CREATE_COIN_COST,
  STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST,
  STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES,
  StandaloneTournamentNotFoundError,
  StandaloneTournamentResourceNotFoundError,
  TournamentValidationError,
  UnauthorizedTournamentActionError,
  type ProfileStandaloneTournamentResultView,
  type ProfileStandaloneTournamentResultsResponse,
  type StandaloneBracketEntryRecord,
  type StandaloneBracketResponse,
  type StandaloneCategorySummary,
  type StandaloneParticipantInputItem,
  type StandaloneParticipantPersistenceItem,
  type StandaloneTournamentDetail,
  type StandaloneTournamentsRepository,
  type StandaloneTournamentSummary,
  type TournamentProfilesLookup,
  type TournamentRequester
} from "./tournaments.types.js";

const isCategoryWindowExpired = (
  startsAt: Date,
  nowMs = Date.now()
): boolean => {
  const windowMs =
    STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return nowMs > startsAt.getTime() + windowMs;
};

export class StandaloneTournamentsService {
  public constructor(
    private readonly repository: StandaloneTournamentsRepository,
    private readonly walletService: WalletService,
    private readonly scoreboardLookup?: ScoreboardMatchLookup,
    private readonly profilesLookup?: TournamentProfilesLookup,
    private readonly notifications?: NotificationsWriter
  ) {}

  private canManage(
    detail: Pick<StandaloneTournamentSummary, "createdById">,
    requester?: TournamentRequester
  ): boolean {
    if (!requester?.userId) return false;
    if (requester.role === "PLATFORM_ADMIN") return true;
    return detail.createdById === requester.userId;
  }

  private async resolveTournament(
    tournamentId: string,
    requester: TournamentRequester | undefined,
    requireManager: boolean,
    assignedMatch = false
  ): Promise<StandaloneTournamentDetail> {
    const detail = await this.repository.findDetailById(tournamentId);
    if (!detail) {
      throw new StandaloneTournamentNotFoundError(tournamentId);
    }

    const canManage = this.canManage(detail, requester) ||
      (requester?.userId ? await this.repository.hasManager?.(detail.id, requester.userId) === true : false);
    if (detail.visibility === "PRIVATE" && !canManage && !assignedMatch) {
      throw new UnauthorizedTournamentActionError(
        "This tournament is private."
      );
    }
    if (requireManager && !canManage) {
      throw new UnauthorizedTournamentActionError();
    }

    return {
      ...detail,
      canManage
    };
  }

  private buildBracketResponse(
    tournament: StandaloneTournamentDetail,
    category: StandaloneCategorySummary,
    entry: StandaloneBracketEntryRecord
  ): StandaloneBracketResponse {
    const groupMatches = entry.matches.filter((m) => m.stageType === "GROUP");
    const persistedKnockoutMatches = entry.matches.filter(
      (m) => m.stageType === "KNOCKOUT"
    );
    const persistedThirdPlaceMatch =
      entry.matches.find((m) => m.stageType === "THIRD_PLACE") ?? null;

    const advancingCount =
      entry.format === "GROUPS_AND_KNOCKOUT"
        ? (entry.advancingPerGroup ?? 2)
        : 0;

    const groupStandingsMap: Record<string, TournamentGroupStandingRow[]> = {};
    const groups: TournamentGroupView[] = entry.groups.map((g) => {
      const grpParticipants = entry.participants.filter(
        (p) => p.groupId === g.id
      );
      const grpMatches = groupMatches.filter((m) => m.groupId === g.id);
      const standings = computeGroupStandings({
        participants: grpParticipants,
        matches: grpMatches,
        advancingCount
      });
      groupStandingsMap[g.id] = standings;
      return {
        id: g.id,
        tournamentCategoryEntryId: entry.entryId,
        name: g.name,
        displayOrder: g.displayOrder,
        participants: grpParticipants,
        matches: grpMatches,
        standings
      };
    });

    const isGroupsWithKnockout =
      entry.format === "GROUPS_AND_KNOCKOUT" && groups.length > 0;
    const isKnockoutProjected =
      isGroupsWithKnockout && persistedKnockoutMatches.length === 0;

    const projected = isGroupsWithKnockout
      ? buildProjectedKnockoutBracket({
          entryId: entry.entryId,
          groups,
          advancingPerGroup: entry.advancingPerGroup ?? 2,
          hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
          setRules: entry.stageSetRules
        })
      : null;

    let knockoutMatches = persistedKnockoutMatches;
    let thirdPlaceMatch = persistedThirdPlaceMatch;

    if (isKnockoutProjected && projected) {
      knockoutMatches = projected.knockoutMatches;
      thirdPlaceMatch = projected.thirdPlaceMatch;
    } else if (isGroupsWithKnockout && projected) {
      const enriched = attachProjectedSourcesToPersistedMatches({
        knockoutMatches: persistedKnockoutMatches,
        thirdPlaceMatch: persistedThirdPlaceMatch,
        projectedKnockoutMatches: projected.knockoutMatches,
        projectedThirdPlaceMatch: projected.thirdPlaceMatch
      });
      knockoutMatches = enriched.knockoutMatches;
      thirdPlaceMatch = enriched.thirdPlaceMatch;
    }

    const allGroupMatchesCompleted =
      groupMatches.length > 0 &&
      groupMatches.every(
        (m) => m.status === "COMPLETED" || m.status === "WALKOVER"
      );

    const hasUnresolvedGroupTies = groups.some((g) =>
      g.standings.some((row) => row.hasUnresolvedTie)
    );

    const totalKnockoutRounds = knockoutMatches.reduce(
      (max, m) => Math.max(max, m.roundNumber),
      0
    );
    const finalMatch = knockoutMatches.find(
      (m) => m.roundNumber === totalKnockoutRounds
    );

    let readyToPublish = false;
    if (entry.format === "ROUND_ROBIN_ONLY") {
      readyToPublish = allGroupMatchesCompleted && !hasUnresolvedGroupTies;
    } else if (
      entry.format === "SINGLE_ELIMINATION" ||
      entry.format === "GROUPS_AND_KNOCKOUT"
    ) {
      const finalDone = Boolean(
        !isKnockoutProjected &&
          finalMatch &&
          (finalMatch.status === "COMPLETED" ||
            finalMatch.status === "WALKOVER") &&
          finalMatch.winnerId
      );
      const thirdDone =
        !entry.hasThirdPlaceMatch ||
        !thirdPlaceMatch ||
        ((thirdPlaceMatch.status === "COMPLETED" ||
          thirdPlaceMatch.status === "WALKOVER") &&
          Boolean(thirdPlaceMatch.winnerId));
      readyToPublish = finalDone && thirdDone;
    }

    const placementPreview =
      readyToPublish && entry.format
        ? computeFinalPlacements({
            format: entry.format,
            hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
            participants: entry.participants,
            groupStandings: groupStandingsMap,
            knockoutMatches,
            thirdPlaceMatch,
            pointSchemeRules: entry.pointSchemeSnapshot
          }).previews
        : [];

    const summary: StandaloneTournamentSummary = {
      id: tournament.id,
      name: tournament.name,
      description: tournament.description,
      location: tournament.location,
      imageUrl: tournament.imageUrl,
      startsAt: tournament.startsAt,
      endsAt: tournament.endsAt,
      status: tournament.status,
      mode: tournament.mode,
      visibility: tournament.visibility,
      createdById: tournament.createdById,
      categoriesCount: tournament.categoriesCount,
      createdAt: tournament.createdAt,
      updatedAt: tournament.updatedAt
    };

    return {
      tournament: summary,
      category,
      canManage: tournament.canManage,
      config: {
        entryId: entry.entryId,
        format: entry.format,
        seedingMode: entry.seedingMode,
        hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
        playersPerGroup: entry.playersPerGroup,
        advancingPerGroup: entry.advancingPerGroup,
        stageSetRules: entry.stageSetRules,
        pointSchemeSnapshot: entry.pointSchemeSnapshot,
        engineStatus: entry.engineStatus,
        publishedAt: entry.publishedAt
      },
      participants: entry.participants,
      groups,
      knockoutMatches,
      thirdPlaceMatch,
      isKnockoutProjected,
      allGroupMatchesCompleted,
      hasUnresolvedGroupTies,
      readyToPublish,
      placementPreview
    };
  }

  public async searchPublic(filters: {
    name?: string | undefined;
    status?: TournamentStatus | undefined;
    page: number;
    limit: number;
  }) {
    return this.repository.searchPublic(filters);
  }

  public async listMine(userId: string) {
    const items = await this.repository.listMine(userId);
    return { items };
  }

  public async getDetail(
    tournamentId: string,
    requester?: TournamentRequester
  ): Promise<StandaloneTournamentDetail> {
    return this.resolveTournament(tournamentId, requester, false);
  }

  public async createTournament(
    userId: string,
    input: {
      name: string;
      description?: string | null | undefined;
      location?: string | null | undefined;
      imageUrl?: string | null | undefined;
      startsAt: string;
      endsAt?: string | null | undefined;
      visibility: LeagueVisibility;
      initialCategoryName: string;
      initialCategoryCode: string;
      initialMatchFormat: LeagueMatchFormat;
      idempotencyKey: string;
    }
  ): Promise<StandaloneTournamentDetail> {
    const startsAtDate = new Date(input.startsAt);
    const endsAtDate = input.endsAt ? new Date(input.endsAt) : null;
    if (endsAtDate && endsAtDate.getTime() < startsAtDate.getTime()) {
      throw new TournamentValidationError(
        "Tournament finish date must be on or after the start date.",
        { field: "endsAt" }
      );
    }

    await this.walletService.consumeCredits(
      userId,
      STANDALONE_TOURNAMENT_CREATE_COIN_COST,
      "STANDALONE_TOURNAMENT_CREATE",
      input.idempotencyKey,
      `Standalone tournament creation: ${input.name}`
    );

    const created = await this.repository.create({
      createdById: userId,
      name: input.name,
      description: input.description ?? null,
      location: input.location ?? null,
      imageUrl: input.imageUrl ?? null,
      startsAt: startsAtDate,
      endsAt: endsAtDate,
      visibility: input.visibility,
      initialCategoryName: input.initialCategoryName,
      initialCategoryCode: input.initialCategoryCode.toUpperCase(),
      initialMatchFormat: input.initialMatchFormat
    });

    return {
      ...created,
      canManage: true
    };
  }

  public async updateTournament(
    tournamentId: string,
    requester: TournamentRequester,
    input: {
      name?: string | undefined;
      description?: string | null | undefined;
      location?: string | null | undefined;
      imageUrl?: string | null | undefined;
      startsAt?: string | undefined;
      endsAt?: string | null | undefined;
      status?: TournamentStatus | undefined;
      visibility?: LeagueVisibility | undefined;
    }
  ): Promise<StandaloneTournamentDetail> {
    const existing = await this.resolveTournament(tournamentId, requester, true);

    const hasFinishedCategory = existing.categories.some(
      (c) => c.engineStatus === "COMPLETED" || c.publishedAt !== null
    );
    const datesLocked =
      hasFinishedCategory ||
      existing.status === "COMPLETED" ||
      existing.status === "CANCELLED";

    const startsAtChanged =
      input.startsAt !== undefined &&
      new Date(input.startsAt).getTime() !== existing.startsAt.getTime();
    const endsAtChanged =
      input.endsAt !== undefined &&
      (input.endsAt ? new Date(input.endsAt).getTime() : null) !==
        (existing.endsAt ? existing.endsAt.getTime() : null);

    if ((startsAtChanged || endsAtChanged) && datesLocked) {
      throw new TournamentValidationError(
        "Tournament dates cannot be changed after a category has been finished.",
        { reasonCode: "STARTS_AT_LOCKED" }
      );
    }

    const effectiveStartsAt =
      input.startsAt !== undefined ? new Date(input.startsAt) : existing.startsAt;
    const effectiveEndsAt =
      input.endsAt !== undefined
        ? input.endsAt
          ? new Date(input.endsAt)
          : null
        : existing.endsAt;

    if (effectiveEndsAt && effectiveEndsAt.getTime() < effectiveStartsAt.getTime()) {
      throw new TournamentValidationError(
        "Tournament finish date must be on or after the start date.",
        { field: "endsAt" }
      );
    }

    const updated = await this.repository.update(tournamentId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.startsAt !== undefined
        ? { startsAt: new Date(input.startsAt) }
        : {}),
      ...(input.endsAt !== undefined
        ? { endsAt: input.endsAt ? new Date(input.endsAt) : null }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.visibility !== undefined
        ? { visibility: input.visibility }
        : {})
    });
    if (!updated) {
      throw new StandaloneTournamentNotFoundError(tournamentId);
    }
    return {
      ...updated,
      canManage: true
    };
  }

  public async deleteTournament(
    tournamentId: string,
    requester: TournamentRequester
  ): Promise<{ deleted: true; id: string }> {
    const tournament = await this.resolveTournament(tournamentId, requester, true);
    if (!this.canManage(tournament, requester)) {
      throw new UnauthorizedTournamentActionError();
    }
    const hasCompletedCategory = tournament.categories.some(
      (c) => c.engineStatus === "COMPLETED" || c.publishedAt !== null
    );
    if (hasCompletedCategory) {
      throw new TournamentValidationError(
        "Tournaments with at least one completed category cannot be deleted. Archive it instead.",
        { reasonCode: "CANNOT_DELETE_COMPLETED_TOURNAMENT" }
      );
    }
    const deleted = await this.repository.delete(tournamentId);
    if (!deleted) {
      throw new StandaloneTournamentNotFoundError(tournamentId);
    }
    return { deleted: true, id: tournamentId };
  }

  public async createCategory(
    tournamentId: string,
    requester: TournamentRequester,
    input: {
      name: string;
      code: string;
      matchFormat: LeagueMatchFormat;
      displayOrder: number;
      idempotencyKey?: string | undefined;
    }
  ): Promise<StandaloneCategorySummary> {
    const tournament = await this.resolveTournament(tournamentId, requester, true);
    if (
      tournament.status === "COMPLETED" ||
      tournament.status === "CANCELLED"
    ) {
      throw new TournamentValidationError(
        "Cannot add categories to a completed or cancelled tournament.",
        { reasonCode: "TOURNAMENT_CLOSED" }
      );
    }
    if (isCategoryWindowExpired(tournament.startsAt)) {
      throw new TournamentValidationError(
        "The category registration window for this tournament has expired.",
        { reasonCode: "EVENT_WINDOW_EXPIRED" }
      );
    }
    const code = input.code.trim().toUpperCase();
    if (
      tournament.categories.some(
        (c) => c.code.toUpperCase() === code
      )
    ) {
      throw new TournamentValidationError(
        "Category code already exists in this tournament."
      );
    }
    if (
      tournament.categories.length >= STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES
    ) {
      if (!input.idempotencyKey) {
        throw new TournamentValidationError(
          "An idempotency key is required when adding paid extra categories.",
          { reasonCode: "IDEMPOTENCY_KEY_REQUIRED" }
        );
      }
      await this.walletService.consumeCredits(
        requester.userId!,
        STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST,
        "STANDALONE_TOURNAMENT_EXTRA_CATEGORY",
        input.idempotencyKey,
        `Extra category (${input.name}) for tournament: ${tournament.name}`
      );
    }
    return this.repository.createCategory(tournament.id, {
      name: input.name,
      code,
      matchFormat: input.matchFormat,
      displayOrder: input.displayOrder
    });
  }

  public async updateCategory(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester,
    input: {
      name?: string | undefined;
      code?: string | undefined;
      matchFormat?: LeagueMatchFormat | undefined;
      displayOrder?: number | undefined;
    }
  ): Promise<StandaloneCategorySummary> {
    const tournament = await this.resolveTournament(tournamentId, requester, true);
    const nextCode = input.code?.trim().toUpperCase();
    if (
      nextCode &&
      tournament.categories.some(
        (c) => c.id !== entryId && c.code.toUpperCase() === nextCode
      )
    ) {
      throw new TournamentValidationError(
        "Category code already exists in this tournament."
      );
    }
    const updated = await this.repository.updateCategory(tournament.id, entryId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(nextCode !== undefined ? { code: nextCode } : {}),
      ...(input.matchFormat !== undefined
        ? { matchFormat: input.matchFormat }
        : {}),
      ...(input.displayOrder !== undefined
        ? { displayOrder: input.displayOrder }
        : {})
    });
    if (!updated) {
      throw new StandaloneTournamentResourceNotFoundError("category", entryId);
    }
    return updated;
  }

  public async deleteCategory(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester
  ): Promise<{ deleted: true; id: string }> {
    const tournament = await this.resolveTournament(tournamentId, requester, true);
    if (tournament.categories.length <= 1) {
      throw new TournamentValidationError(
        "A standalone tournament must retain at least one category."
      );
    }
    const target = tournament.categories.find((c) => c.id === entryId);
    if (
      target &&
      (target.engineStatus !== "SETUP" || target.publishedAt !== null)
    ) {
      throw new TournamentValidationError(
        "Cannot delete a category after its draw has started or completed.",
        { reasonCode: "CATEGORY_ALREADY_STARTED" }
      );
    }
    const deleted = await this.repository.deleteCategory(tournament.id, entryId);
    if (!deleted) {
      throw new StandaloneTournamentResourceNotFoundError("category", entryId);
    }
    return { deleted: true, id: entryId };
  }

  private async resolveCategoryContext(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester | undefined,
    requireManager: boolean,
    assignedMatch = false
  ) {
    const tournament = await this.resolveTournament(
      tournamentId,
      requester,
      requireManager,
      assignedMatch
    );
    const category = tournament.categories.find((c) => c.id === entryId);
    if (!category) {
      throw new StandaloneTournamentResourceNotFoundError("category", entryId);
    }
    const entry = await this.repository.getCategoryEntry(tournament.id, entryId);
    if (!entry) {
      throw new StandaloneTournamentResourceNotFoundError("category", entryId);
    }
    return { tournament, category, entry };
  }

  public async getBracket(
    tournamentId: string,
    entryId: string,
    requester?: TournamentRequester
  ): Promise<StandaloneBracketResponse> {
    const { tournament, category, entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      false
    );
    return this.buildBracketResponse(tournament, category, entry);
  }

  public async configureBracket(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester,
    input: {
      format: TournamentFormat;
      seedingMode: TournamentSeedingMode;
      hasThirdPlaceMatch: boolean;
      playersPerGroup?: number | null | undefined;
      advancingPerGroup?: number | null | undefined;
      stageSetRules: StageSetRules;
    }
  ): Promise<StandaloneBracketResponse> {
    await this.resolveCategoryContext(tournamentId, entryId, requester, true);

    if (input.format === "GROUPS_AND_KNOCKOUT") {
      const ppg = input.playersPerGroup ?? 3;
      const adv = input.advancingPerGroup ?? 2;
      if (adv >= ppg) {
        throw new TournamentValidationError(
          "Advancing players per group must be strictly less than players per group."
        );
      }
    }

    const rrBestOf =
      input.stageSetRules.groupStage ?? input.stageSetRules.defaultBestOf ?? 5;
    const normalizedSetRules: StageSetRules =
      input.format === "ROUND_ROBIN_ONLY"
        ? {
            defaultBestOf: rrBestOf,
            groupStage: rrBestOf,
            knockout: rrBestOf,
            final: rrBestOf,
            thirdPlace: rrBestOf
          }
        : input.stageSetRules;

    await this.repository.saveConfig(entryId, {
      format: input.format,
      seedingMode:
        input.format === "ROUND_ROBIN_ONLY" ? "RANDOM" : input.seedingMode,
      hasThirdPlaceMatch:
        input.format === "ROUND_ROBIN_ONLY" ? false : input.hasThirdPlaceMatch,
      playersPerGroup:
        input.format === "GROUPS_AND_KNOCKOUT"
          ? (input.playersPerGroup ?? 3)
          : null,
      advancingPerGroup:
        input.format === "GROUPS_AND_KNOCKOUT"
          ? (input.advancingPerGroup ?? 2)
          : null,
      stageSetRules: normalizedSetRules
    });

    return this.getBracket(tournamentId, entryId, requester);
  }

  public async replaceParticipants(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester,
    participants: StandaloneParticipantInputItem[]
  ): Promise<StandaloneBracketResponse> {
    const { tournament, category, entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );

    const resolveLink = async (
      rawUsername?: string | null
    ): Promise<{
      userId: string | null;
      linkStatus: LeaguePlayerLinkStatus;
    }> => {
      const clean = rawUsername?.trim().replace(/^@+/, "") ?? "";
      if (!clean) {
        return { userId: null, linkStatus: "UNLINKED" };
      }
      if (!this.profilesLookup) {
        throw new TournamentValidationError("Profile lookup is unavailable.");
      }
      const identity =
        await this.profilesLookup.resolveProfileIdentityByUsername(clean);
      if (!identity) {
        throw new StandaloneTournamentResourceNotFoundError("profile", clean);
      }
      const autoAccept =
        identity.userId === requester.userId ||
        identity.autoImportTournamentResults === true;
      return {
        userId: identity.userId,
        linkStatus: autoAccept ? "ACCEPTED" : "PENDING"
      };
    };

    const persistedItems: StandaloneParticipantPersistenceItem[] = [];
    for (const p of participants) {
      if (category.matchFormat === "DOUBLES" && !p.partnerDisplayName?.trim()) {
        throw new TournamentValidationError(
          "Doubles categories require a partner name for every participant."
        );
      }

      const primaryLink = await resolveLink(p.username);
      const partnerLink =
        category.matchFormat === "DOUBLES"
          ? await resolveLink(p.partnerUsername)
          : { userId: null, linkStatus: "UNLINKED" as LeaguePlayerLinkStatus };

      persistedItems.push({
        displayName: p.displayName.trim(),
        clubName: p.clubName?.trim() || null,
        userId: primaryLink.userId,
        linkStatus: primaryLink.linkStatus,
        partnerDisplayName:
          category.matchFormat === "DOUBLES"
            ? (p.partnerDisplayName?.trim() || null)
            : null,
        partnerClubName:
          category.matchFormat === "DOUBLES"
            ? (p.partnerClubName?.trim() || null)
            : null,
        partnerUserId: partnerLink.userId,
        partnerLinkStatus: partnerLink.linkStatus,
        seedNumber: p.seedNumber ?? null
      });
    }

    if (this.notifications) {
      for (const prev of entry.participants) {
        if (prev.linkStatus === "PENDING") {
          await this.notifications.expireByEntity(
            "TOURNAMENT_PARTICIPANT",
            `${prev.id}:PRIMARY`
          );
        }
        if (prev.partnerLinkStatus === "PENDING") {
          await this.notifications.expireByEntity(
            "TOURNAMENT_PARTICIPANT",
            `${prev.id}:PARTNER`
          );
        }
      }
    }

    const created = await this.repository.replaceParticipants(
      entryId,
      persistedItems
    );

    if (this.notifications && requester.userId) {
      for (const row of created) {
        const emitForRole = async (
          role: "PRIMARY" | "PARTNER",
          targetUserId: string | null,
          linkStatus: LeaguePlayerLinkStatus,
          playerName: string
        ) => {
          if (!targetUserId || targetUserId === requester.userId) return;
          if (linkStatus === "PENDING") {
            await this.notifications!.emit({
              userId: targetUserId,
              actorUserId: requester.userId,
              type: "TOURNAMENT_PLAYER_INVITE",
              actionStatus: "PENDING",
              entityType: "TOURNAMENT_PARTICIPANT",
              entityId: `${row.id}:${role}`,
              dedupeKey: `tournament_invite:${row.id}:${role}`,
              payload: {
                participantId: row.id,
                role,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                categoryName: category.name,
                playerName
              }
            });
          } else if (linkStatus === "ACCEPTED") {
            await this.notifications!.emit({
              userId: targetUserId,
              actorUserId: requester.userId,
              type: "TOURNAMENT_RESULT_LINKED",
              actionStatus: "NONE",
              entityType: "TOURNAMENT_PARTICIPANT",
              entityId: `${row.id}:${role}`,
              dedupeKey: `tournament_linked:${tournament.id}:${row.id}:${role}`,
              payload: {
                participantId: row.id,
                role,
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                categoryName: category.name,
                playerName
              }
            });
          }
        };

        await emitForRole("PRIMARY", row.userId, row.linkStatus, row.displayName);
        if (row.partnerDisplayName) {
          await emitForRole(
            "PARTNER",
            row.partnerUserId,
            row.partnerLinkStatus,
            row.partnerDisplayName
          );
        }
      }
    }

    return this.getBracket(tournamentId, entryId, requester);
  }

  public async generateDraw(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester,
    randomSeed?: number,
    onlyIfNoGamesRecorded?: boolean
  ): Promise<StandaloneBracketResponse> {
    const { entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    if (!entry.format) {
      throw new TournamentValidationError(
        "Configure the tournament format before generating the draw."
      );
    }
    if (onlyIfNoGamesRecorded) {
      const hasRecordedGames = entry.matches.some(
        (m) =>
          m.status === "COMPLETED" ||
          m.status === "WALKOVER" ||
          m.status === "IN_PROGRESS" ||
          m.setScores.length > 0
      );
      if (hasRecordedGames) {
        throw new TournamentValidationError(
          "Cannot regenerate groups after match results have been recorded."
        );
      }
    }
    if (entry.participants.length < 2) {
      throw new TournamentValidationError(
        "At least 2 participants are required to generate groups or brackets."
      );
    }

    if (entry.format === "SINGLE_ELIMINATION") {
      const matches = buildKnockoutBracket({
        participants: entry.participants,
        seedingMode: entry.seedingMode,
        hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
        setRules: entry.stageSetRules,
        randomSeed
      });

      await this.repository.saveGeneratedDraw({
        entryId: entry.entryId,
        engineStatus: "KNOCKOUT_IN_PROGRESS",
        groups: [],
        matches
      });
    } else {
      const groups = generateGroupAssignments({
        participants: entry.participants,
        playersPerGroup: entry.playersPerGroup ?? 3,
        advancingPerGroup: entry.advancingPerGroup ?? 2,
        format: entry.format,
        seedingMode: entry.seedingMode,
        randomSeed
      });

      const groupBestOf = resolveBestOfForMatch(
        "GROUP",
        1,
        1,
        entry.stageSetRules
      );
      const groupMatches = groups.flatMap((g) =>
        generateRoundRobinMatches({
          groupTempId: g.tempId,
          participantIds: g.participantIds,
          bestOfSets: groupBestOf
        })
      );

      await this.repository.saveGeneratedDraw({
        entryId: entry.entryId,
        engineStatus: "GROUPS_IN_PROGRESS",
        groups,
        matches: groupMatches
      });
    }

    return this.getBracket(tournamentId, entryId, requester);
  }

  public async saveGroupTiebreak(
    tournamentId: string,
    entryId: string,
    groupId: string,
    requester: TournamentRequester,
    orderedParticipantIds: string[]
  ): Promise<StandaloneBracketResponse> {
    const { entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    const group = entry.groups.find((g) => g.id === groupId);
    if (!group) {
      throw new StandaloneTournamentResourceNotFoundError("group", groupId);
    }

    await this.repository.updateGroupTiebreaks(
      entry.entryId,
      groupId,
      orderedParticipantIds
    );
    return this.getBracket(tournamentId, entryId, requester);
  }

  public async advanceToKnockout(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester
  ): Promise<StandaloneBracketResponse> {
    const { tournament, category, entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    if (entry.format !== "GROUPS_AND_KNOCKOUT") {
      throw new TournamentValidationError(
        "Knockout advancement is only available for GROUPS_AND_KNOCKOUT format."
      );
    }

    const view = this.buildBracketResponse(tournament, category, entry);
    if (!view.allGroupMatchesCompleted) {
      throw new TournamentValidationError(
        "Complete all group stage matches before generating the knockout bracket."
      );
    }
    if (view.hasUnresolvedGroupTies) {
      throw new TournamentValidationError(
        "Resolve tied group positions manually before advancing to knockout."
      );
    }

    const standingsByGroup: Record<string, TournamentGroupStandingRow[]> = {};
    for (const g of view.groups) {
      standingsByGroup[g.id] = g.standings;
    }

    const orderedSlots = buildKnockoutSlotsFromGroups({
      groups: entry.groups,
      groupStandingsByGroupId: standingsByGroup,
      advancingPerGroup: entry.advancingPerGroup ?? 2
    });

    const matches = buildKnockoutBracket({
      orderedSlots,
      hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
      setRules: entry.stageSetRules
    });

    await this.repository.saveKnockoutStageMatches({
      entryId: entry.entryId,
      engineStatus: "KNOCKOUT_IN_PROGRESS",
      matches
    });

    return this.getBracket(tournamentId, entryId, requester);
  }

  public async updateParticipant(
    tournamentId: string,
    entryId: string,
    participantId: string,
    requester: TournamentRequester,
    input: {
      displayName?: string | undefined;
      clubName?: string | null | undefined;
      username?: string | null | undefined;
      partnerDisplayName?: string | null | undefined;
      partnerClubName?: string | null | undefined;
      partnerUsername?: string | null | undefined;
    }
  ): Promise<StandaloneBracketResponse> {
    const { tournament, category, entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    const existing = entry.participants.find((p) => p.id === participantId);
    if (!existing) {
      throw new StandaloneTournamentResourceNotFoundError(
        "participant",
        participantId
      );
    }

    if (!this.repository.updateParticipant) {
      throw new TournamentValidationError("Participant update is unavailable.");
    }

    const resolveLinkUpdate = async (rawUsername: string | null) => {
      const clean = rawUsername?.trim().replace(/^@+/, "") ?? "";
      if (!clean) {
        return {
          userId: null as string | null,
          linkStatus: "UNLINKED" as LeaguePlayerLinkStatus,
          showOnProfile: false
        };
      }
      if (!this.profilesLookup) {
        throw new TournamentValidationError("Profile lookup is unavailable.");
      }
      const identity =
        await this.profilesLookup.resolveProfileIdentityByUsername(clean);
      if (!identity) {
        throw new StandaloneTournamentResourceNotFoundError("profile", clean);
      }
      const autoAccept =
        identity.userId === requester.userId ||
        identity.autoImportTournamentResults === true;
      return {
        userId: identity.userId,
        linkStatus: (autoAccept ? "ACCEPTED" : "PENDING") as LeaguePlayerLinkStatus,
        showOnProfile: autoAccept
      };
    };

    const patch: Parameters<
      NonNullable<StandaloneTournamentsRepository["updateParticipant"]>
    >[2] = {};

    if (input.displayName !== undefined) {
      patch.guestDisplayName = input.displayName.trim();
    }
    if (input.clubName !== undefined) {
      patch.guestClubName = input.clubName?.trim() || null;
    }

    let primaryInviteUserId: string | null = null;
    if (input.username !== undefined) {
      const resolved = await resolveLinkUpdate(input.username);
      if (resolved.userId !== (existing.userId ?? null)) {
        patch.userId = resolved.userId;
        patch.linkStatus = resolved.linkStatus;
        patch.showOnProfile = resolved.showOnProfile;
        if (resolved.linkStatus === "PENDING" && resolved.userId) {
          primaryInviteUserId = resolved.userId;
        }
      }
    }

    let partnerInviteUserId: string | null = null;
    if (category.matchFormat === "DOUBLES") {
      if (input.partnerDisplayName !== undefined) {
        patch.partnerGuestDisplayName =
          input.partnerDisplayName?.trim() || null;
      }
      if (input.partnerClubName !== undefined) {
        patch.partnerGuestClubName = input.partnerClubName?.trim() || null;
      }
      if (input.partnerUsername !== undefined) {
        const resolved = await resolveLinkUpdate(input.partnerUsername);
        if (resolved.userId !== (existing.partnerUserId ?? null)) {
          patch.partnerUserId = resolved.userId;
          patch.partnerLinkStatus = resolved.linkStatus;
          patch.partnerShowOnProfile = resolved.showOnProfile;
          if (resolved.linkStatus === "PENDING" && resolved.userId) {
            partnerInviteUserId = resolved.userId;
          }
        }
      }
    }

    if (Object.keys(patch).length > 0) {
      await this.repository.updateParticipant(entryId, participantId, patch);
    }

    if (this.notifications && requester.userId) {
      if (primaryInviteUserId && primaryInviteUserId !== requester.userId) {
        await this.notifications.emit({
          userId: primaryInviteUserId,
          actorUserId: requester.userId,
          type: "TOURNAMENT_PLAYER_INVITE",
          actionStatus: "PENDING",
          entityType: "TOURNAMENT_PARTICIPANT",
          entityId: `${participantId}:PRIMARY`,
          dedupeKey: `tournament_invite:${participantId}:PRIMARY`,
          payload: {
            participantId,
            role: "PRIMARY",
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            categoryName: category.name,
            playerName: input.displayName?.trim() ?? existing.displayName
          }
        });
      }
      if (partnerInviteUserId && partnerInviteUserId !== requester.userId) {
        await this.notifications.emit({
          userId: partnerInviteUserId,
          actorUserId: requester.userId,
          type: "TOURNAMENT_PLAYER_INVITE",
          actionStatus: "PENDING",
          entityType: "TOURNAMENT_PARTICIPANT",
          entityId: `${participantId}:PARTNER`,
          dedupeKey: `tournament_invite:${participantId}:PARTNER`,
          payload: {
            participantId,
            role: "PARTNER",
            tournamentId: tournament.id,
            tournamentName: tournament.name,
            categoryName: category.name,
            playerName:
              input.partnerDisplayName?.trim() ??
              existing.partnerDisplayName ??
              "Partner"
          }
        });
      }
    }

    return this.getBracket(tournamentId, entryId, requester);
  }

  public async updateMatchScore(
    tournamentId: string,
    entryId: string,
    matchId: string,
    requester: TournamentRequester,
    input: {
      scheduleOnly?: boolean | undefined;
      status?: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "WALKOVER" | undefined;
      winnerId?: string | null | undefined;
      player1SetsWon?: number | undefined;
      player2SetsWon?: number | undefined;
      setScores?: SetScoreItem[] | undefined;
      tableNumber?: string | null | undefined;
      matchTime?: string | null | undefined;
      resetDownstream: boolean;
    },
    delegated?: import("../leagues/leagues.tournaments.types.js").DelegatedMatchWrite
  ): Promise<StandaloneBracketResponse> {
    const { tournament, category, entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      !delegated,
      Boolean(delegated)
    );
    const match = entry.matches.find((m) => m.id === matchId);
    if (!match) {
      throw new StandaloneTournamentResourceNotFoundError("match", matchId);
    }

    if (match.status === "BYE") {
      throw new TournamentValidationError("Cannot manually edit a BYE match.");
    }

    const nextTableNumber =
      input.tableNumber === undefined
        ? undefined
        : input.tableNumber?.trim() || null;
    const nextMatchTime =
      input.matchTime === undefined
        ? undefined
        : input.matchTime?.trim() || null;

    if (input.scheduleOnly) {
      if (!this.repository.updateMatchSchedule) {
        throw new TournamentValidationError("Schedule update is unavailable.");
      }
      await this.repository.updateMatchSchedule(
        entry.entryId,
        match.id,
        nextTableNumber === undefined ? match.tableNumber : nextTableNumber,
        nextMatchTime === undefined ? match.matchTime : nextMatchTime
      );
      return this.getBracket(tournamentId, entryId, requester);
    }

    if (!input.status) {
      throw new TournamentValidationError(
        "Match status is required unless scheduleOnly is true."
      );
    }

    const normalized = validateAndNormalizeMatchScore({
      bestOfSets: match.bestOfSets,
      status: input.status,
      player1Id: match.player1Id,
      player2Id: match.player2Id,
      winnerId: input.winnerId,
      player1SetsWon:
        input.player1SetsWon ??
        (input.status === "IN_PROGRESS" ? match.player1SetsWon : undefined),
      player2SetsWon:
        input.player2SetsWon ??
        (input.status === "IN_PROGRESS" ? match.player2SetsWon : undefined),
      setScores:
        input.setScores ??
        (input.status === "IN_PROGRESS" ? match.setScores : undefined)
    });

    let clearedDownstreamMatchIds: string[] = [];
    const downstreamSlotUpdates: Array<{
      targetMatchId: string;
      slot: 1 | 2;
      participantId: string | null;
    }> = [];

    if (match.stageType === "KNOCKOUT") {
      const winnerChanged = match.winnerId !== normalized.winnerId;
      if (winnerChanged) {
        const downstream = collectDownstreamKnockoutMatchIds(
          entry.matches,
          match.id
        );
        if (downstream.startedMatchIds.length > 0 && !input.resetDownstream) {
          throw new BracketDownstreamStartedError(downstream.startedMatchIds);
        }
        clearedDownstreamMatchIds = downstream.affectedMatchIds;
      }

      if (
        match.nextMatchId &&
        (match.nextMatchSlot === 1 || match.nextMatchSlot === 2)
      ) {
        downstreamSlotUpdates.push({
          targetMatchId: match.nextMatchId,
          slot: match.nextMatchSlot,
          participantId: normalized.winnerId
        });
      }

      if (
        match.loserNextMatchId &&
        (match.loserNextMatchSlot === 1 || match.loserNextMatchSlot === 2)
      ) {
        let loserId: string | null = null;
        if (normalized.winnerId && match.player1Id && match.player2Id) {
          loserId =
            normalized.winnerId === match.player1Id
              ? match.player2Id
              : match.player1Id;
        }
        downstreamSlotUpdates.push({
          targetMatchId: match.loserNextMatchId,
          slot: match.loserNextMatchSlot,
          participantId: loserId
        });
      }
    }

    let nextEngineStatus: TournamentEngineStatus = entry.engineStatus;
    if (entry.format === "GROUPS_AND_KNOCKOUT" && match.stageType === "GROUP") {
      nextEngineStatus = "GROUPS_IN_PROGRESS";
    } else if (
      match.stageType === "KNOCKOUT" ||
      match.stageType === "THIRD_PLACE"
    ) {
      nextEngineStatus = "KNOCKOUT_IN_PROGRESS";
    }

    await this.repository.applyMatchScoreAndProgression({
      entryId: entry.entryId,
      matchId: match.id,
      update: {
        delegated,
        correction: !delegated && requester.userId &&
          (match.status === "COMPLETED" || match.status === "WALKOVER") &&
          (match.status !== normalized.status || match.winnerId !== normalized.winnerId ||
            JSON.stringify(match.setScores) !== JSON.stringify(normalized.setScores))
          ? {
              actorUserId: requester.userId,
              previousStatus: match.status,
              previousWinnerId: match.winnerId,
              previousSetScores: match.setScores
            }
          : undefined,
        status: normalized.status,
        winnerId: normalized.winnerId,
        player1SetsWon: normalized.player1SetsWon,
        player2SetsWon: normalized.player2SetsWon,
        setScores: normalized.setScores,
        tableNumber: nextTableNumber,
        matchTime: nextMatchTime,
        resetDownstream: input.resetDownstream
      },
      clearedDownstreamMatchIds,
      downstreamSlotUpdates,
      nextEngineStatus
    });

    if (delegated) {
      const refreshed = await this.repository.getCategoryEntry(tournamentId, entryId);
      return this.buildBracketResponse(tournament, category, refreshed ?? entry);
    }
    return this.getBracket(tournamentId, entryId, requester);
  }

  public async attachScoreboardSession(
    tournamentId: string,
    entryId: string,
    matchId: string,
    requester: TournamentRequester,
    scoreboardSessionId: string
  ): Promise<StandaloneBracketResponse> {
    const { entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    const match = entry.matches.find((m) => m.id === matchId);
    if (!match) {
      throw new StandaloneTournamentResourceNotFoundError("match", matchId);
    }
    if (!match.player1Id || !match.player2Id) {
      throw new TournamentValidationError(
        "Assign both players before launching a scoreboard session."
      );
    }

    await this.repository.attachScoreboardSession(
      entry.entryId,
      match.id,
      scoreboardSessionId
    );
    return this.getBracket(tournamentId, entryId, requester);
  }

  public async syncScoreboardMatch(
    tournamentId: string,
    entryId: string,
    matchId: string,
    requester: TournamentRequester,
    resetDownstream = false
  ): Promise<StandaloneBracketResponse> {
    const { entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    if (!this.scoreboardLookup) {
      throw new TournamentValidationError("Scoreboard lookup is unavailable.");
    }
    const match = entry.matches.find((m) => m.id === matchId);
    if (!match) {
      throw new StandaloneTournamentResourceNotFoundError("match", matchId);
    }
    if (!match.scoreboardSessionId) {
      throw new TournamentValidationError(
        "No live scoreboard session is attached to this match."
      );
    }

    const finished = await this.scoreboardLookup.findFinishedMatchBySessionId(
      match.scoreboardSessionId
    );
    if (!finished || finished.games.length === 0) {
      throw new TournamentValidationError(
        "Attached scoreboard session is not finished yet."
      );
    }

    return this.updateMatchScore(
      tournamentId,
      entryId,
      matchId,
      requester,
      {
        status: "COMPLETED",
        setScores: finished.games.map((g) => ({
          p1: g.team1Points,
          p2: g.team2Points
        })),
        resetDownstream
      }
    );
  }

  public async completeCategory(
    tournamentId: string,
    entryId: string,
    requester: TournamentRequester
  ): Promise<StandaloneBracketResponse> {
    const { tournament, category, entry } = await this.resolveCategoryContext(
      tournamentId,
      entryId,
      requester,
      true
    );
    if (!entry.format) {
      throw new TournamentValidationError(
        "Configure the tournament format before completing."
      );
    }

    const view = this.buildBracketResponse(tournament, category, entry);
    if (!view.readyToPublish) {
      throw new TournamentValidationError(
        "Complete all required matches before finalizing tournament placements."
      );
    }

    const standingsByGroup: Record<string, TournamentGroupStandingRow[]> = {};
    for (const g of view.groups) {
      standingsByGroup[g.id] = g.standings;
    }

    const computed = computeFinalPlacements({
      format: entry.format,
      hasThirdPlaceMatch: entry.hasThirdPlaceMatch,
      participants: entry.participants,
      groupStandings: standingsByGroup,
      knockoutMatches: view.knockoutMatches,
      thirdPlaceMatch: view.thirdPlaceMatch,
      pointSchemeRules: DEFAULT_POINT_SCHEME_RULES
    });

    await this.repository.completeCategoryPlacements({
      tournamentId: tournament.id,
      entryId: entry.entryId,
      participantPlacements: computed.participantPlacements
    });

    if (this.notifications && requester.userId) {
      const placementByParticipant = new Map(
        computed.participantPlacements.map((p) => [
          p.participantId,
          p.finalPlacement
        ])
      );
      for (const participant of entry.participants) {
        const placement = placementByParticipant.get(participant.id) ?? null;
        if (
          participant.userId &&
          participant.linkStatus === "ACCEPTED" &&
          participant.userId !== requester.userId
        ) {
          await this.notifications.emit({
            userId: participant.userId,
            actorUserId: requester.userId,
            type: "TOURNAMENT_RESULT_LINKED",
            actionStatus: "NONE",
            entityType: "TOURNAMENT_PARTICIPANT",
            entityId: `${participant.id}:PRIMARY`,
            dedupeKey: `tournament_result:${tournament.id}:${participant.id}:PRIMARY`,
            payload: {
              participantId: participant.id,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              categoryName: category.name,
              playerName: participant.displayName,
              placement
            }
          });
        }
        if (
          participant.partnerUserId &&
          participant.partnerLinkStatus === "ACCEPTED" &&
          participant.partnerUserId !== requester.userId
        ) {
          await this.notifications.emit({
            userId: participant.partnerUserId,
            actorUserId: requester.userId,
            type: "TOURNAMENT_RESULT_LINKED",
            actionStatus: "NONE",
            entityType: "TOURNAMENT_PARTICIPANT",
            entityId: `${participant.id}:PARTNER`,
            dedupeKey: `tournament_result:${tournament.id}:${participant.id}:PARTNER`,
            payload: {
              participantId: participant.id,
              tournamentId: tournament.id,
              tournamentName: tournament.name,
              categoryName: category.name,
              playerName: participant.partnerDisplayName ?? participant.displayName,
              placement
            }
          });
        }
      }
    }

    return this.getBracket(tournamentId, entryId, requester);
  }

  public async listProfileResults(
    username: string,
    requester?: TournamentRequester
  ): Promise<ProfileStandaloneTournamentResultsResponse> {
    if (!this.profilesLookup) {
      throw new TournamentValidationError("Profile lookup is unavailable.");
    }

    const cleanUsername = username.trim().replace(/^@+/, "");
    const owner = await this.profilesLookup.resolveVisibleProfileOwnerByUsername(
      cleanUsername,
      requester
    );
    const isOwnerOrAdmin =
      requester?.role === "PLATFORM_ADMIN" ||
      (requester?.userId !== undefined && requester.userId === owner.userId);

    const records =
      (await this.repository.listAcceptedProfileResults?.(owner.userId)) ?? [];

    const items: ProfileStandaloneTournamentResultView[] = [];
    for (const rec of records) {
      const canViewTournament =
        rec.tournamentVisibility === "PUBLIC" ||
        isOwnerOrAdmin ||
        (requester?.userId !== undefined &&
          requester.userId === rec.tournamentCreatedById);
      if (!canViewTournament) {
        continue;
      }
      if (!isOwnerOrAdmin && !rec.showOnProfile) {
        continue;
      }
      items.push({
        participantId: rec.participantId,
        tournamentId: rec.tournamentId,
        tournamentName: rec.tournamentName,
        location: rec.location,
        startsAt: rec.startsAt,
        tournamentStatus: rec.tournamentStatus,
        categoryId: rec.categoryId,
        categoryName: rec.categoryName,
        categoryCode: rec.categoryCode,
        matchFormat: rec.matchFormat,
        playerDisplayName: rec.playerDisplayName,
        partnerDisplayName: rec.partnerDisplayName,
        finalPlacement: rec.finalPlacement,
        engineStatus: rec.engineStatus,
        showOnProfile: rec.showOnProfile
      });
    }

    return {
      username: owner.username,
      canManageVisibility: isOwnerOrAdmin,
      items
    };
  }

  public async updateMyProfileResultVisibility(
    participantId: string,
    requester: TournamentRequester,
    showOnProfile: boolean
  ): Promise<{ participantId: string; showOnProfile: boolean }> {
    if (!requester.userId) {
      throw new UnauthorizedTournamentActionError();
    }
    const updated =
      await this.repository.updateParticipantProfileVisibility?.(
        participantId,
        requester.userId,
        showOnProfile
      );
    if (!updated) {
      throw new StandaloneTournamentResourceNotFoundError(
        "participant",
        participantId
      );
    }
    return updated;
  }

  public async respondToProfileInvite(
    participantId: string,
    requester: TournamentRequester,
    action: "ACCEPT" | "DECLINE"
  ): Promise<{ participantId: string; linkStatus: LeaguePlayerLinkStatus }> {
    if (!requester.userId) {
      throw new UnauthorizedTournamentActionError();
    }

    let result;
    try {
      result = await this.repository.respondToParticipantLinkInvite?.(
        participantId,
        requester.userId,
        action
      );
    } catch (error) {
      if (error instanceof Error && error.message === "INVITE_ALREADY_RESPONDED") {
        throw new TournamentValidationError(
          "This tournament invitation has already been responded to."
        );
      }
      throw error;
    }

    if (!result) {
      throw new StandaloneTournamentResourceNotFoundError(
        "participant",
        participantId
      );
    }

    await this.notifications?.resolveByEntity({
      entityType: "TOURNAMENT_PARTICIPANT",
      entityId: `${result.participantId}:${result.role}`,
      actionStatus: action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
      userId: requester.userId,
      markAsRead: true
    });

    return {
      participantId: result.participantId,
      linkStatus: result.linkStatus
    };
  }
}
