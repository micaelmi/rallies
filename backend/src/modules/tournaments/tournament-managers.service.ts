import type { TournamentManagersRepository } from "./tournament-managers.repository.js";
import {
  StandaloneTournamentNotFoundError,
  TournamentValidationError,
  UnauthorizedTournamentActionError,
  type TournamentRequester
} from "./tournaments.types.js";

export class TournamentManagersService {
  public constructor(private readonly repository: TournamentManagersRepository) {}

  private async requireOwner(id: string, actor: TournamentRequester | undefined) {
    const scope = await this.repository.findScope(id);
    if (!scope) throw new StandaloneTournamentNotFoundError(id);
    const ownerId = scope.league?.ownerId ?? scope.createdById;
    if (!actor?.userId || (actor.userId !== ownerId && actor.role !== "PLATFORM_ADMIN")) {
      throw new UnauthorizedTournamentActionError();
    }
    return { ownerId, actorId: actor.userId };
  }

  public async list(id: string, actor: TournamentRequester | undefined) {
    await this.requireOwner(id, actor);
    return this.repository.list(id);
  }

  public async grant(id: string, actor: TournamentRequester | undefined, username: string) {
    const { ownerId, actorId } = await this.requireOwner(id, actor);
    const account = await this.repository.findAccount(username);
    if (!account || account.userId === ownerId) {
      throw new TournamentValidationError("Choose a registered account other than the owner.");
    }
    await this.repository.grant(id, account.userId, actorId);
    return this.repository.list(id);
  }

  public async revoke(id: string, actor: TournamentRequester | undefined, userId: string) {
    const { actorId } = await this.requireOwner(id, actor);
    await this.repository.revoke(id, userId, actorId);
    return this.repository.list(id);
  }
}
