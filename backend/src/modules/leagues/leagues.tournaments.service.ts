import type { LeagueRequester } from "./leagues.service.js";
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
} from "./leagues.tournament-engine.js";
import {
  BracketDownstreamStartedError,
  type BracketParticipantInputItem,
  type ConfigureBracketInput,
  type ScoreboardMatchLookup,
  type SetScoreItem,
  type TournamentBracketEntryRecord,
  type TournamentBracketResponse,
  type TournamentEngineRepository,
  type TournamentEngineStatus,
  type TournamentGroupStandingRow,
  type TournamentGroupView
} from "./leagues.tournaments.types.js";
import {
  DEFAULT_POINT_SCHEME_RULES,
  LeagueNotFoundError,
  LeagueResourceNotFoundError,
  LeagueValidationError,
  UnauthorizedLeagueActionError,
  type LeagueCategoryView,
  type LeagueDetail,
  type LeaguesRepository,
  type PointSchemeRules,
  type TournamentStageView
} from "./leagues.types.js";

export class LeaguesTournamentsService {
  public constructor(
    private readonly leaguesRepository: LeaguesRepository,
    private readonly tournamentsRepository: TournamentEngineRepository,
    private readonly scoreboardLookup?: ScoreboardMatchLookup,
    private readonly managerLookup?: { hasGrant(tournamentId: string, userId: string): Promise<boolean> }
  ) {}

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

  private async resolveContext(
    leagueSlugOrId: string,
    tournamentId: string,
    categoryId: string,
    requester?: LeagueRequester,
    requireManage = false,
    assignedMatch = false
  ): Promise<{
    league: LeagueDetail;
    stage: TournamentStageView;
    category: LeagueCategoryView;
    canManage: boolean;
    defaultRules: PointSchemeRules;
  }> {
    const league = await this.leaguesRepository.findLeagueBySlugOrId(
      leagueSlugOrId
    );
    if (!league) {
      throw new LeagueNotFoundError(leagueSlugOrId);
    }

    const stage = league.stages.find((s) => s.id === tournamentId);
    if (!stage) {
      throw new LeagueResourceNotFoundError("stage", tournamentId);
    }
    const canManage = this.canManageLeague(league, requester) ||
      (requester?.userId ? await this.managerLookup?.hasGrant(stage.id, requester.userId) === true : false);
    if (requireManage && !canManage) {
      throw new UnauthorizedLeagueActionError();
    }
    if (league.visibility === "PRIVATE" && !canManage && !assignedMatch) {
      throw new UnauthorizedLeagueActionError("This league is private.");
    }

    const category =
      league.seasons
        .flatMap((s) => s.categories)
        .find((c) => c.id === categoryId) ?? null;
    if (!category) {
      throw new LeagueResourceNotFoundError("category", categoryId);
    }

    const defaultRules =
      league.pointSchemes.find((s) => s.isDefault)?.rules ??
      DEFAULT_POINT_SCHEME_RULES;

    return { league, stage, category, canManage, defaultRules };
  }

  private buildBracketResponse(
    league: LeagueDetail,
    stage: TournamentStageView,
    category: LeagueCategoryView,
    canManage: boolean,
    entry: TournamentBracketEntryRecord
  ): TournamentBracketResponse {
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

    return {
      leagueId: league.id,
      leagueSlug: league.slug,
      stage,
      category,
      canManage,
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

  public async getBracket(
    leagueSlugOrId: string,
    tournamentId: string,
    categoryId: string,
    requester?: LeagueRequester
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage, defaultRules } =
      await this.resolveContext(
        leagueSlugOrId,
        tournamentId,
        categoryId,
        requester,
        false
      );

    const existing = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );

    if (!existing) {
      const emptyEntry: TournamentBracketEntryRecord = {
        entryId: "",
        tournamentId: stage.id,
        categoryId: category.id,
        leagueId: league.id,
        pointSchemeSnapshot: defaultRules,
        format: null,
        seedingMode: "SEEDED_SNAKE",
        hasThirdPlaceMatch: false,
        playersPerGroup: 3,
        advancingPerGroup: 2,
        stageSetRules: {
          defaultBestOf: 5,
          groupStage: 3,
          knockout: 5,
          final: 5,
          thirdPlace: 3
        },
        engineStatus: "SETUP",
        publishedAt: null,
        participants: [],
        groups: [],
        matches: []
      };
      return this.buildBracketResponse(
        league,
        stage,
        category,
        canManage,
        emptyEntry
      );
    }

    return this.buildBracketResponse(league, stage, category, canManage, existing);
  }

  public async configureBracket(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester,
    input: ConfigureBracketInput
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage, defaultRules } =
      await this.resolveContext(leagueId, tournamentId, categoryId, requester, true);

