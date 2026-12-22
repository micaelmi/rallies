import { randomUUID } from "node:crypto";
import type { NotificationsWriter } from "../notifications/notifications.types.js";
import type { WalletService } from "../wallet/wallet.service.js";
import {
  attachDuplicateHints,
  computeSeasonStandings,
  computeStageStandings,
  normalizePlayerName,
  resolvePointsForPlacement
} from "./leagues.scoring.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  LEAGUE_BILLING_PERIOD_DAYS,
  LEAGUE_MONTHLY_COIN_COST,
  LeagueNotFoundError,
  LeaguePlayerAlreadyLinkedError,
  LeaguePlayerLinkedDeleteError,
  LeagueResourceNotFoundError,
  LeagueValidationError,
  TOURNAMENT_CREATE_COIN_COST,
  UnauthorizedLeagueActionError,
  type CreateCategoryInput,
  type CreatePointSchemeInput,
  type CreateSeasonInput,
  type LeagueCategoryView,
  type LeagueDetail,
  type LeagueInviteResponseAction,
  type LeagueMemberRole,
  type LeagueMemberView,
  type LeaguePlayerGender,
  type LeaguePlayerInviteView,
  type LeaguePlayerView,
  type LeaguePlayerWithHints,
  type LeaguePointSchemeView,
  type LeagueProfilesLookup,
  type LeagueSeasonView,
  type LeaguesRepository,
  type LeagueSummary,
  type LeagueVisibility,
  type MergeConflictResolution,
  type MergePreviewResponse,
  type MergeResultResponse,
  type PointSchemeRules,
  type ProfileLeaguePodiumView,
  type ProfileLeagueRankingsResponse,
  type ProfileLeagueStandingCardView,
  type StageCategoryEntryDetail,
  type StandingsResponse,
  type TournamentCategoryEntryStatus,
  type TournamentMode,
  type TournamentStageView,
  type TournamentStatus,
  type UpdateCategoryInput,
  type UpdatePointSchemeInput,
  type UpdateSeasonInput
} from "./leagues.types.js";

const RESERVED_LEAGUE_SLUGS = new Set(["mine", "invites", "profiles"]);

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const slugifyLeagueName = (name: string): string => {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return base || "league";
};

const addBillingPeriod = (from: Date): Date =>
  new Date(from.getTime() + LEAGUE_BILLING_PERIOD_DAYS * DAY_IN_MS);

export type LeagueRequester = {
  userId?: string | undefined;
  role?: "USER" | "PLATFORM_ADMIN" | undefined;
};

export class LeaguesService {
  public constructor(
    private readonly leaguesRepository: LeaguesRepository,
    private readonly walletService: WalletService,
    private readonly profilesLookup?: LeagueProfilesLookup,
    private readonly notifications?: NotificationsWriter,
    private readonly stageManagers?: { hasGrant(tournamentId: string, userId: string): Promise<boolean> }
  ) {}

  private async emitLeagueInviteNotification(params: {
    league: LeagueDetail;
    player: LeaguePlayerView;
    inviteId: string;
    targetUserId: string;
    actorUserId: string;
    supersededInviteIds?: string[] | undefined;
  }): Promise<void> {
    if (!this.notifications) return;

    for (const oldId of params.supersededInviteIds ?? []) {
      await this.notifications.expireByEntity("LEAGUE_PLAYER_INVITE", oldId);
    }

    await this.notifications.emit({
      userId: params.targetUserId,
      actorUserId: params.actorUserId,
      type: "LEAGUE_PLAYER_INVITE",
      actionStatus: "PENDING",
      entityType: "LEAGUE_PLAYER_INVITE",
      entityId: params.inviteId,
      dedupeKey: `league_invite:${params.inviteId}`,
      payload: {
        inviteId: params.inviteId,
        leagueId: params.league.id,
        leagueSlug: params.league.slug,
        leagueName: params.league.name,
        leaguePlayerId: params.player.id,
        playerName: params.player.displayName,
        clubName: params.player.clubName
      }
    });
  }

  private canManageLeague(
    league: LeagueDetail,
    requester?: LeagueRequester
  ): boolean {
    if (!requester?.userId) return false;
    if (requester.role === "PLATFORM_ADMIN") return true;
    if (league.ownerId === requester.userId) return true;
    return league.members.some(
      (m) =>
        m.userId === requester.userId &&
        (m.role === "OWNER" || m.role === "ADMIN")
    );
  }

  private async requireLeague(slugOrId: string): Promise<LeagueDetail> {
    const league = await this.leaguesRepository.findLeagueBySlugOrId(slugOrId);
    if (!league) {
      throw new LeagueNotFoundError(slugOrId);
    }
    return league;
  }

  private async requireManager(
    leagueId: string,
    requester: LeagueRequester
  ): Promise<LeagueDetail> {
    const league = await this.requireLeague(leagueId);
    if (!this.canManageLeague(league, requester)) {
      throw new UnauthorizedLeagueActionError();
    }
    return league;
  }

  private async requireOwner(
    leagueId: string,
    requester: LeagueRequester
  ): Promise<LeagueDetail> {
    const league = await this.requireLeague(leagueId);
    if (
      requester.role !== "PLATFORM_ADMIN" &&
      league.ownerId !== requester.userId
    ) {
      throw new UnauthorizedLeagueActionError(
        "Only the league owner can perform this action."
      );
    }
    return league;
  }

