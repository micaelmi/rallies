"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, LifeBuoy, MessageSquare, Send, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TactileButton } from "@/components/shared/tactile-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";

export type SupportTicketType = "SUPPORT" | "FEEDBACK" | "SUGGESTION";
export type SupportTicketStatus = "OPEN" | "IN_PROGRESS" | "ANSWERED" | "CLOSED" | "CANCELLED";

export interface SupportTicketView {
  id: string;
  createdById: string;
  type: SupportTicketType;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminNote: string | null;
  answeredById: string | null;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const TICKET_TYPES: readonly SupportTicketType[] = ["SUPPORT", "FEEDBACK", "SUGGESTION"];

const STATUS_BADGE_VARIANT: Record<SupportTicketStatus, "default" | "secondary" | "outline" | "destructive"> = {
  OPEN: "outline",
  IN_PROGRESS: "secondary",
  ANSWERED: "default",
  CLOSED: "outline",
  CANCELLED: "destructive"
};

export function SupportPortalClient() {
  const t = useTranslations("support");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [type, setType] = useState<SupportTicketType>("SUPPORT");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [tickets, setTickets] = useState<SupportTicketView[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [confirmCancelTicketId, setConfirmCancelTicketId] = useState<string | null>(null);
  const [cancellingTicketId, setCancellingTicketId] = useState<string | null>(null);
  const [cancelSuccessBanner, setCancelSuccessBanner] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadMyTickets = useCallback(async () => {
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(`${getApiBaseUrl()}/support/tickets/my?page=1&limit=20`, {
        headers
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as { items?: SupportTicketView[] };
      setTickets(data.items ?? []);
    } finally {
      setLoadingTickets(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadMyTickets();
  }, [loadMyTickets]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessBanner(false);
    setIsSubmitting(true);

    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(`${getApiBaseUrl()}/support/tickets`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          type,
          subject,
          message
        })
      });

      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }

      const created = (await response.json()) as SupportTicketView;
      setTickets((prev) => [created, ...prev]);
      setSubject("");
      setMessage("");
      setSuccessBanner(true);
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  });

  async function handleUnsendTicket(ticketId: string) {
    setCancellingTicketId(ticketId);
    setCancelError(null);
    setCancelSuccessBanner(false);

    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(
        `${getApiBaseUrl()}/support/tickets/${encodeURIComponent(ticketId)}`,
        {
          method: "DELETE",
          headers
        }
      );

      if (!response.ok) {
        setCancelError(t("unsendError"));
        return;
      }

      setTickets((prev) => prev.filter((item) => item.id !== ticketId));
      setConfirmCancelTicketId(null);
      setCancelSuccessBanner(true);
    } catch {
      setCancelError(t("unsendError"));
    } finally {
      setCancellingTicketId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-foreground">
          <LifeBuoy className="h-7 w-7 text-brand-lime [.light_&]:text-brand-lime-ink" />
          {t("submitTitle")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("submitDescription")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2 h-fit">
          <CardHeader>
            <CardTitle className="text-lg">{t("submitButton")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <span className="text-sm font-medium text-foreground">{t("ticketType")}</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
                  {TICKET_TYPES.map((option) => (
                    <Button
                      key={option}
                      type="button"
                      variant={type === option ? "default" : "outline"}
                      onClick={() => setType(option)}
                      className="justify-start"
                      data-testid={`ticket-type-${option}`}
                    >
                      {t(`types.${option}`)}
                    </Button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-foreground">{t("subjectLabel")}</span>
                <Input
                  required
                  minLength={3}
                  maxLength={160}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder={t("subjectPlaceholder")}
                  data-testid="support-subject"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-foreground">{t("messageLabel")}</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={4000}
                  rows={5}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder={t("messagePlaceholder")}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  data-testid="support-message"
                />
              </label>

              {errorMessage ? (
                <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {errorMessage}
                </p>
              ) : null}

              {successBanner ? (
                <p
                  className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
                  data-testid="support-success-banner"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {t("submitSuccess")}
                </p>
              ) : null}

              <TactileButton
                type="submit"
                tone="blue"
                disabled={isSubmitting}
                className="w-full gap-2"
                data-testid="support-submit-btn"
              >
                <Send className="h-4 w-4" />
                {isSubmitting ? t("submittingButton") : t("submitButton")}
              </TactileButton>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageSquare className="h-5 w-5 text-brand-lime [.light_&]:text-brand-lime-ink" />
              {t("history")}
            </CardTitle>
            <CardDescription>{t("historyDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {cancelError ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {cancelError}
              </p>
            ) : null}

            {cancelSuccessBanner ? (
              <p
                className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
                data-testid="support-cancelled-banner"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {t("unsendSuccess")}
              </p>
            ) : null}

            {loadingTickets ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Loading...</p>
            ) : tickets.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("historyEmpty")}</p>
            ) : (
              <div className="space-y-3" data-testid="support-tickets-list">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="space-y-2 rounded-lg border border-border bg-muted p-4"
                    data-testid={`support-ticket-card-${ticket.id}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{t(`types.${ticket.type}`)}</Badge>
                        <Badge variant={STATUS_BADGE_VARIANT[ticket.status]}>
                          {t(`statuses.${ticket.status}`)}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {dateFormatter.format(new Date(ticket.createdAt))}
                      </span>
                    </div>

                    <h3 className="font-semibold text-foreground">{ticket.subject}</h3>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {ticket.message}
                    </p>

                    {ticket.adminNote ? (
                      <div className="mt-2 rounded-md border border-primary/20 bg-primary/5 p-3 text-sm">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                          {t("adminResponseLabel")}
                        </p>
                        <p className="mt-1 text-foreground">{ticket.adminNote}</p>
                      </div>
                    ) : null}

                    {ticket.status !== "CANCELLED" ? (
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                        {confirmCancelTicketId === ticket.id ? (
                          <>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={cancellingTicketId === ticket.id}
                              onClick={() => void handleUnsendTicket(ticket.id)}
                              data-testid={`support-cancel-confirm-${ticket.id}`}
                            >
                              {cancellingTicketId === ticket.id ? t("unsending") : t("unsendConfirm")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={cancellingTicketId === ticket.id}
                              onClick={() => setConfirmCancelTicketId(null)}
                            >
                              {t("cancelAction")}
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmCancelTicketId(ticket.id)}
                            className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            data-testid={`support-cancel-btn-${ticket.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{t("unsendButton")}</span>
                          </Button>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
