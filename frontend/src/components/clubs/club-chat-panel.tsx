"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { LockKeyhole, MessagesSquare, Send, Trash2 } from "lucide-react";
import { PlayerFallbackAvatar } from "@/components/shared/sport-svgs";
import { ConfirmDeleteModal } from "@/components/shared/confirm-delete-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useClubChat } from "./use-club-chat";

type Props = { clubId: string; userId: string | null; pinnedBanner: ReactNode };

function MembersOnly() {
  const t = useTranslations("clubs.chat");
  return (
    <Card className="flex items-center justify-center gap-3 p-8 text-sm">
      <LockKeyhole aria-hidden className="size-5 shrink-0 text-primary" />
      {t("members")}
    </Card>
  );
}

export function ClubChatPanel({ clubId, userId, pinnedBanner }: Props) {
  if (!userId) return <MembersOnly />;
  return (
    <ChatRoom clubId={clubId} pinnedBanner={pinnedBanner} userId={userId} />
  );
}

function ChatRoom({ clubId, userId, pinnedBanner }: Props) {
  const t = useTranslations("clubs.chat");
  const locale = useLocale();
  const chat = useClubChat(clubId);
  const { page, pending, cooldown } = chat;
  const [draft, setDraft] = useState("");
  const [messageToDelete, setMessageToDelete] = useState<{ id: string; body: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ node: HTMLElement; offset: number } | null>(null);

  function rememberPosition() {
    const box = log.current;
    if (!box) return;
    if (box.scrollHeight - box.clientHeight - box.scrollTop < 48) {
      anchor.current = null;
      return;
    }
    const node = Array.from(box.querySelectorAll<HTMLElement>("article")).find(
      (item) => item.offsetTop + item.offsetHeight > box.scrollTop
    );
    if (node) anchor.current = { node, offset: node.offsetTop - box.scrollTop };
  }

  useLayoutEffect(() => {
    const box = log.current;
    if (!box) return;
    const saved = anchor.current;
    if (!saved) box.scrollTop = box.scrollHeight;
    else if (saved.node.isConnected)
      box.scrollTop = saved.node.offsetTop - saved.offset;
    rememberPosition();
  }, [page, pending]);

  if (chat.denied) return <MembersOnly />;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  });

  return (
    <Card
      className="min-w-0 overflow-hidden border-t-4 border-t-primary"
      data-testid="club-chat"
    >
      {messageToDelete && createPortal(
        <ConfirmDeleteModal
          open
          title={t("confirm")}
          description={t("confirmDescription")}
          targetName={messageToDelete.body}
          cancelLabel={t("cancelDelete")}
          confirmLabel={t("remove")}
          deletingLabel={t("deleting")}
          isDeleting={isDeleting}
          onCancel={() => setMessageToDelete(null)}
          onConfirm={async () => {
            if (isDeleting) return;
            setIsDeleting(true);
            try {
              await chat.remove(messageToDelete.id);
              setMessageToDelete(null);
            } finally {
              setIsDeleting(false);
            }
          }}
        />,
        document.body
      )}
      <header className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-6">
        <MessagesSquare className="size-5 text-primary" aria-hidden />
        <h2 className="font-heading text-lg font-bold">{t("title")}</h2>
        {page && !page.canSend && (
          <span className="ml-auto text-xs text-muted-foreground">
            {t("readonly")}
          </span>
        )}
      </header>
      {page && pinnedBanner && <div className="px-4 pt-3">{pinnedBanner}</div>}
      <div
        ref={log}
        onScroll={rememberPosition}
        data-lenis-prevent
        role="log"
        aria-label={t("title")}
        tabIndex={0}
        className="relative h-[clamp(16rem,48dvh,34rem)] space-y-3 overflow-y-auto overscroll-contain bg-background/40 p-4 [overflow-anchor:none] [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {!page && !chat.loadError && <p role="status">{t("loading")}</p>}
        {page?.nextCursor && (
          <Button
            className="mx-auto flex"
            size="sm"
            variant="outline"
            disabled={chat.loadingOlder}
            onClick={chat.loadOlder}
          >
            {t(chat.loadingOlder ? "loading" : "load")}
          </Button>
        )}
        {page && !page.items.length && !pending.length && (
          <div className="grid h-full place-content-center justify-items-center gap-2 text-center">
            <MessagesSquare className="size-9 text-primary" aria-hidden />
            <p className="font-semibold">{t("empty")}</p>
            {page.canSend && (
              <p className="text-sm text-muted-foreground">{t("start")}</p>
            )}
          </div>
        )}
        {page?.items
          .slice()
          .reverse()
          .map((item) => {
            const mine = item.author.id === userId;
            return (
              <article key={item.id} className="flex items-start gap-2">
                {item.author.avatarUrl ? (
                  <img
                    src={item.author.avatarUrl}
                    alt=""
                    className="size-9 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <PlayerFallbackAvatar
                    seed={item.author.id}
                    className="size-9 shrink-0 rounded-full"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <strong className="truncate text-sm">
                      {mine ? t("you") : item.author.name || t("author")}
                    </strong>
                    <time
                      className="text-xs tabular-nums text-muted-foreground"
                      dateTime={item.createdAt}
                    >
                      {date.format(new Date(item.createdAt))}
                    </time>
                  </div>
                  <p
                    dir="auto"
                    className="mt-1 w-fit max-w-full whitespace-pre-wrap rounded-xl rounded-tl-sm bg-muted px-3 py-2 text-sm [overflow-wrap:anywhere] data-[mine=true]:bg-primary/15"
                    data-mine={mine}
                  >
                    {item.body}
                  </p>
                </div>
                {item.canDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("remove")}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => setMessageToDelete({ id: item.id, body: item.body })}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </article>
            );
          })}
        {pending.map((row) => (
          <div
            key={row.clientMessageId}
            className="rounded-xl bg-primary/10 p-3 text-sm"
          >
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {row.body}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span role="status">{t(row.status)}</span>
              {row.status !== "sending" && (
                <>
                  {row.status !== "conflict" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!!cooldown}
                      onClick={() => void chat.send(row)}
                    >
                      {t("retry")}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => chat.dismiss(row.clientMessageId)}
                  >
                    {t("dismiss")}
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <div role="status" className="px-4 text-sm text-muted-foreground">
        {chat.loadError && <p>{t(chat.loadError)}</p>}
        {chat.deleteError && <p>{t("deleteError")}</p>}
        {cooldown > 0 && <p>{t("limited", { seconds: cooldown })}</p>}
      </div>
      {page?.canSend && (
        <form
          className="flex items-end gap-2 border-t border-border p-3 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.trim() || cooldown) return;
            void chat.send({
              body: draft.trim(),
              clientMessageId: crypto.randomUUID()
            });
            setDraft("");
          }}
        >
          <textarea
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
                return;
              }

              event.preventDefault();
              if (!event.repeat) event.currentTarget.form?.requestSubmit();
            }}
            maxLength={1000}
            rows={2}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            className="min-w-0 flex-1 resize-none rounded-xl border border-input bg-background p-3 text-base focus-visible:outline-primary sm:text-sm"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="flex flex-col items-end gap-1">
            <span className="text-xs tabular-nums text-muted-foreground">
              {draft.length}/1000
            </span>
            <Button
              type="submit"
              disabled={!draft.trim() || !!cooldown}
              className="gap-2 border-b-4 border-blue-800 px-3 motion-safe:active:translate-y-0.5 motion-reduce:transition-none"
            >
              <Send aria-hidden className="size-4" />
              {t("send")}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