  private async requireStageManager(leagueId: string, tournamentId: string, requester: LeagueRequester) {
    const league = await this.leaguesRepository.findLeagueBySlugOrId(leagueId);
    if (!league) throw new LeagueNotFoundError(leagueId);
    if (this.canManageLeague(league, requester)) return league;
    if (requester.userId && league.stages.some((stage) => stage.id === tournamentId) &&
      await this.stageManagers?.hasGrant(tournamentId, requester.userId)) return league;
    throw new UnauthorizedLeagueActionError();
  }

  public async searchPublicLeagues(filters: {
    name?: string | undefined;
    page: number;
    limit: number;
  }): Promise<{
    items: LeagueSummary[];
    page: number;
    limit: number;
    total: number;
  }> {
    return this.leaguesRepository.searchPublicLeagues(filters);
  }

  public async listManagedLeagues(
    userId: string
  ): Promise<{ items: LeagueSummary[] }> {
    const items = await this.leaguesRepository.listManagedLeagues(userId);
    return { items };
  }

  public async getLeague(
    slugOrId: string,
    requester?: LeagueRequester
  ): Promise<LeagueDetail> {
    const league = await this.requireLeague(slugOrId);
    const canManage = this.canManageLeague(league, requester);

    if (league.visibility === "PRIVATE" && !canManage) {
      throw new LeagueNotFoundError(slugOrId);
    }

    return {
      ...league,
      canManage
    };
  }

  public async createLeague(
    ownerId: string,
    input: {
      name: string;
      slug?: string | undefined;
      description?: string | undefined;
      logoUrl?: string | undefined;
      visibility: LeagueVisibility;
      initialSeasonName?: string | undefined;
      defaultPointSchemeName?: string | undefined;
      defaultPointSchemeRules?: PointSchemeRules | undefined;
      idempotencyKey: string;
    }
  ): Promise<LeagueDetail> {
    const slug =
      input.slug ?? `${slugifyLeagueName(input.name)}-${Date.now().toString(36)}`;
    if (RESERVED_LEAGUE_SLUGS.has(slug.toLowerCase())) {
      throw new LeagueValidationError(`The slug "${slug}" is reserved.`);
    }
    const now = new Date();
    const billingExpiresAt = addBillingPeriod(now);

    await this.walletService.consumeCredits(
      ownerId,
      LEAGUE_MONTHLY_COIN_COST,
      "LEAGUE_SUBSCRIPTION_CREATE",
      input.idempotencyKey,
      `Create league ${input.name} (30-day active period)`
    );

    const created = await this.leaguesRepository.createLeague(ownerId, {
      name: input.name,
      slug,
      description: input.description ?? null,
      logoUrl: input.logoUrl ?? null,
      visibility: input.visibility,
      monthlyCoinCost: LEAGUE_MONTHLY_COIN_COST,
      billingStatus: "ACTIVE",
      lastBilledAt: now,
      billingExpiresAt,
      billingCycleKey: randomUUID(),
      initialSeasonName:
        input.initialSeasonName ?? String(now.getUTCFullYear()),
      defaultPointSchemeName: input.defaultPointSchemeName ?? "Standard",
      defaultPointSchemeRules:
        input.defaultPointSchemeRules ?? DEFAULT_POINT_SCHEME_RULES
    });

    return {
      ...created,
      canManage: true
    };
  }

  public async renewLeague(
    leagueId: string,
    requester: LeagueRequester,
    idempotencyKey: string
  ): Promise<LeagueDetail> {
    const league = await this.requireOwner(leagueId, requester);
    const now = new Date();
    const anchor =
      league.billingExpiresAt && league.billingExpiresAt.getTime() > now.getTime()
        ? league.billingExpiresAt
        : now;
    const nextExpiry = addBillingPeriod(anchor);

    await this.walletService.consumeCredits(
      requester.userId!,
      LEAGUE_MONTHLY_COIN_COST,
      "LEAGUE_SUBSCRIPTION_RENEW",
      idempotencyKey,
      `Renew league ${league.name} (30 days)`
    );

    const updated = await this.leaguesRepository.renewLeagueBilling(league.id, {
      lastBilledAt: now,
      billingExpiresAt: nextExpiry,
      billingCycleKey: randomUUID()
    });

    return {
      ...updated,
      canManage: true
    };
  }

  public async updateLeague(
    leagueId: string,
    requester: LeagueRequester,
    input: {
      name?: string | undefined;
      description?: string | null | undefined;
      logoUrl?: string | null | undefined;
      visibility?: LeagueVisibility | undefined;
    }
  ): Promise<LeagueDetail> {
    const league = await this.requireManager(leagueId, requester);
    const updated = await this.leaguesRepository.updateLeague(league.id, input);
    return {
      ...updated,
      canManage: true
    };
  }

  public async addMember(
    leagueId: string,
    requester: LeagueRequester,
    input: {
      userId?: string | undefined;
      username?: string | undefined;
      role: LeagueMemberRole;
    }
  ): Promise<LeagueMemberView> {
    const league = await this.requireOwner(leagueId, requester);
    const targetUser = await this.leaguesRepository.findUserByIdentifier({
      userId: input.userId,
      username: input.username
    });

    if (!targetUser) {
      throw new LeagueResourceNotFoundError(
        "user",
        input.userId ?? input.username ?? ""
      );
    }

    if (targetUser.id === league.ownerId) {
      throw new LeagueValidationError("Cannot modify the league owner role.");
    }

    return this.leaguesRepository.upsertLeagueMember(
      league.id,
      targetUser.id,
      input.role
    );
  }

