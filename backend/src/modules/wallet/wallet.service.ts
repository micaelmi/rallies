import { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import {
  RecipientNotFoundError,
  SelfTransferNotAllowedError,
  WALLET_CURRENCY,
  type LedgerEntryRecord,
  type TransferCreditsInput,
  type TransferCreditsResponse,
  type WalletAccount,
  type WalletBalanceResponse,
  type WalletHistoryQuery,
  type WalletHistoryResponse,
  type WalletRepository,
  type WalletUserResolver
} from "./wallet.types.js";

const uuidV4Schema = z.uuid({ version: "v4" });

const assertPositiveIntegerAmount = (amount: number): void => {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError({
      code: "INVALID_CREDIT_AMOUNT",
      messageKey: "errors.wallet.invalid_amount",
      statusCode: 400,
      details: { amount }
    });
  }
};

const normalizeNonEmpty = (value: string, field: string): string => {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      messageKey: "errors.validation.invalid_request",
      statusCode: 400,
      details: { field }
    });
  }
  return trimmed;
};

export type WalletMutationResult = {
  wallet: WalletBalanceResponse;
  entry: LedgerEntryRecord;
  alreadyProcessed: boolean;
};

export class WalletService {
  public constructor(
    private readonly walletRepository: WalletRepository,
    private readonly userResolver?: WalletUserResolver
  ) {}

  public async getBalance(userId: string): Promise<WalletBalanceResponse> {
    const wallet = await this.walletRepository.getOrCreateWallet(userId);
    const projectedBalance = await this.walletRepository.getProjectedBalance(
      wallet.id
    );

    return this.toBalanceResponse(wallet, projectedBalance);
  }

  public async getHistory(
    userId: string,
    query: WalletHistoryQuery
  ): Promise<WalletHistoryResponse> {
    const wallet = await this.walletRepository.getOrCreateWallet(userId);
    return this.walletRepository.listLedgerHistory(wallet.id, query);
  }

  public async consumeCredits(
    userId: string,
    amount: number,
    reason: string,
    idempotencyKey: string,
    description?: string
  ): Promise<WalletMutationResult> {
    assertPositiveIntegerAmount(amount);
    const normalizedReason = normalizeNonEmpty(reason, "reason");
    const parsedKey = uuidV4Schema.safeParse(idempotencyKey);

    if (!parsedKey.success) {
      throw new AppError({
        code: "INVALID_IDEMPOTENCY_KEY",
        messageKey: "errors.wallet.invalid_idempotency_key",
        statusCode: 400
      });
    }

    const result = await this.walletRepository.applyDebit({
      userId,
      amount,
      reason: normalizedReason,
      idempotencyKey: parsedKey.data,
      description: description?.trim() || undefined
    });

    return {
      wallet: this.toBalanceResponse(
        result.wallet,
        result.wallet.currentBalance
      ),
      entry: result.entry,
      alreadyProcessed: result.alreadyProcessed
    };
  }

  public async grantCredits(
    userId: string,
    amount: number,
    reason: string,
    referenceId: string,
    description?: string
  ): Promise<WalletMutationResult> {
    assertPositiveIntegerAmount(amount);
    const normalizedReason = normalizeNonEmpty(reason, "reason");
    const normalizedReferenceId = normalizeNonEmpty(referenceId, "referenceId");

    const result = await this.walletRepository.applyCredit({
      userId,
      amount,
      reason: normalizedReason,
      referenceId: normalizedReferenceId,
      description: description?.trim() || undefined
    });

    return {
      wallet: this.toBalanceResponse(
        result.wallet,
        result.wallet.currentBalance
      ),
      entry: result.entry,
      alreadyProcessed: result.alreadyProcessed
    };
  }

  public async transferCredits(
    senderUserId: string,
    input: TransferCreditsInput
  ): Promise<TransferCreditsResponse> {
    assertPositiveIntegerAmount(input.amount);
    const parsedKey = uuidV4Schema.safeParse(input.idempotencyKey);

    if (!parsedKey.success) {
      throw new AppError({
        code: "INVALID_IDEMPOTENCY_KEY",
        messageKey: "errors.wallet.invalid_idempotency_key",
        statusCode: 400
      });
    }

    const cleanUsername = normalizeNonEmpty(
      input.recipientUsername,
      "recipientUsername"
    ).replace(/^@+/, "");

    if (!cleanUsername) {
      throw new RecipientNotFoundError(input.recipientUsername);
    }

    if (!this.userResolver) {
      throw new AppError({
        code: "INTERNAL_SERVER_ERROR",
        messageKey: "errors.common.internal_server_error",
        statusCode: 500
      });
    }

    const recipient =
      await this.userResolver.resolveProfileIdentityByUsername(cleanUsername);

    if (!recipient) {
      throw new RecipientNotFoundError(cleanUsername);
    }

    if (recipient.userId === senderUserId) {
      throw new SelfTransferNotAllowedError();
    }

    const senderIdentity =
      await this.userResolver.resolveProfileIdentityByUserId?.(senderUserId);

    const result = await this.walletRepository.applyTransfer({
      senderUserId,
      recipientUserId: recipient.userId,
      amount: input.amount,
      idempotencyKey: parsedKey.data,
      debitDescription: `@${recipient.username}`,
      creditDescription: senderIdentity
        ? `@${senderIdentity.username}`
        : undefined
    });

    return {
      wallet: this.toBalanceResponse(
        result.senderWallet,
        result.senderWallet.currentBalance
      ),
      entry: result.debitEntry,
      recipient: {
        username: recipient.username,
        fullName: recipient.fullName
      },
      alreadyProcessed: result.alreadyProcessed
    };
  }

  private toBalanceResponse(
    wallet: WalletAccount,
    balance: number
  ): WalletBalanceResponse {
    return {
      userId: wallet.userId,
      balance,
      currency: WALLET_CURRENCY,
      updatedAt: wallet.updatedAt
    };
  }
}
