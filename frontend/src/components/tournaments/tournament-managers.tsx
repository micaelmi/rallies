"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { getApiBaseUrl } from "@/lib/api/config";
import { UsernameAutocompleteInput } from "@/components/leagues/username-autocomplete-input";
import { UserIdentity } from "@/components/shared/user-identity";

type Manager = { userId: string; name?: string | null; fullName?: string | null; username: string | null; avatarUrl?: string | null };

export function TournamentManagers({ scope, resourceId }: {
  scope: "tournament" | "league";
  resourceId: string;
}) {
  const t = useTranslations("tournamentManagers");
  const getToken = useOptionalAuthToken();
  const [managers, setManagers] = useState<Manager[] | null>(null);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"add" | "remove" | null>(null);
  const url = scope === "league"
    ? `${getApiBaseUrl()}/leagues/${encodeURIComponent(resourceId)}/members`
    : `${getApiBaseUrl()}/tournaments/${encodeURIComponent(resourceId)}/managers`;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const token = await getToken();
      if (!token) return;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal
      });
      if (response.ok) setManagers(await response.json() as Manager[]);
    })().catch(() => {});
    return () => controller.abort();
  }, [getToken, url]);

  async function update(userId?: string) {
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Missing token");
      const response = await fetch(userId ? `${url}/${encodeURIComponent(userId)}` : url, {
        method: userId ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${token}`, ...(!userId ? { "Content-Type": "application/json" } : {}) },
        ...(userId ? {} : { body: JSON.stringify({
          username: username.trim().replace(/^@/, ""),
          ...(scope === "league" ? { role: "ADMIN" } : {})
        }) })
      });
      if (!response.ok) throw new Error("Manager update failed");
      if (scope === "league") {
        const updated = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        if (!updated.ok) throw new Error("Manager refresh failed");
        setManagers(await updated.json() as Manager[]);
      } else {
        setManagers(await response.json() as Manager[]);
      }
      if (!userId) setUsername("");
    } catch {
      setError(userId ? "remove" : "add");
    } finally {
      setBusy(false);
    }
  }

  if (managers === null) return null;
  return (
    <details className="rounded-md border p-3">
      <summary className="cursor-pointer text-sm font-medium">{t(scope === "league" ? "leagueTitle" : "title")}</summary>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void update();
      }}>
        <UsernameAutocompleteInput className="min-w-48 flex-1" placeholder={t("username")}
          value={username} onChange={setUsername} disabled={busy} testIdPrefix="manager-search" />
        <Button size="sm" disabled={busy || !username.trim()}>{t("add")}</Button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{t(error === "remove" ? "removeError" : "error")}</p>}
      <ul className="mt-2 space-y-2">
        {managers.map((manager) => (
          <li key={manager.userId} className="flex items-center justify-between gap-2 text-sm">
            <UserIdentity name={manager.name ?? manager.fullName ?? manager.userId}
              username={manager.username} avatarUrl={manager.avatarUrl} />
            <Button type="button" size="sm" variant="outline" disabled={busy}
              onClick={() => void update(manager.userId)}>{t("remove")}</Button>
          </li>
        ))}
      </ul>
    </details>
  );
}