  public async removeMember(
    leagueId: string,
    targetUserId: string,
    requester: LeagueRequester
  ): Promise<void> {
    const league = await this.requireOwner(leagueId, requester);
    if (targetUserId === league.ownerId) {
      throw new LeagueValidationError("Cannot remove the league owner.");
    }
    const removed = await this.leaguesRepository.removeLeagueMember(
      league.id,
      targetUserId
    );
    if (!removed) {
      throw new LeagueResourceNotFoundError("member", targetUserId);
    }
  }

  public async listManagers(leagueId: string, requester: LeagueRequester) {
    const league = await this.requireOwner(leagueId, requester);
    return league.members.filter((member) => member.userId !== league.ownerId &&
      (member.role === "ADMIN" || member.role === "OWNER"));
  }

  public async createSeason(
    leagueId: string,
    requester: LeagueRequester,
    input: CreateSeasonInput
  ): Promise<LeagueSeasonView> {
    const league = await this.requireManager(leagueId, requester);
    return this.leaguesRepository.createSeason(league.id, input);
  }

  public async updateSeason(
    leagueId: string,
    seasonId: string,
    requester: LeagueRequester,
    input: UpdateSeasonInput
  ): Promise<LeagueSeasonView> {
    const league = await this.requireManager(leagueId, requester);
    const updated = await this.leaguesRepository.updateSeason(
      league.id,
      seasonId,
      input
    );
    if (!updated) {
      throw new LeagueResourceNotFoundError("season", seasonId);
    }
    return updated;
  }

  public async createCategory(
    leagueId: string,
    seasonId: string,
    requester: LeagueRequester,
    input: CreateCategoryInput
  ): Promise<LeagueCategoryView> {
    const league = await this.requireManager(leagueId, requester);
    const season = await this.leaguesRepository.findSeasonById(
      league.id,
      seasonId
    );
    if (!season) {
      throw new LeagueResourceNotFoundError("season", seasonId);
    }
    return this.leaguesRepository.createCategory(season.id, {
      ...input,
      code: input.code.toUpperCase()
    });
  }

  public async updateCategory(
    leagueId: string,
    seasonId: string,
    categoryId: string,
    requester: LeagueRequester,
    input: UpdateCategoryInput
  ): Promise<LeagueCategoryView> {
    const league = await this.requireManager(leagueId, requester);
    const updated = await this.leaguesRepository.updateCategory(
      league.id,
      seasonId,
      categoryId,
      {
        ...input,
        ...(input.code !== undefined ? { code: input.code.toUpperCase() } : {})
      }
    );
    if (!updated) {
      throw new LeagueResourceNotFoundError("category", categoryId);
    }
    return updated;
  }

  public async deleteCategory(
    leagueId: string,
    seasonId: string,
    categoryId: string,
    requester: LeagueRequester
  ): Promise<void> {
    const league = await this.requireManager(leagueId, requester);
    const deleted = await this.leaguesRepository.deleteCategory(
      league.id,
      seasonId,
      categoryId
    );
    if (!deleted) {
      throw new LeagueResourceNotFoundError("category", categoryId);
    }
  }

  public async createPointScheme(
    leagueId: string,
    requester: LeagueRequester,
    input: CreatePointSchemeInput
  ): Promise<LeaguePointSchemeView> {
    const league = await this.requireManager(leagueId, requester);
    return this.leaguesRepository.createPointScheme(league.id, input);
  }

  public async updatePointScheme(
    leagueId: string,
    schemeId: string,
    requester: LeagueRequester,
    input: UpdatePointSchemeInput
  ): Promise<LeaguePointSchemeView> {
    const league = await this.requireManager(leagueId, requester);
    const updated = await this.leaguesRepository.updatePointScheme(
      league.id,
      schemeId,
      input
    );
    if (!updated) {
      throw new LeagueResourceNotFoundError("pointScheme", schemeId);
    }
    return updated;
  }

  public async listPlayers(
    leagueId: string,
    requester: LeagueRequester,
    search?: string
  ): Promise<{ items: LeaguePlayerWithHints[] }> {
    const league = await this.requireManager(leagueId, requester);
    const players = await this.leaguesRepository.listPlayers(league.id, search);
    return {
      items: attachDuplicateHints(players)
    };
  }

  private async resolveInviteTarget(
    leagueId: string,
    rawUsername: string,
    excludePlayerId?: string
  ): Promise<{
    userId: string;
    username: string;
    fullName: string | null;
    avatarUrl: string | null;
    autoImportTournamentResults?: boolean | undefined;
  }> {
    const cleanUsername = rawUsername.trim().replace(/^@+/, "");
    if (!cleanUsername) {
      throw new LeagueValidationError("Username cannot be empty.");
    }
    if (!this.profilesLookup) {
      throw new LeagueValidationError("Profile lookup is unavailable.");
    }

    const identity =
      await this.profilesLookup.resolveProfileIdentityByUsername(cleanUsername);
    if (!identity) {
      throw new LeagueResourceNotFoundError("profile", cleanUsername);
    }

    const existingAccepted =
      await this.leaguesRepository.findAcceptedPlayerByUserId(
        leagueId,
        identity.userId,
        excludePlayerId
      );
    if (existingAccepted) {
      throw new LeaguePlayerAlreadyLinkedError({
        existingPlayerId: existingAccepted.id,
        existingPlayerName: existingAccepted.displayName,
        username: identity.username
      });
    }

    return identity;
  }

