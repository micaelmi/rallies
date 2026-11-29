"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";

export type EditableProfileData = {
  username: string;
  city: string | null;
  state: string | null;
  country: string;
  instagramUrl: string | null;
  description: string | null;
  preferredLocale?: string;
};

type ProfileEditFormProps = {
  mode: "self" | "target";
  initialProfile: EditableProfileData;
  onUpdated?: (updated: EditableProfileData) => void;
  onCancel?: () => void;
};

export function ProfileEditForm({
  mode,
  initialProfile,
  onUpdated,
  onCancel
}: ProfileEditFormProps) {
  const t = useTranslations("profiles.edit");
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [username, setUsername] = useState(initialProfile.username);
  const [country, setCountry] = useState(initialProfile.country);
  const [stateRegion, setStateRegion] = useState(initialProfile.state ?? "");
  const [city, setCity] = useState(initialProfile.city ?? "");
  const [instagramUrl, setInstagramUrl] = useState(initialProfile.instagramUrl ?? "");
  const [description, setDescription] = useState(initialProfile.description ?? "");
  const [preferredLocale, setPreferredLocale] = useState(
    initialProfile.preferredLocale ?? ""
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(false);

    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const payload: Record<string, unknown> = {
        username: username.trim(),
        country: country.trim(),
        city: city.trim() ? city.trim() : null,
        state: stateRegion.trim() ? stateRegion.trim() : null,
        instagramUrl: instagramUrl.trim() ? instagramUrl.trim() : null,
        description: description.trim() ? description.trim() : null
      };

      if (preferredLocale === "en" || preferredLocale === "pt-BR") {
        payload.preferredLocale = preferredLocale;
      }

      const endpoint =
        mode === "self"
          ? `${getApiBaseUrl()}/profiles/me`
          : `${getApiBaseUrl()}/profiles/${encodeURIComponent(initialProfile.username)}`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers,
        body: JSON.stringify(payload)
      });

      if (response.status === 409) {
        setErrorMessage(t("conflictError"));
        return;
      }

      if (response.status === 403) {
        setErrorMessage(t("forbiddenError"));
        return;
      }

      if (!response.ok) {
        setErrorMessage(t("genericError"));
        return;
      }

      const updated = (await response.json()) as EditableProfileData;
      setSuccessMessage(true);
      onUpdated?.(updated);
      if (mode === "self") {
        router.refresh();
      }
    } catch {
      setErrorMessage(t("genericError"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" data-testid="profile-edit-form">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">{t("usernameLabel")}</span>
              <Input
                required
                minLength={3}
                maxLength={30}
                pattern="^[a-zA-Z0-9_]+$"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                data-testid="profile-edit-username"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">{t("countryLabel")}</span>
              <Input
                required
                maxLength={120}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                data-testid="profile-edit-country"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">{t("stateLabel")}</span>
              <Input
                maxLength={120}
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
                data-testid="profile-edit-state"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">{t("cityLabel")}</span>
              <Input
                maxLength={120}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                data-testid="profile-edit-city"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">{t("instagramLabel")}</span>
              <Input
                type="url"
                maxLength={2048}
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://www.instagram.com/handle"
                data-testid="profile-edit-instagram"
              />
            </label>

            {initialProfile.preferredLocale !== undefined ? (
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">{t("localeLabel")}</span>
                <select
                  value={preferredLocale || "en"}
                  onChange={(e) => setPreferredLocale(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
                  data-testid="profile-edit-locale"
                >
                  <option value="en">English (en)</option>
                  <option value="pt-BR">Português (pt-BR)</option>
                </select>
              </label>
            ) : null}
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-foreground">{t("bioLabel")}</span>
            <textarea
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-testid="profile-edit-bio"
            />
          </label>

          {errorMessage ? (
            <p
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              data-testid="profile-edit-error"
            >
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p
              className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
              data-testid="profile-edit-success"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {t("successMessage")}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={isSaving}
              className="gap-2"
              data-testid="profile-save-btn"
            >
              <Save className="h-4 w-4" />
              {isSaving ? t("savingButton") : t("saveButton")}
            </Button>

            {onCancel ? (
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={onCancel}
                data-testid="profile-cancel-btn"
              >
                {t("cancelButton")}
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
