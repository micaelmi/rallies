"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  CheckCircle2,
  ClipboardList,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import type {
  SupportTicketStatus,
  SupportTicketType
} from "@/components/support/support-portal-client";

interface AdminTicketView {
  id: string;
  createdById: string;
  creatorEmail: string | null;
  creatorUsername: string | null;
  type: SupportTicketType;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminNote: string | null;
  createdAt: string;
}

interface ModeratableEntityView {
  entityType: "CLUB" | "EVENT";
  id: string;
  title: string;
  status: string;
  city: string | null;
  state: string | null;
  updatedAt: string;
}

interface LedgerAuditItemView {
  id: string;
  walletId: string;
  userId: string;
  userEmail: string | null;
  type: "CREDIT" | "DEBIT";
  amount: number;
  referenceType: string | null;
  description: string | null;
  createdAt: string;
}

interface AdminAuditLogItemView {
  id: string;
  actorUserId: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  createdAt: string;
}

type ActiveTab = "tickets" | "moderation" | "audit";

export function AdminDashboardClient() {
  const t = useTranslations("admin");
  const supportT = useTranslations("support");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [activeTab, setActiveTab] = useState<ActiveTab>("tickets");
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Tickets state
  const [tickets, setTickets] = useState<AdminTicketView[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [draftStatuses, setDraftStatuses] = useState<Record<string, SupportTicketStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  // Moderation state
  const [modEntityType, setModEntityType] = useState<"CLUB" | "EVENT">("CLUB");
  const [modQuery, setModQuery] = useState("");
  const [modReason, setModReason] = useState("Policy violation review");
  const [entities, setEntities] = useState<ModeratableEntityView[]>([]);
  const [moderatingId, setModeratingId] = useState<string | null>(null);

  // Audit state
  const [ledgerEntries, setLedgerEntries] = useState<LedgerAuditItemView[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItemView[]>([]);

  const authHeaders = useCallback(async (withJson = false) => {
    const token = await getToken();
    const headers: Record<string, string> = {};
    if (withJson) {
      headers["Content-Type"] = "application/json";
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [getToken]);

  const loadTickets = useCallback(
    async (filterValue: string) => {
      setErrorMessage(null);
      const headers = await authHeaders();
      const params = new URLSearchParams({ page: "1", limit: "30" });
      if (filterValue) {
        params.set("status", filterValue);
      }

      const response = await fetch(`${getApiBaseUrl()}/admin/tickets?${params.toString()}`, {
        headers
      });

      if (response.status === 401 || response.status === 403) {
        setAuthorized(false);
        router.replace("/app");
        return;
      }

      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }

      setAuthorized(true);
      const data = (await response.json()) as { items?: AdminTicketView[] };
      const list = data.items ?? [];
      setTickets(list);
      setDraftStatuses(
        Object.fromEntries(list.map((ticket) => [ticket.id, ticket.status]))
      );
      setDraftNotes(
        Object.fromEntries(list.map((ticket) => [ticket.id, ticket.adminNote ?? ""]))
      );
    },
    [authHeaders, router, t]
  );

  const loadModerationEntities = useCallback(
    async (entityType: "CLUB" | "EVENT", query: string) => {
      setErrorMessage(null);
      const headers = await authHeaders();
      const params = new URLSearchParams({
        entityType,
        page: "1",
        limit: "25"
      });
      if (query.trim()) {
        params.set("query", query.trim());
      }
      const response = await fetch(
        `${getApiBaseUrl()}/admin/moderation/entities?${params.toString()}`,
        { headers }
      );
      if (response.status === 403 || response.status === 401) {
        router.replace("/app");
        return;
      }
      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }
      const data = (await response.json()) as { items?: ModeratableEntityView[] };
      setEntities(data.items ?? []);
    },
    [authHeaders, router, t]
  );

  const loadAuditLogs = useCallback(async () => {
    setErrorMessage(null);
    const headers = await authHeaders();
    const response = await fetch(`${getApiBaseUrl()}/admin/ledger-audit?page=1&limit=30`, {
      headers
    });
    if (response.status === 403 || response.status === 401) {
      router.replace("/app");
      return;
    }
    if (!response.ok) {
      setErrorMessage(t("unknownError"));
      return;
    }
    const data = (await response.json()) as {
      ledgerEntries?: LedgerAuditItemView[];
      auditLogs?: AdminAuditLogItemView[];
    };
    setLedgerEntries(data.ledgerEntries ?? []);
    setAuditLogs(data.auditLogs ?? []);
  }, [authHeaders, router, t]);

  useEffect(() => {
    void loadTickets(statusFilter);
  }, [loadTickets, statusFilter]);

  useEffect(() => {
    if (authorized !== true) {
      return;
    }
    if (activeTab === "moderation") {
      void loadModerationEntities(modEntityType, modQuery);
    } else if (activeTab === "audit") {
      void loadAuditLogs();
    }
  }, [activeTab, authorized, loadAuditLogs, loadModerationEntities, modEntityType, modQuery]);

  async function handleSaveTicket(ticketId: string) {
    setFeedback(null);
    setErrorMessage(null);
    setSavingTicketId(ticketId);
    try {
      const headers = await authHeaders(true);
      const response = await fetch(`${getApiBaseUrl()}/admin/tickets/${encodeURIComponent(ticketId)}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          status: draftStatuses[ticketId],
          adminNote: draftNotes[ticketId] ?? ""
        })
      });
      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }
      const updated = (await response.json()) as AdminTicketView;
      setTickets((prev) => prev.map((item) => (item.id === ticketId ? updated : item)));
      setFeedback(t("ticketUpdated"));
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setSavingTicketId(null);
    }
  }

  async function handleModerate(entity: ModeratableEntityView, action: "ARCHIVE" | "RESTORE") {
    if (modReason.trim().length < 3) {
      setErrorMessage(t("reasonRequired"));
      return;
    }
    setFeedback(null);
    setErrorMessage(null);
    setModeratingId(entity.id);
    try {
      const headers = await authHeaders(true);
      const response = await fetch(`${getApiBaseUrl()}/admin/moderate`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          entityType: entity.entityType,
          entityId: entity.id,
          action,
          reason: modReason.trim()
        })
      });
      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }
      const result = (await response.json()) as { newStatus: string };
      setEntities((prev) =>
        prev.map((item) => (item.id === entity.id ? { ...item, status: result.newStatus } : item))
      );
      setFeedback(t("moderationSuccess"));
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setModeratingId(null);
    }
  }

  if (authorized !== true) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-foreground">
            <ShieldCheck className="h-7 w-7 text-brand-lime [.light_&]:text-brand-lime-ink" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("description")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["tickets", "moderation", "audit"] as const).map((tab) => (
            <Button
              key={tab}
              type="button"
              variant={activeTab === tab ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setFeedback(null);
                setErrorMessage(null);
                setActiveTab(tab);
              }}
              data-testid={`admin-tab-${tab}`}
            >
              {t(`tabs.${tab}`)}
            </Button>
          ))}
        </div>
      </div>

      {errorMessage ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}

      {feedback ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          data-testid="admin-feedback-banner"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback}
        </p>
      ) : null}

      {activeTab === "tickets" ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{t("ticketsTitle")}</CardTitle>
              <CardDescription>{t("ticketsDescription")}</CardDescription>
            </div>

            <select
              aria-label={t("filterStatus")}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">{t("allStatuses")}</option>
              {(["OPEN", "IN_PROGRESS", "ANSWERED", "CLOSED", "CANCELLED"] as const).map((status) => (
                <option key={status} value={status}>
                  {supportT(`statuses.${status}`)}
                </option>
              ))}
            </select>
          </CardHeader>
          <CardContent className="space-y-4">
            {tickets.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("emptyList")}</p>
            ) : (
              <div className="space-y-4" data-testid="admin-tickets-table">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className={
                      ticket.status === "CANCELLED"
                        ? "space-y-3 rounded-lg border border-amber-500/40 bg-card p-4"
                        : "space-y-3 rounded-lg border border-border bg-muted p-4"
                    }
                    data-testid={`admin-ticket-${ticket.id}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{supportT(`types.${ticket.type}`)}</Badge>
                        <Badge variant={ticket.status === "CANCELLED" ? "destructive" : "secondary"}>
                          {supportT(`statuses.${ticket.status}`)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {ticket.creatorUsername ?? ticket.creatorEmail ?? ticket.createdById}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {dateFormatter.format(new Date(ticket.createdAt))}
                      </span>
                    </div>

                    {ticket.status === "CANCELLED" ? (
                      <p
                        className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300"
                        data-testid={`admin-ticket-removed-notice-${ticket.id}`}
                      >
                        {t("ticketRemovedByUserNotice")}
                      </p>
                    ) : null}

                    <div>
                      <h3 className="font-semibold text-foreground">{ticket.subject}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{ticket.message}</p>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
                      <select
                        aria-label={t("ticketStatusLabel")}
                        value={draftStatuses[ticket.id] ?? ticket.status}
                        onChange={(event) =>
                          setDraftStatuses((prev) => ({
                            ...prev,
                            [ticket.id]: event.target.value as SupportTicketStatus
                          }))
                        }
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                        data-testid={`admin-ticket-status-${ticket.id}`}
                      >
                        {(["OPEN", "IN_PROGRESS", "ANSWERED", "CLOSED", "CANCELLED"] as const).map((status) => (
                          <option key={status} value={status}>
                            {supportT(`statuses.${status}`)}
                          </option>
                        ))}
                      </select>

                      <Input
                        value={draftNotes[ticket.id] ?? ""}
                        onChange={(event) =>
                          setDraftNotes((prev) => ({
                            ...prev,
                            [ticket.id]: event.target.value
                          }))
                        }
                        placeholder={t("adminNotePlaceholder")}
                        data-testid={`admin-ticket-note-${ticket.id}`}
                      />

                      <Button
                        type="button"
                        disabled={savingTicketId === ticket.id}
                        onClick={() => void handleSaveTicket(ticket.id)}
                        data-testid={`admin-ticket-save-${ticket.id}`}
                      >
                        {savingTicketId === ticket.id ? t("savingTicket") : t("saveTicket")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "moderation" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-500" />
              {t("moderationTitle")}
            </CardTitle>
            <CardDescription>{t("moderationDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={modEntityType === "CLUB" ? "default" : "outline"}
                onClick={() => setModEntityType("CLUB")}
              >
                {t("entityClub")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={modEntityType === "EVENT" ? "default" : "outline"}
                onClick={() => setModEntityType("EVENT")}
              >
                {t("entityEvent")}
              </Button>

              <Input
                value={modQuery}
                onChange={(event) => setModQuery(event.target.value)}
                placeholder={t("searchPlaceholder")}
                className="max-w-xs"
                data-testid="admin-moderation-search-input"
              />

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void loadModerationEntities(modEntityType, modQuery)}
                data-testid="admin-moderation-search-btn"
              >
                <Search className="mr-1.5 h-3.5 w-3.5" />
                {t("searchButton")}
              </Button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">{t("reasonLabel")}</span>
              <Input
                value={modReason}
                onChange={(event) => setModReason(event.target.value)}
                placeholder={t("reasonPlaceholder")}
                data-testid="admin-moderation-reason"
              />
            </label>

            {entities.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("emptyList")}</p>
            ) : (
              <div className="space-y-3" data-testid="admin-moderation-list">
                {entities.map((entity) => {
                  const isArchived = entity.status === "ARCHIVED";
                  const nextAction = isArchived ? "RESTORE" : "ARCHIVE";
                  return (
                    <div
                      key={entity.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted p-3"
                      data-testid={`moderate-entity-${entity.id}`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{entity.title}</span>
                          <Badge variant={isArchived ? "destructive" : "secondary"}>
                            {entity.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {[entity.city, entity.state].filter(Boolean).join(", ") || entity.id}
                        </p>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant={isArchived ? "outline" : "destructive"}
                        disabled={moderatingId === entity.id}
                        onClick={() => void handleModerate(entity, nextAction)}
                        data-testid={`moderate-action-${entity.id}`}
                      >
                        {isArchived ? (
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        ) : (
                          <Archive className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        {isArchived ? t("restoreAction") : t("archiveAction")}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "audit" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ClipboardList className="h-5 w-5 text-brand-lime [.light_&]:text-brand-lime-ink" />
                {t("auditLogSectionTitle")}
              </CardTitle>
              <CardDescription>{t("auditDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3" data-testid="admin-audit-logs-list">
              {auditLogs.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("emptyList")}</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="rounded-lg border border-border bg-muted p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">{log.action}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {dateFormatter.format(new Date(log.createdAt))}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-foreground">
                      {log.entityType} · {log.entityId}
                    </p>
                    {log.reason ? (
                      <p className="text-xs text-muted-foreground">{log.reason}</p>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("ledgerSectionTitle")}</CardTitle>
              <CardDescription>{t("auditTitle")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3" data-testid="admin-ledger-list">
              {ledgerEntries.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("emptyList")}</p>
              ) : (
                ledgerEntries.map((entry) => (
                  <div key={entry.id} className="rounded-lg border border-border bg-muted p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={entry.type === "CREDIT" ? "default" : "secondary"}>
                        {entry.type} {entry.amount}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {entry.userEmail ?? entry.userId}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {entry.description ?? entry.referenceType ?? entry.walletId}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