  public async createPlayer(
    leagueId: string,
    requester: LeagueRequester,
    input: {
      displayName: string;
      clubName?: string | undefined;
      affiliation?: string | undefined;
      countryCode?: string | undefined;
      birthDate?: string | null | undefined;
      gender?: LeaguePlayerGender | null | undefined;
      rating?: number | null | undefined;
      username?: string | null | undefined;
    }
  ): Promise<LeaguePlayerView> {
    const league = await this.requireManager(leagueId, requester);
    const trimmedUsername =
      typeof input.username === "string"
        ? input.username.trim().replace(/^@+/, "")
        : "";

    const targetIdentity = trimmedUsername
      ? await this.resolveInviteTarget(league.id, trimmedUsername)
      : null;

    const created = await this.leaguesRepository.createPlayer(league.id, {
      displayName: input.displayName,
      normalizedName: normalizePlayerName(input.displayName),
      clubName: input.clubName ?? null,
      affiliation: input.affiliation ?? null,
      countryCode: input.countryCode ?? null,
      birthDate: input.birthDate ? new Date(`${input.birthDate}T00:00:00.000Z`) : null,
      gender: input.gender ?? null,
      rating: input.rating ?? null
    });

    if (targetIdentity && requester.userId) {
      const autoAccept =
        targetIdentity.userId === requester.userId ||
        targetIdentity.autoImportTournamentResults === true;
      const invited = await this.leaguesRepository.createPlayerInvite({
        leagueId: league.id,
        leaguePlayerId: created.id,
        invitedUserId: targetIdentity.userId,
        invitedByUserId: requester.userId,
        autoAccept
      });

      if (autoAccept) {
        if (targetIdentity.userId !== requester.userId) {
          await this.notifications?.emit({
            userId: targetIdentity.userId,
            actorUserId: requester.userId,
            type: "TOURNAMENT_RESULT_LINKED",
            actionStatus: "NONE",
            entityType: "LEAGUE_PLAYER",
            entityId: invited.player.id,
            dedupeKey: `league_linked:${invited.player.id}:${targetIdentity.userId}`,
            payload: {
              leagueId: league.id,
              leagueSlug: league.slug,
              leagueName: league.name,
              tournamentName: league.name,
              leaguePlayerId: invited.player.id,
              playerName: invited.player.displayName
            }
          });
        }
      } else {
        await this.emitLeagueInviteNotification({
          league,
          player: invited.player,
          inviteId: invited.invite.id,
          targetUserId: targetIdentity.userId,
          actorUserId: requester.userId
        });
      }
      return invited.player;
    }

    return created;
  }

  public async updatePlayer(
    leagueId: string,
    playerId: string,
    requester: LeagueRequester,
    input: {
      displayName?: string | undefined;
      clubName?: string | null | undefined;
      affiliation?: string | null | undefined;
      countryCode?: string | null | undefined;
      birthDate?: string | null | undefined;
      gender?: LeaguePlayerGender | null | undefined;
      rating?: number | null | undefined;
      username?: string | null | undefined;
    }
  ): Promise<LeaguePlayerView> {
    const league = await this.requireManager(leagueId, requester);
    const updated = await this.leaguesRepository.updatePlayer(
      league.id,
      playerId,
      {
        ...(input.displayName !== undefined
          ? {
              displayName: input.displayName,
              normalizedName: normalizePlayerName(input.displayName)
            }
          : {}),
        ...(input.clubName !== undefined ? { clubName: input.clubName } : {}),
        ...(input.affiliation !== undefined
          ? { affiliation: input.affiliation }
          : {}),
        ...(input.countryCode !== undefined
          ? { countryCode: input.countryCode }
          : {}),
        ...(input.birthDate !== undefined
          ? {
              birthDate: input.birthDate
                ? new Date(`${input.birthDate}T00:00:00.000Z`)
                : null
            }
          : {}),
        ...(input.gender !== undefined ? { gender: input.gender } : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {})
      }
    );
    if (!updated) {
      throw new LeagueResourceNotFoundError("player", playerId);
    }

    if (input.username === null) {
      const unlinked = await this.leaguesRepository.unlinkPlayer(
        league.id,
        playerId
      );
      return unlinked ?? updated;
    }

    const trimmedUsername =
      typeof input.username === "string"
        ? input.username.trim().replace(/^@+/, "")
        : "";
    if (trimmedUsername && requester.userId) {
      const targetIdentity = await this.resolveInviteTarget(
        league.id,
        trimmedUsername,
        playerId
      );
      const invited = await this.leaguesRepository.createPlayerInvite({
        leagueId: league.id,
        leaguePlayerId: playerId,
        invitedUserId: targetIdentity.userId,
        invitedByUserId: requester.userId
      });
      return invited.player;
    }

    return updated;
  }

  public async getMergePreview(
    leagueId: string,
    requester: LeagueRequester,
    sourcePlayerId: string,
    targetPlayerId: string
  ): Promise<MergePreviewResponse> {
    const league = await this.requireManager(leagueId, requester);
    if (sourcePlayerId === targetPlayerId) {
      throw new LeagueValidationError(
        "Source player and target player must be different."
      );
    }
    const preview = await this.leaguesRepository.getMergePreview(
      league.id,
      sourcePlayerId,
      targetPlayerId
    );
    if (!preview) {
      throw new LeagueResourceNotFoundError(
        "player",
        `${sourcePlayerId} / ${targetPlayerId}`
      );
    }
    return preview;
  }