    if (
      input.format === "GROUPS_AND_KNOCKOUT" ||
      input.format === "ROUND_ROBIN_ONLY"
    ) {
      const ppg = input.playersPerGroup ?? 3;
      const apg =
        input.format === "GROUPS_AND_KNOCKOUT"
          ? (input.advancingPerGroup ?? 2)
          : null;
      if (apg !== null && apg >= ppg) {
        throw new LeagueValidationError(
          "Advancing players per group must be strictly less than players per group."
        );
      }
    }

    const entry = await this.tournamentsRepository.ensureAndGetEntry(
      league.id,
      stage.id,
      category.id,
      defaultRules
    );

    await this.tournamentsRepository.saveConfig(entry.entryId, {
      format: input.format,
      seedingMode: input.seedingMode,
      hasThirdPlaceMatch:
        input.format === "ROUND_ROBIN_ONLY" ? false : input.hasThirdPlaceMatch,
      playersPerGroup:
        input.format === "SINGLE_ELIMINATION"
          ? null
          : (input.playersPerGroup ?? 3),
      advancingPerGroup:
        input.format === "GROUPS_AND_KNOCKOUT"
          ? (input.advancingPerGroup ?? 2)
          : null,
      stageSetRules: input.stageSetRules,
      pointSchemeSnapshot: input.pointSchemeSnapshot ?? entry.pointSchemeSnapshot
    });

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async replaceParticipants(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester,
    participants: BracketParticipantInputItem[]
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage, defaultRules } =
      await this.resolveContext(leagueId, tournamentId, categoryId, requester, true);

    const seenPlayers = new Set<string>();
    const allReferencedIds = new Set<string>();

    for (const p of participants) {
      if (seenPlayers.has(p.leaguePlayerId)) {
        throw new LeagueValidationError(
          "Each canonical player can only be registered once in a category."
        );
      }
      seenPlayers.add(p.leaguePlayerId);
      allReferencedIds.add(p.leaguePlayerId);

      if (category.matchFormat === "DOUBLES") {
        if (!p.partnerPlayerId) {
          throw new LeagueValidationError(
            "Doubles categories require a partnerPlayerId for every participant."
          );
        }
        if (p.partnerPlayerId === p.leaguePlayerId) {
          throw new LeagueValidationError(
            "A player cannot partner with themselves."
          );
        }
        if (seenPlayers.has(p.partnerPlayerId)) {
          throw new LeagueValidationError(
            "Each canonical player can only appear on one doubles team per category."
          );
        }
        seenPlayers.add(p.partnerPlayerId);
        allReferencedIds.add(p.partnerPlayerId);
      } else if (p.partnerPlayerId) {
        throw new LeagueValidationError(
          "partnerPlayerId is only allowed in DOUBLES categories."
        );
      }
    }

    if (allReferencedIds.size > 0) {
      const existingPlayers = await this.leaguesRepository.findPlayersByIds(
        league.id,
        Array.from(allReferencedIds)
      );
      if (existingPlayers.length !== allReferencedIds.size) {
        throw new LeagueValidationError(
          "One or more participant players do not belong to this league."
        );
      }
    }

    const entry = await this.tournamentsRepository.ensureAndGetEntry(
      league.id,
      stage.id,
      category.id,
      defaultRules
    );

