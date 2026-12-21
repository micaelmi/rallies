import { useCallback, useEffect, useRef, useState } from "react";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { getApiBaseUrl } from "@/lib/api/config";

type Message = {
  id: string;
  body: string;
  createdAt: string;
  clientMessageId: string | null;
  author: { id: string; name: string | null; avatarUrl: string | null };
  canDelete: boolean;
};

type Page = { items: Message[]; nextCursor: string | null; canSend: boolean };
type Boundary = { id: string; cursor: string };

// Rows are immutable and ordered newest first. A surviving last row marks
// exactly where the unchanged tail of an older snapshot can be reattached.
function replaceRange(previous: Page, start: number, fresh: Page) {
  const last = fresh.items.at(-1);
  const end =
    last && fresh.nextCursor
      ? previous.items.findIndex((item) => item.id === last.id)
      : -1;
  const keepTail = end >= start && end < previous.items.length - 1;
  return {
    items: [
      ...previous.items.slice(0, start),
      ...fresh.items,
      ...(keepTail ? previous.items.slice(end + 1) : [])
    ],
    canSend: fresh.canSend,
    nextCursor: keepTail ? previous.nextCursor : fresh.nextCursor
  };
}
type Outgoing = { body: string; clientMessageId: string };
type Pending = Outgoing & {
  status: "sending" | "failed" | "unavailable" | "conflict";
};

export function useClubChat(clubId: string) {
  const getToken = useOptionalAuthToken();
  const url =
    getApiBaseUrl() + "/clubs/" + encodeURIComponent(clubId) + "/messages";
  const [page, setPage] = useState<Page | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [denied, setDenied] = useState(false);
  const [loadError, setLoadError] = useState<"offline" | "refreshError" | null>(
    null
  );
  const [deleteError, setDeleteError] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const refresh = useRef<(older?: boolean) => void>(() => {});
  const history = useRef<Page | null>(null);

  const request = useCallback(
    async (suffix: string, init: RequestInit) => {
      const token = await getToken();
      const response = await fetch(url + suffix, {
        ...init,
        signal: init.signal
          ? AbortSignal.any([init.signal, AbortSignal.timeout(15000)])
          : AbortSignal.timeout(15000),
        cache: "no-store",
        headers: {
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...(init.body ? { "Content-Type": "application/json" } : {})
        }
      });
      if (
        response.status === 401 ||
        (init.method === "GET" && [403, 404].includes(response.status))
      ) {
        setDenied(true);
        setPage(null);
        history.current = null;
        setPending([]);
      }
      if (response.status === 429) {
        setCooldown(
          Math.max(
            1,
            Math.ceil(Number(response.headers.get("Retry-After")) || 15)
          )
        );
      }
      return response;
    },
    [getToken, url]
  );

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(
      () => setCooldown((value) => value - 1),
      1000
    );
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (denied) return;
    let timer: number;
    let active: AbortController | undefined;
    let delay = 5000;
    let scan: Boundary | undefined;

    function stop() {
      window.clearTimeout(timer);
      active?.abort();
    }

    async function load(older = false) {
      stop();
      if (document.hidden) return;
      const controller = new AbortController();
      active = controller;
      const { signal } = controller;
      setLoadingOlder(older);
      try {
        if (!navigator.onLine) throw new Error("offline");
        const previous = history.current;
        async function fetchPage(cursor?: string | null): Promise<Page> {
          const params = new URLSearchParams({ limit: "30" });
          if (cursor) params.set("cursor", cursor);
          const response = await request("?" + params, {
            method: "GET",
            signal
          });
          if (!response.ok) throw new Error();
          return response.json();
        }

        const first = await fetchPage(older ? previous?.nextCursor : null);
        if (signal.aborted) return;
        let next = first;
        if (older && previous) {
          next = { ...first, items: [...previous.items, ...first.items] };
        } else if (previous && previous.items.length > 30 && first.nextCursor) {
          next = replaceRange(previous, 0, first);
          // Always poll the head. Rotate one additional request through older
          // history so a long scroll cannot exhaust the global rate limit.
          const boundary = scan;
          const index = next.items.findIndex(
            (item) => item.id === boundary?.id
          );
          const resumeScan = boundary && index >= first.items.length;
          const start = resumeScan ? index + 1 : first.items.length;
          scan = undefined;
          if (start < next.items.length) {
            const segment = await fetchPage(
              resumeScan ? boundary.cursor : first.nextCursor
            );
            if (signal.aborted) return;
            next = replaceRange(next, start, segment);
            const last = segment.items.at(-1);
            if (
              last &&
              segment.nextCursor &&
              start + segment.items.length < next.items.length
            ) {
              scan = { id: last.id, cursor: segment.nextCursor };
            }
          }
        }
        history.current = next;
        setPage(next);
        const confirmed = new Set(
          next.items.map((item) => item.clientMessageId)
        );
        setPending((rows) =>
          rows.filter((row) => !confirmed.has(row.clientMessageId))
        );
        setLoadError(null);
        delay = 5000;
      } catch {
        if (signal.aborted) return;
        setLoadError(navigator.onLine ? "refreshError" : "offline");
        delay = Math.min(delay * 2, 60000);
      } finally {
        if (!signal.aborted) {
          setLoadingOlder(false);
          timer = window.setTimeout(resume, delay);
        }
      }
    }

    function resume() {
      void load();
    }
    refresh.current = load;
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", resume);
    return () => {
      stop();
      refresh.current = () => {};
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", resume);
    };
  }, [request, denied]);

  function dismiss(id: string) {
    setPending((rows) => rows.filter((row) => row.clientMessageId !== id));
  }

  async function send({ body, clientMessageId }: Outgoing) {
    const outgoing = { body, clientMessageId };
    setPending((rows) => [
      ...rows.filter((row) => row.clientMessageId !== clientMessageId),
      { ...outgoing, status: "sending" }
    ]);
    let status: Pending["status"] = "failed";
    try {
      const response = await request("", {
        method: "POST",
        body: JSON.stringify(outgoing)
      });
      if (response.ok) {
        const message: Message = await response.json();
        const current = history.current;
        if (current && !current.items.some((row) => row.id === message.id)) {
          history.current = { ...current, items: [message, ...current.items] };
          setPage(history.current);
        }
        dismiss(clientMessageId);
        refresh.current();
        return;
      }
      if (response.status === 409) status = "conflict";
      if (response.status === 503) status = "unavailable";
      if (response.status === 403) refresh.current();
    } catch {
      // A retry keeps the same UUID even if only the response was lost.
    }
    setPending((rows) =>
      rows.map((row) =>
        row.clientMessageId === clientMessageId ? { ...row, status } : row
      )
    );
  }

  async function remove(id: string) {
    setDeleteError(false);
    try {
      const response = await request("/" + encodeURIComponent(id), {
        method: "DELETE"
      });
      if (!response.ok && response.status !== 404) setDeleteError(true);
    } catch {
      setDeleteError(true);
    }
    refresh.current();
  }

  return {
    page,
    denied,
    loadError,
    deleteError,
    pending,
    cooldown,
    loadingOlder,
    loadOlder: () => refresh.current(true),
    send,
    dismiss,
    remove
  };
}