  public async mergePlayers(
    leagueId: string,
    requester: LeagueRequester,
    input: {
      sourcePlayerId: string;
      targetPlayerId: string;
      conflictResolution: MergeConflictResolution;
    }
  ): Promise<MergeResultResponse> {
    const league = await this.requireManager(leagueId, requester);
    if (input.sourcePlayerId === input.targetPlayerId) {
      throw new LeagueValidationError(
        "Source player and target player must be different."
      );
    }
    const result = await this.leaguesRepository.mergePlayers(
      league.id,
      input.sourcePlayerId,
      input.targetPlayerId,
      input.conflictResolution
    );
    if (!result) {
      throw new LeagueResourceNotFoundError(
        "player",
        `${input.sourcePlayerId} / ${input.targetPlayerId}`
      );
    }
    return result;
  }

  public async createStage(
    leagueId: string,
    requester: LeagueRequester,
    input: {
      seasonId: string;
      eventId?: string | undefined;
      stageNumber?: number | undefined;
      name: string;
      location?: string | undefined;
      startsAt: string;
      mode: TournamentMode;
      idempotencyKey: string;
    }
  ): Promise<TournamentStageView> {
    const league = await this.requireManager(leagueId, requester);

    // Validate all cross-entity invariants BEFORE charging coins
    const season = await this.leaguesRepository.findSeasonById(
      league.id,
      input.seasonId
    );
    if (!season) {
      throw new LeagueResourceNotFoundError("season", input.seasonId);
    }

    if (input.eventId) {
      const exists = await this.leaguesRepository.eventExists(input.eventId);
      if (!exists) {
        throw new LeagueResourceNotFoundError("event", input.eventId);
      }
    }

    await this.walletService.consumeCredits(
      requester.userId!,
      TOURNAMENT_CREATE_COIN_COST,
      "TOURNAMENT_CREATE",
      input.idempotencyKey,
      `Create stage ${input.name} in ${league.name}`
    );

    return this.leaguesRepository.createStage({
      leagueId: league.id,
      seasonId: season.id,
      eventId: input.eventId ?? null,
      createdById: requester.userId!,
      stageNumber: input.stageNumber ?? null,
      name: input.name,
      location: input.location ?? null,
      startsAt: new Date(input.startsAt),
      mode: input.mode
    });
  }

  public async updateStage(
    leagueId: string,
    tournamentId: string,
    requester: LeagueRequester,
    input: {
      stageNumber?: number | null | undefined;
      name?: string | undefined;
      location?: string | null | undefined;
      startsAt?: string | undefined;
      status?: TournamentStatus | undefined;
      mode?: TournamentMode | undefined;
      eventId?: string | null | undefined;
    }
  ): Promise<TournamentStageView> {
    const league = await this.requireStageManager(leagueId, tournamentId, requester);

    if (input.eventId) {
      const exists = await this.leaguesRepository.eventExists(input.eventId);
      if (!exists) {
        throw new LeagueResourceNotFoundError("event", input.eventId);
      }
    }

    const updated = await this.leaguesRepository.updateStage(
      league.id,
      tournamentId,
      {
        ...(input.stageNumber !== undefined
          ? { stageNumber: input.stageNumber }
          : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.startsAt !== undefined
          ? { startsAt: new Date(input.startsAt) }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.mode !== undefined ? { mode: input.mode } : {}),
        ...(input.eventId !== undefined ? { eventId: input.eventId } : {})
      }
    );

    if (!updated) {
      throw new LeagueResourceNotFoundError("stage", tournamentId);
    }

    return updated;
  }

  public async deleteLeague(
    leagueId: string,
    requester: LeagueRequester
  ): Promise<{ deleted: true; id: string }> {
    const league = await this.requireOwner(leagueId, requester);
    const deleted = await this.leaguesRepository.deleteLeague(league.id);
    if (!deleted) {
      throw new LeagueResourceNotFoundError("league", leagueId);
    }
    return { deleted: true, id: league.id };
  }

  public async deleteSeason(
    leagueId: string,
    seasonId: string,
    requester: LeagueRequester
  ): Promise<{ deleted: true; id: string }> {
    const league = await this.requireManager(leagueId, requester);
    const deleted = await this.leaguesRepository.deleteSeason(
      league.id,
      seasonId
    );
    if (!deleted) {
      throw new LeagueResourceNotFoundError("season", seasonId);
    }
    return { deleted: true, id: seasonId };
  }

  public async deleteStage(
    leagueId: string,
    tournamentId: string,
    requester: LeagueRequester
  ): Promise<{ deleted: true; id: string }> {
    const league = await this.requireManager(leagueId, requester);
    const deleted = await this.leaguesRepository.deleteStage(
      league.id,
      tournamentId
    );
    if (!deleted) {
      throw new LeagueResourceNotFoundError("stage", tournamentId);
    }
    return { deleted: true, id: tournamentId };
  }

  public async deletePlayer(
    leagueId: string,
    playerId: string,
    requester: LeagueRequester
  ): Promise<{ deleted: true; id: string }> {
    const league = await this.requireManager(leagueId, requester);
    const player = await this.leaguesRepository.findPlayerById(
      league.id,
      playerId
    );
    if (!player) {
      throw new LeagueResourceNotFoundError("player", playerId);
    }
    if (player.userId !== null || player.linkStatus === "ACCEPTED") {
      throw new LeaguePlayerLinkedDeleteError(player.id);
    }
    const deleted = await this.leaguesRepository.deletePlayer(
      league.id,
      player.id
    );
    if (!deleted) {
      throw new LeagueResourceNotFoundError("player", playerId);
    }
    return { deleted: true, id: player.id };
  }