    await this.tournamentsRepository.replaceParticipants(
      entry.entryId,
      participants
    );

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async generateDraw(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester,
    randomSeed?: number,
    onlyIfNoGamesRecorded?: boolean
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      true
    );

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry || !entry.format) {
      throw new LeagueValidationError(
        "Configure the tournament format before generating groups or brackets."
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
        throw new LeagueValidationError(
          "Cannot regenerate groups after match results have been recorded."
        );
      }
    }

    if (entry.participants.length < 2) {
      throw new LeagueValidationError(
        "Register at least 2 participants before generating a draw."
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

      await this.tournamentsRepository.saveGeneratedDraw({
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

      await this.tournamentsRepository.saveGeneratedDraw({
        entryId: entry.entryId,
        engineStatus: "GROUPS_IN_PROGRESS",
        groups,
        matches: groupMatches
      });
    }

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async saveGroupTiebreak(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    groupId: string,
    requester: LeagueRequester,
    orderedParticipantIds: string[]
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      true
    );

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry) {
      throw new LeagueResourceNotFoundError("entry", categoryId);
    }

    const group = entry.groups.find((g) => g.id === groupId);
    if (!group) {
      throw new LeagueResourceNotFoundError("group", groupId);
    }

    await this.tournamentsRepository.updateGroupTiebreaks(
      entry.entryId,
      groupId,
      orderedParticipantIds
    );

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async advanceToKnockout(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      true
    );

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry || entry.format !== "GROUPS_AND_KNOCKOUT") {
      throw new LeagueValidationError(
        "Knockout advancement is only available for GROUPS_AND_KNOCKOUT format."
      );
    }

    const view = this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      entry
    );

    if (!view.allGroupMatchesCompleted) {
      throw new LeagueValidationError(
        "Complete all group stage matches before generating the knockout bracket."
      );
    }
    if (view.hasUnresolvedGroupTies) {
      throw new LeagueValidationError(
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

    await this.tournamentsRepository.saveKnockoutStageMatches({
      entryId: entry.entryId,
      engineStatus: "KNOCKOUT_IN_PROGRESS",
      matches
    });

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async updateMatchScore(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    matchId: string,
    requester: LeagueRequester,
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
    delegated?: import("./leagues.tournaments.types.js").DelegatedMatchWrite
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      !delegated,
      Boolean(delegated)
    );

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry) {
      throw new LeagueResourceNotFoundError("entry", categoryId);
    }

    const match = entry.matches.find((m) => m.id === matchId);
    if (!match) {
      throw new LeagueResourceNotFoundError("match", matchId);
    }
    if (match.status === "BYE") {
      throw new LeagueValidationError("Cannot manually edit a BYE match.");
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
      if (!this.tournamentsRepository.updateMatchSchedule) {
        throw new LeagueValidationError("Schedule update is unavailable.");
      }
      await this.tournamentsRepository.updateMatchSchedule(
        entry.entryId,
        match.id,
        nextTableNumber === undefined ? match.tableNumber : nextTableNumber,
        nextMatchTime === undefined ? match.matchTime : nextMatchTime
      );
      return this.getBracket(leagueId, tournamentId, categoryId, requester);
    }

    if (!input.status) {
      throw new LeagueValidationError(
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

      if (match.nextMatchId && (match.nextMatchSlot === 1 || match.nextMatchSlot === 2)) {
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
    } else if (match.stageType === "KNOCKOUT" || match.stageType === "THIRD_PLACE") {
      nextEngineStatus = "KNOCKOUT_IN_PROGRESS";
    }

    await this.tournamentsRepository.applyMatchScoreAndProgression({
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

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async attachScoreboardSession(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    matchId: string,
    requester: LeagueRequester,
    scoreboardSessionId: string
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      true
    );

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry) {
      throw new LeagueResourceNotFoundError("entry", categoryId);
    }

    const match = entry.matches.find((m) => m.id === matchId);
    if (!match) {
      throw new LeagueResourceNotFoundError("match", matchId);
    }
    if (!match.player1Id || !match.player2Id) {
      throw new LeagueValidationError(
        "Assign both players before launching a scoreboard session."
      );
    }

    await this.tournamentsRepository.attachScoreboardSession(
      entry.entryId,
      match.id,
      scoreboardSessionId
    );

    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    return this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      refreshed!
    );
  }

  public async syncScoreboardMatch(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    matchId: string,
    requester: LeagueRequester,
    resetDownstream = false
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      true
    );

    if (!this.scoreboardLookup) {
      throw new LeagueValidationError("Scoreboard lookup is unavailable.");
    }

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry) {
      throw new LeagueResourceNotFoundError("entry", categoryId);
    }

    const match = entry.matches.find((m) => m.id === matchId);
    if (!match) {
      throw new LeagueResourceNotFoundError("match", matchId);
    }
    if (!match.scoreboardSessionId) {
      throw new LeagueValidationError(
        "No live scoreboard session is attached to this match."
      );
    }

    const finished = await this.scoreboardLookup.findFinishedMatchBySessionId(
      match.scoreboardSessionId
    );
    if (!finished || finished.games.length === 0) {
      throw new LeagueValidationError(
        "Attached scoreboard session is not finished yet."
      );
    }

    return this.updateMatchScore(
      leagueId,
      tournamentId,
      categoryId,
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

  public async publishToStandings(
    leagueId: string,
    tournamentId: string,
    categoryId: string,
    requester: LeagueRequester
  ): Promise<TournamentBracketResponse> {
    const { league, stage, category, canManage } = await this.resolveContext(
      leagueId,
      tournamentId,
      categoryId,
      requester,
      true
    );

    const entry = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );
    if (!entry || !entry.format) {
      throw new LeagueResourceNotFoundError("entry", categoryId);
    }

    const view = this.buildBracketResponse(
      league,
      stage,
      category,
      canManage,
      entry
    );
    if (!view.readyToPublish) {
      throw new LeagueValidationError(
        "Complete all required matches before publishing results to League Standings."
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
      pointSchemeRules: entry.pointSchemeSnapshot
    });

    await this.tournamentsRepository.publishPlacementsToResults({
      entryId: entry.entryId,
      tournamentId: stage.id,
      participantPlacements: computed.participantPlacements,
      results: computed.persistenceRows
    });

    const updatedLeague = await this.leaguesRepository.findLeagueBySlugOrId(
      league.id
    );
    const updatedStage =
      updatedLeague?.stages.find((s) => s.id === stage.id) ?? stage;
    const refreshed = await this.tournamentsRepository.getEntryOrNull(
      league.id,
      stage.id,
      category.id
    );

    return this.buildBracketResponse(
      updatedLeague ?? league,
      updatedStage,
      category,
      canManage,
      refreshed!
    );
  }
}
