"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { getApiBaseUrl } from "@/lib/api/config";
import { UsernameAutocompleteInput } from "./username-autocomplete-input";
import { UserIdentity } from "@/components/shared/user-identity";

type Assignment = {
  revision: number;
  umpire: { userId: string; name: string | null; username: string | null; avatarUrl: string | null } | null;
};

export function MatchUmpirePicker({ tournamentId, matchId, hasLiveRoom, onLiveClosed }: {
  tournamentId: string;
  matchId: string;
  hasLiveRoom: boolean;
  onLiveClosed: () => void;
}) {
  const t = useTranslations("matchUmpire");
  const getToken = useOptionalAuthToken();
  const url = `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournamentId)}/matches/${encodeURIComponent(matchId)}/umpire`;
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const token = await getToken();
      if (!token) return;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }, signal: controller.signal
      });
      if (response.ok) setAssignment(await response.json() as Assignment);
    })().catch(() => {});
    return () => controller.abort();
  }, [getToken, url]);

  async function save(change: { username: string | null } | { takeover: true } | { closeLive: true }) {
    if (!assignment) return;
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Missing token");
      const headers = { Authorization: `Bearer ${token}` };
      const response = await fetch(url, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ revision: assignment.revision, ...change })
      });
      if (response.status === 409) {
        const latest = await fetch(url, { headers });
        if (latest.ok) setAssignment(await latest.json() as Assignment);
        setError(t("conflict"));
      } else if (response.ok) {
        setAssignment(await response.json() as Assignment);
        setUsername("");
        if ("closeLive" in change) onLiveClosed();
      } else {
        setError(t("error"));
      }
    } catch {
      setError(t("error"));
    } finally {
      setBusy(false);
    }
  }

  if (!assignment) return null;
  const umpire = assignment.umpire;
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        {umpire ? <UserIdentity name={umpire.name ?? umpire.userId} username={umpire.username} avatarUrl={umpire.avatarUrl} /> : <span>{t("optional")}</span>}
        {(umpire || hasLiveRoom) && <div className="flex flex-wrap gap-1">
          <Button type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => void save({ takeover: true })}>{t("takeover")}</Button>
          {umpire && <Button type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => void save({ username: null })}>{t("revoke")}</Button>}
          {hasLiveRoom && <Button type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => {
              if (window.confirm(t("closeLiveConfirm"))) void save({ closeLive: true });
            }}>{t("closeLive")}</Button>}
        </div>}
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        const nextUsername = username.trim().replace(/^@/, "");
        if (nextUsername) void save({ username: nextUsername });
      }}>
        <UsernameAutocompleteInput className="min-w-0 flex-1" placeholder={t("username")}
          value={username} onChange={setUsername} disabled={busy} testIdPrefix="umpire-search" />
        <Button size="sm" disabled={busy || !username.trim()}>{t(umpire ? "replace" : "assign")}</Button>
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