  public async getStageCategoryResults(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester
  ): Promise<StageCategoryEntryDetail> {
    const league = await this.requireStageManager(leagueId, tournamentId, requester);
    const stage = await this.leaguesRepository.findStageById(
      league.id,
      tournamentId
    );
    if (!stage) {
      throw new LeagueResourceNotFoundError("stage", tournamentId);
    }
    const category = await this.leaguesRepository.findCategoryById(
      league.id,
      categoryId
    );
    if (!category) {
      throw new LeagueResourceNotFoundError("category", categoryId);
    }

    const existing = await this.leaguesRepository.getStageCategoryEntry(
      league.id,
      stage.id,
      category.id
    );

    if (existing) {
      return existing;
    }

    const defaultScheme =
      league.pointSchemes.find((s) => s.isDefault) ?? league.pointSchemes[0];

    return {
      id: "",
      tournamentId: stage.id,
      categoryId: category.id,
      status: "ACTIVE",
      pointSchemeSnapshot: defaultScheme?.rules ?? DEFAULT_POINT_SCHEME_RULES,
      results: []
    };
  }

  public async saveStageCategoryResults(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester,
    input: {
      status: TournamentCategoryEntryStatus;
      pointSchemeSnapshot: PointSchemeRules;
      publishStage: boolean;
      results: Array<{
        leaguePlayerId: string;
        partnerPlayerId?: string | null | undefined;
        placement: number;
        pointsAwarded?: number | undefined;
        isWalkover: boolean;
      }>;
    }
  ): Promise<StageCategoryEntryDetail> {
    const league = await this.requireStageManager(leagueId, tournamentId, requester);
    const stage = await this.leaguesRepository.findStageById(
      league.id,
      tournamentId
    );
    if (!stage) {
      throw new LeagueResourceNotFoundError("stage", tournamentId);
    }

    const category = await this.leaguesRepository.findCategoryById(
      league.id,
      categoryId
    );
    if (!category || category.seasonId !== stage.seasonId) {
      throw new LeagueResourceNotFoundError("category", categoryId);
    }

    if (input.status === "CANCELLED_NO_QUORUM") {
      return this.leaguesRepository.saveStageCategoryResults({
        leagueId: league.id,
        tournamentId: stage.id,
        categoryId: category.id,
        status: "CANCELLED_NO_QUORUM",
        pointSchemeSnapshot: input.pointSchemeSnapshot,
        publishStage: input.publishStage,
        results: []
      });
    }

    const isDoubles = category.matchFormat === "DOUBLES";
    const usedPlayerIds = new Set<string>();
    const allReferencedIds = new Set<string>();

    for (const row of input.results) {
      if (usedPlayerIds.has(row.leaguePlayerId)) {
        throw new LeagueValidationError(
          "Duplicate canonical player in the same stage category results.",
          { playerId: row.leaguePlayerId }
        );
      }
      usedPlayerIds.add(row.leaguePlayerId);
      allReferencedIds.add(row.leaguePlayerId);

      if (isDoubles) {
        if (!row.isWalkover && !row.partnerPlayerId) {
          throw new LeagueValidationError(
            "Doubles category results require a partnerPlayerId for non-walkover entries.",
            { playerId: row.leaguePlayerId }
          );
        }
        if (row.partnerPlayerId) {
          if (row.partnerPlayerId === row.leaguePlayerId) {
            throw new LeagueValidationError(
              "A player cannot be partnered with themselves.",
              { playerId: row.leaguePlayerId }
            );
          }
          if (usedPlayerIds.has(row.partnerPlayerId)) {
            throw new LeagueValidationError(
              "Duplicate canonical player in doubles partner slot.",
              { playerId: row.partnerPlayerId }
            );
          }
          usedPlayerIds.add(row.partnerPlayerId);
          allReferencedIds.add(row.partnerPlayerId);
        }
      } else if (row.partnerPlayerId) {
        throw new LeagueValidationError(
          "partnerPlayerId is only allowed in DOUBLES categories."
        );
      }
    }

    const foundPlayers = await this.leaguesRepository.findPlayersByIds(
      league.id,
      Array.from(allReferencedIds)
    );
    if (foundPlayers.length !== allReferencedIds.size) {
      const foundSet = new Set(foundPlayers.map((p) => p.id));
      const missing = Array.from(allReferencedIds).filter((id) => !foundSet.has(id));
      throw new LeagueResourceNotFoundError("player", missing.join(","));
    }

    const normalizedRows = input.results.map((row) => ({
      leaguePlayerId: row.leaguePlayerId,
      partnerPlayerId: isDoubles ? (row.partnerPlayerId ?? null) : null,
      placement: row.placement,
      pointsAwarded: row.isWalkover
        ? 0
        : (row.pointsAwarded ??
          resolvePointsForPlacement(
            row.placement,
            false,
            input.pointSchemeSnapshot
          )),
      isWalkover: row.isWalkover
    }));

    return this.leaguesRepository.saveStageCategoryResults({
      leagueId: league.id,
      tournamentId: stage.id,
      categoryId: category.id,
      status: "ACTIVE",
      pointSchemeSnapshot: input.pointSchemeSnapshot,
      publishStage: input.publishStage,
      results: normalizedRows
    });
  }

