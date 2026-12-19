"use client";

import React, { useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { UsernameAutocompleteInput } from "@/components/leagues/username-autocomplete-input";
import type {
  LeagueMatchFormat,
  TournamentParticipantView
} from "@/components/leagues/league-types";
import { getApiBaseUrl } from "@/lib/api/config";
import type { StandaloneBracketResponseView } from "./tournament-types";

type CompetitorEditModalProps = {
  open: boolean;
  tournamentId: string;
  entryId: string;
  matchFormat: LeagueMatchFormat;
  participant: TournamentParticipantView | null;
  onClose: () => void;
  onUpdated: (next: StandaloneBracketResponseView) => void;
};

export function CompetitorEditModal({
  open,
  tournamentId,
  entryId,
  matchFormat,
  participant,
  onClose,
  onUpdated
}: CompetitorEditModalProps) {
  const t = useTranslations("tournaments");
  const tBracket = useTranslations("leagues.bracket");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const isDoubles = matchFormat === "DOUBLES";

  const [displayName, setDisplayName] = useState("");
  const [clubName, setClubName] = useState("");
  const [username, setUsername] = useState("");
  const [partnerDisplayName, setPartnerDisplayName] = useState("");
  const [partnerClubName, setPartnerClubName] = useState("");
  const [partnerUsername, setPartnerUsername] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!participant || !open) return;
    setDisplayName(participant.displayName ?? "");
    setClubName(participant.clubName ?? "");
    setUsername(participant.linkedUsername ?? "");
    setPartnerDisplayName(participant.partnerDisplayName ?? "");
    setPartnerClubName(participant.partnerClubName ?? "");
    setPartnerUsername(participant.partnerLinkedUsername ?? "");
    setErrorMsg(null);
  }, [participant, open]);

  if (!open || !participant) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    if (isDoubles && !partnerDisplayName.trim()) return;

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const cleanUser = username.trim().replace(/^@+/, "");
      const cleanPartnerUser = partnerUsername.trim().replace(/^@+/, "");

      const body: Record<string, unknown> = {
        displayName: displayName.trim(),
        clubName: clubName.trim() || null,
        username: cleanUser || null
      };

      if (isDoubles) {
        body.partnerDisplayName = partnerDisplayName.trim();
        body.partnerClubName = partnerClubName.trim() || null;
        body.partnerUsername = cleanPartnerUser || null;
      }

      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournamentId)}/categories/${encodeURIComponent(entryId)}/participants/${encodeURIComponent(participant.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(body)
        }
      );

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { message?: string } };
        } | null;
        setErrorMsg(
          err?.error?.details?.message ??
            err?.error?.code ??
            t("editParticipantFailed")
        );
        return;
      }

      onUpdated((await res.json()) as StandaloneBracketResponseView);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      data-testid="competitor-edit-modal"
    >
      <Card className="w-full max-w-md space-y-4 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-foreground text-base">
            {t("editParticipantTitle")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={tBracket("cancel")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {errorMsg}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("participantNamePlaceholder")}
              </span>
              <Input
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                data-testid="edit-competitor-name-input"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("participantClubPlaceholder")}
              </span>
              <Input
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                placeholder={t("participantClubPlaceholder")}
                data-testid="edit-competitor-club-input"
              />
            </label>

            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("linkUsernamePlaceholder")}
              </span>
              <UsernameAutocompleteInput
                value={username}
                onChange={setUsername}
                placeholder={t("linkUsernamePlaceholder")}
                testIdPrefix="edit-competitor-username"
              />
            </div>
          </div>

          {isDoubles ? (
            <div className="space-y-2.5 border-t border-border/60 pt-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("partnerNamePlaceholder")}
                </span>
                <Input
                  required
                  minLength={2}
                  value={partnerDisplayName}
                  onChange={(e) => setPartnerDisplayName(e.target.value)}
                  data-testid="edit-competitor-partner-name-input"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("partnerClubPlaceholder")}
                </span>
                <Input
                  value={partnerClubName}
                  onChange={(e) => setPartnerClubName(e.target.value)}
                  placeholder={t("partnerClubPlaceholder")}
                  data-testid="edit-competitor-partner-club-input"
                />
              </label>

              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("linkUsernamePlaceholder")}
                </span>
                <UsernameAutocompleteInput
                  value={partnerUsername}
                  onChange={setPartnerUsername}
                  placeholder={t("linkUsernamePlaceholder")}
                  testIdPrefix="edit-competitor-partner-username"
                />
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border/60 pt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              {tBracket("cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={
                isSaving ||
                !displayName.trim() ||
                (isDoubles && !partnerDisplayName.trim())
              }
              className="gap-1.5"
              data-testid="edit-competitor-save-btn"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {isSaving ? t("savingParticipant") : t("saveParticipantCta")}
              </span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
