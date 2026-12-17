"use client";

import React, { useEffect, useState } from "react";
import { AtSign, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import type { PublicProfileDirectoryItem } from "@/components/profiles/profile-types";

type UsernameAutocompleteInputProps = {
  value: string;
  onChange: (nextUsername: string) => void;
  disabled?: boolean;
  excludeSelf?: boolean;
  placeholder?: string;
  testIdPrefix?: string;
  className?: string;
};

export function UsernameAutocompleteInput({
  value,
  onChange,
  disabled = false,
  excludeSelf = false,
  placeholder,
  testIdPrefix = "username-autocomplete",
  className
}: UsernameAutocompleteInputProps) {
  const t = useTranslations("leagues");
  const getToken = useOptionalAuthToken();

  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<PublicProfileDirectoryItem[]>([]);

  const normalizedQuery = value.trim().replace(/^@+/, "");

  useEffect(() => {
    if (!isOpen || !normalizedQuery) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const token = await getToken();
        const params = new URLSearchParams({
          q: normalizedQuery,
          limit: "8"
        });
        if (excludeSelf) {
          params.set("excludeSelf", "true");
        }
        const res = await fetch(
          `${getApiBaseUrl()}/profiles?${params.toString()}`,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            cache: "no-store"
          }
        );
        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as {
          items?: PublicProfileDirectoryItem[];
        };
        if (!cancelled) {
          setSuggestions(payload.items ?? []);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [excludeSelf, getToken, isOpen, normalizedQuery]);

  return (
    <div className={cn("relative", className)}>
      <div className="relative flex items-center">
        <AtSign className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          type="text"
          value={value}
          disabled={disabled}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 120);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          placeholder={placeholder ?? t("usernameAutocompletePlaceholder")}
          className="pl-7 pr-8 text-sm"
          autoComplete="off"
          data-testid={`${testIdPrefix}-input`}
        />
        {value ? (
          <button
            type="button"
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              onChange("");
              setSuggestions([]);
            }}
            aria-label={t("clearUsername")}
            className="absolute right-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            data-testid={`${testIdPrefix}-clear`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {isOpen && normalizedQuery ? (
        <div
          className="absolute z-40 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-border bg-popover p-1 shadow-xl"
          data-testid={`${testIdPrefix}-dropdown`}
        >
          {isSearching ? (
            <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{t("usernameAutocompleteSearching")}</span>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-muted-foreground">
              {t("usernameAutocompleteEmpty")}
            </div>
          ) : (
            suggestions.map((profile) => {
              const label = profile.fullName?.trim() || profile.username;
              const initials = label.slice(0, 2).toUpperCase();
              return (
                <button
                  key={profile.username}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(profile.username);
                    setIsOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted/60"
                  data-testid={`${testIdPrefix}-option-${profile.username}`}
                >
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={label}
                      className="h-6 w-6 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
                      {initials}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    <span className="block truncate font-medium text-foreground">
                      {label}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      @{profile.username}
                      {profile.city ? ` · ${profile.city}` : ""}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