  public async getStandings(
    slugOrId: string,
    requester: LeagueRequester | undefined,
    query: {
      seasonId?: string | undefined;
      categoryId?: string | undefined;
      tournamentId?: string | undefined;
      search?: string | undefined;
    }
  ): Promise<StandingsResponse> {
    const league = await this.getLeague(slugOrId, requester);

    const season =
      (query.seasonId
        ? league.seasons.find((s) => s.id === query.seasonId)
        : league.seasons.find((s) => s.isActive) ?? league.seasons[0]) ?? null;

    if (!season) {
      return {
        leagueId: league.id,
        leagueSlug: league.slug,
        seasonId: null,
        seasonName: null,
        category: null,
        viewMode: query.tournamentId ? "STAGE" : "SEASON",
        tournamentId: query.tournamentId ?? null,
        entryStatus: null,
        stages: [],
        podium: [],
        rows: []
      };
    }

    const category =
      (query.categoryId
        ? season.categories.find((c) => c.id === query.categoryId)
        : season.categories[0]) ?? null;

    if (!category) {
      return {
        leagueId: league.id,
        leagueSlug: league.slug,
        seasonId: season.id,
        seasonName: season.name,
        category: null,
        viewMode: query.tournamentId ? "STAGE" : "SEASON",
        tournamentId: query.tournamentId ?? null,
        entryStatus: null,
        stages: [],
        podium: [],
        rows: []
      };
    }

    const { stages, entries } =
      await this.leaguesRepository.listSeasonCategoryEntriesForStandings(
        league.id,
        season.id,
        category.id
      );

    if (query.tournamentId) {
      const tournament = stages.find((s) => s.id === query.tournamentId);
      if (!tournament) {
        throw new LeagueResourceNotFoundError("stage", query.tournamentId);
      }
      return computeStageStandings({
        leagueId: league.id,
        leagueSlug: league.slug,
        seasonId: season.id,
        seasonName: season.name,
        category,
        tournament,
        stages,
        entries,
        search: query.search
      });
    }

    return computeSeasonStandings({
      leagueId: league.id,
      leagueSlug: league.slug,
      seasonId: season.id,
      seasonName: season.name,
      category,
      stages,
      entries,
      search: query.search
    });
  }

  public async invitePlayer(
    leagueId: string,
    playerId: string,
    requester: LeagueRequester,
    input: { username: string }
  ): Promise<{ player: LeaguePlayerView; invite: LeaguePlayerInviteView }> {
    const league = await this.requireManager(leagueId, requester);
    if (!requester.userId) {
      throw new UnauthorizedLeagueActionError();
    }

    const player = await this.leaguesRepository.findPlayerById(
      league.id,
      playerId
    );
    if (!player) {
      throw new LeagueResourceNotFoundError("player", playerId);
    }

    const targetIdentity = await this.resolveInviteTarget(
      league.id,
      input.username,
      playerId
    );

    if (
      player.linkStatus === "ACCEPTED" &&
      player.userId &&
      player.userId !== targetIdentity.userId
    ) {
      throw new LeagueValidationError(
        "Unlink this player before inviting a different Rallies profile."
      );
    }

    const supersededInviteIds =
      (await this.leaguesRepository.findPendingInviteIdsByPlayerId?.(
        player.id
      )) ?? [];

    const autoAccept =
      targetIdentity.userId === requester.userId ||
      targetIdentity.autoImportTournamentResults === true;

    const invited = await this.leaguesRepository.createPlayerInvite({
      leagueId: league.id,
      leaguePlayerId: player.id,
      invitedUserId: targetIdentity.userId,
      invitedByUserId: requester.userId,
      autoAccept
    });

    if (autoAccept) {
      for (const oldId of supersededInviteIds) {
        await this.notifications?.expireByEntity("LEAGUE_PLAYER_INVITE", oldId);
      }
      if (targetIdentity.userId !== requester.userId) {
        await this.notifications?.emit({
          userId: targetIdentity.userId,
          actorUserId: requester.userId,
          type: "TOURNAMENT_RESULT_LINKED",
          actionStatus: "NONE",
          entityType: "LEAGUE_PLAYER",
          entityId: invited.player.id,
          dedupeKey: `league_linked:${invited.player.id}:${targetIdentity.userId}`,
          payload: {
            leagueId: league.id,
            leagueSlug: league.slug,
            leagueName: league.name,
            tournamentName: league.name,
            leaguePlayerId: invited.player.id,
            playerName: invited.player.displayName
          }
        });
      }
    } else {
      await this.emitLeagueInviteNotification({
        league,
        player: invited.player,
        inviteId: invited.invite.id,
        targetUserId: targetIdentity.userId,
        actorUserId: requester.userId,
        supersededInviteIds
      });
    }

    return invited;
  }

  public async unlinkPlayer(
    leagueId: string,
    playerId: string,
    requester: LeagueRequester
  ): Promise<LeaguePlayerView> {
    const league = await this.requireManager(leagueId, requester);
    const pendingInviteIds =
      (await this.leaguesRepository.findPendingInviteIdsByPlayerId?.(
        playerId
      )) ?? [];
    const unlinked = await this.leaguesRepository.unlinkPlayer(
      league.id,
      playerId
    );
    if (!unlinked) {
      throw new LeagueResourceNotFoundError("player", playerId);
    }

    if (this.notifications) {
      for (const inviteId of pendingInviteIds) {
        await this.notifications.expireByEntity(
          "LEAGUE_PLAYER_INVITE",
          inviteId
        );
      }
    }

    return unlinked;
  }

  public async listMyInvites(
    requester: LeagueRequester,
    status: "PENDING" | "ALL" = "PENDING"
  ): Promise<{ items: LeaguePlayerInviteView[] }> {
    if (!requester.userId) {
      throw new UnauthorizedLeagueActionError();
    }
    const items = await this.leaguesRepository.listInvitesForUser(
      requester.userId,
      status
    );
    return { items };
  }

  public async respondToInvite(
    inviteId: string,
    requester: LeagueRequester,
    action: LeagueInviteResponseAction
  ): Promise<{ invite: LeaguePlayerInviteView; player: LeaguePlayerView }> {
    if (!requester.userId) {
      throw new UnauthorizedLeagueActionError();
    }
    const result = await this.leaguesRepository.respondToInvite(
      inviteId,
      requester.userId,
      action
    );

    await this.notifications?.resolveByEntity({
      entityType: "LEAGUE_PLAYER_INVITE",
      entityId: inviteId,
      actionStatus: action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
      userId: requester.userId,
      markAsRead: true
    });

    return result;
  }

  public async getProfileLeagueRankings(
    username: string,
    requester?: LeagueRequester
  ): Promise<ProfileLeagueRankingsResponse> {
    if (!this.profilesLookup) {
      throw new LeagueValidationError("Profile lookup is unavailable.");
    }

    const cleanUsername = username.trim().replace(/^@+/, "");
    const owner = await this.profilesLookup.resolveVisibleProfileOwnerByUsername(
      cleanUsername,
      requester
    );

    const records = await this.leaguesRepository.listAcceptedPlayerLeaguesForUser(
      owner.userId
    );

    const isOwnerOrAdmin =
      requester?.role === "PLATFORM_ADMIN" ||
      (requester?.userId !== undefined && requester.userId === owner.userId);

    const items: ProfileLeagueStandingCardView[] = [];

    for (const record of records) {
      const isVisibleOnProfile = record.leaguePlayer.showOnProfile ?? true;
      if (!isOwnerOrAdmin && !isVisibleOnProfile) {
        continue;
      }

      const canViewPrivate =
        record.league.visibility === "PUBLIC" ||
        requester?.role === "PLATFORM_ADMIN" ||
        requester?.userId === owner.userId ||
        requester?.userId === record.league.ownerId ||
        (requester?.userId
          ? record.league.managerUserIds.includes(requester.userId)
          : false);

      if (!canViewPrivate || !record.season) {
        continue;
      }

      for (const category of record.season.categories) {
        const entries = record.entriesByCategory[category.id] ?? [];
        const standings = computeSeasonStandings({
          leagueId: record.league.id,
          leagueSlug: record.league.slug,
          seasonId: record.season.id,
          seasonName: record.season.name,
          category,
          stages: record.stages,
          entries
        });

        const row = standings.rows.find(
          (candidate) => candidate.playerId === record.leaguePlayer.id
        );
        if (!row || row.stagesAttended === 0) {
          continue;
        }

        const recentPodiums: ProfileLeaguePodiumView[] = [];
        for (const entry of entries) {
          if (
            entry.tournamentStatus !== "COMPLETED" ||
            entry.entryStatus !== "ACTIVE"
          ) {
            continue;
          }
          for (const result of entry.results) {
            if (result.isWalkover || result.placement > 3) {
              continue;
            }
            const isPrimary =
              result.leaguePlayerId === record.leaguePlayer.id;
            const isPartner =
              result.partnerPlayerId === record.leaguePlayer.id;
            if (!isPrimary && !isPartner) {
              continue;
            }

            recentPodiums.push({
              tournamentId: entry.tournamentId,
              stageNumber: entry.stageNumber,
              stageName: entry.tournamentName,
              startsAt: entry.startsAt,
              categoryId: category.id,
              categoryCode: category.code,
              categoryName: category.name,
              matchFormat: category.matchFormat,
              placement: result.placement,
              pointsAwarded: result.pointsAwarded,
              partnerDisplayName: isPrimary
                ? result.partnerPlayerName
                : result.leaguePlayerName
            });
          }
        }

        recentPodiums.sort(
          (a, b) => b.startsAt.getTime() - a.startsAt.getTime()
        );

        items.push({
          leagueId: record.league.id,
          leagueSlug: record.league.slug,
          leagueName: record.league.name,
          leagueLogoUrl: record.league.logoUrl,
          seasonId: record.season.id,
          seasonName: record.season.name,
          leaguePlayerId: record.leaguePlayer.id,
          playerDisplayName: record.leaguePlayer.displayName,
          categoryId: category.id,
          categoryCode: category.code,
          categoryName: category.name,
          matchFormat: category.matchFormat,
          awardsYearEndPrizes: category.awardsYearEndPrizes,
          rank: row.rank,
          isTied: row.isTied,
          totalPoints: row.totalPoints,
          stagesAttended: row.stagesAttended,
          partnerNames: row.partnerNames,
          recentPodiums: recentPodiums.slice(0, 5),
          showOnProfile: record.leaguePlayer.showOnProfile ?? true
        });
      }
    }

    items.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return b.totalPoints - a.totalPoints;
    });

    return {
      username: owner.username,
      canManageVisibility: isOwnerOrAdmin,
      items
    };
  }

  public async updateMyProfileLinkVisibility(
    leaguePlayerId: string,
    requester: LeagueRequester,
    showOnProfile: boolean
  ): Promise<LeaguePlayerView> {
    if (!requester.userId) {
      throw new UnauthorizedLeagueActionError();
    }
    const updated =
      await this.leaguesRepository.updateLinkedPlayerProfileVisibility?.(
        leaguePlayerId,
        requester.userId,
        showOnProfile
      );
    if (!updated) {
      throw new LeagueResourceNotFoundError("player", leaguePlayerId);
    }
    return updated;
  }
}
