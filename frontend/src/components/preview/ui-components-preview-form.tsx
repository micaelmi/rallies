"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { format } from "date-fns";
import { enUS, ptBR } from "date-fns/locale";
import { RotateCcw, Send } from "lucide-react";
import { Form } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import ColorPicker from "@/components/ui/color-picker";
import DatePicker from "@/components/ui/date-picker";
import InputImage from "@/components/ui/input-image";
import InputImageWithPreview from "@/components/ui/input-image-with-preview";

type PreviewFormValues = {
  primaryColor: string;
  eventDate: Date | undefined;
  formImage: File | undefined;
  previewImage: File | undefined;
};

type SubmittedSnapshot = {
  primaryColor: string;
  stateColor: string;
  eventDate: string | null;
  formImage: string | null;
  stateFile: string | null;
  previewImage: string | null;
  submittedAt: string;
};

const createEmptyFile = (): File =>
  typeof File !== "undefined" ? new File([], "") : ({ name: "", size: 0 } as File);

const formatFileSummary = (file: File | undefined | null): string | null => {
  if (!file || !file.name) {
    return null;
  }
  const kb = (file.size / 1024).toFixed(1);
  return `${file.name} (${kb} KB)`;
};

const DEFAULT_PRIMARY_COLOR = "#2563EB";
const DEFAULT_STATE_COLOR = "#E63946";

export function UiComponentsPreviewForm() {
  const t = useTranslations("preview");
  const locale = useLocale();
  const isPt = locale.toLowerCase().startsWith("pt");
  const dateLocale = isPt ? ptBR : enUS;
  const datePattern = isPt ? "PPP 'às' HH:mm" : "PPP 'at' HH:mm";

  const [stateColor, setStateColor] = useState<string>(DEFAULT_STATE_COLOR);
  const [stateFile, setStateFile] = useState<File>(createEmptyFile);
  const [resetKey, setResetKey] = useState(0);
  const [submittedSnapshot, setSubmittedSnapshot] = useState<SubmittedSnapshot | null>(null);

  const form = useForm<PreviewFormValues>({
    defaultValues: {
      primaryColor: DEFAULT_PRIMARY_COLOR,
      eventDate: undefined,
      formImage: undefined,
      previewImage: undefined
    }
  });

  const watchedPrimaryColor = useWatch({ control: form.control, name: "primaryColor" });
  const watchedEventDate = useWatch({ control: form.control, name: "eventDate" });
  const watchedFormImage = useWatch({ control: form.control, name: "formImage" });
  const watchedPreviewImage = useWatch({ control: form.control, name: "previewImage" });

  const handleSubmit = form.handleSubmit((values) => {
    setSubmittedSnapshot({
      primaryColor: values.primaryColor,
      stateColor,
      eventDate: values.eventDate
        ? format(values.eventDate, datePattern, { locale: dateLocale })
        : null,
      formImage: formatFileSummary(values.formImage),
      stateFile: formatFileSummary(stateFile),
      previewImage: formatFileSummary(values.previewImage),
      submittedAt: new Date().toLocaleTimeString(locale)
    });
  });

  const handleReset = () => {
    form.reset({
      primaryColor: DEFAULT_PRIMARY_COLOR,
      eventDate: undefined,
      formImage: undefined,
      previewImage: undefined
    });
    setStateColor(DEFAULT_STATE_COLOR);
    setStateFile(createEmptyFile());
    setSubmittedSnapshot(null);
    setResetKey((prev) => prev + 1);
  };

  const liveRows = [
    {
      label: t("inspector.primaryColor"),
      value: watchedPrimaryColor || DEFAULT_PRIMARY_COLOR,
      swatch: watchedPrimaryColor || DEFAULT_PRIMARY_COLOR
    },
    {
      label: t("inspector.stateColor"),
      value: stateColor,
      swatch: stateColor
    },
    {
      label: t("inspector.eventDate"),
      value: watchedEventDate
        ? format(watchedEventDate, datePattern, { locale: dateLocale })
        : t("inspector.noDateSelected")
    },
    {
      label: t("inspector.formImage"),
      value: formatFileSummary(watchedFormImage) ?? t("inspector.noFileSelected")
    },
    {
      label: t("inspector.stateFile"),
      value: formatFileSummary(stateFile) ?? t("inspector.noFileSelected")
    },
    {
      label: t("inspector.previewImage"),
      value: formatFileSummary(watchedPreviewImage) ?? t("inspector.noFileSelected")
    }
  ];

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mb-8 space-y-3">
        <Badge
          variant="outline"
          className="border-amber-400/40 bg-amber-500/15 text-amber-300"
        >
          {t("badge")}
        </Badge>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          {t("title")}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <Form {...form}>
        <form key={resetKey} onSubmit={handleSubmit} className="space-y-6">
          {/* 1. ColorPicker (extra top padding so -top-52 popup stays clearly visible) */}
          <Card className="overflow-visible border-border bg-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading">{t("colorPicker.title")}</CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  color-picker.tsx
                </Badge>
              </div>
              <CardDescription>{t("colorPicker.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="space-y-2 rounded-xl border border-border/70 bg-background/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t("colorPicker.formLabel")}
                  </span>
                  <Badge variant="default">{t("modeForm")}</Badge>
                </div>
                <div className="pt-2">
                  <ColorPicker
                    name="primaryColor"
                    defaultValue={DEFAULT_PRIMARY_COLOR}
                    valueControlBy="form"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-border/70 bg-background/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t("colorPicker.stateLabel")}
                  </span>
                  <Badge
                    variant="outline"
                    className="border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  >
                    {t("modeState")}
                  </Badge>
                </div>
                <div className="pt-2">
                  <ColorPicker
                    name="stateColor"
                    defaultValue={DEFAULT_STATE_COLOR}
                    valueControlBy="state"
                    setRepresentationColor={setStateColor}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. DatePicker */}
          <Card className="border-border bg-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading">{t("datePicker.title")}</CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  date-picker.tsx
                </Badge>
              </div>
              <CardDescription>{t("datePicker.description")}</CardDescription>
            </CardHeader>
            <CardContent className="max-w-sm">
              <DatePicker
                control={form.control}
                name="eventDate"
                label={t("datePicker.fieldLabel")}
                showTime
              />
            </CardContent>
          </Card>

          {/* 3. InputImage */}
          <Card className="border-border bg-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading">{t("inputImage.title")}</CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  input-image.tsx
                </Badge>
              </div>
              <CardDescription>{t("inputImage.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2 rounded-xl border border-border/70 bg-background/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t("inputImage.formLabel")}
                  </span>
                  <Badge variant="default">{t("modeForm")}</Badge>
                </div>
                <InputImage name="formImage" valueControlBy="form" />
              </div>

              <div className="space-y-2 rounded-xl border border-border/70 bg-background/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t("inputImage.stateLabel")}
                  </span>
                  <Badge
                    variant="outline"
                    className="border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  >
                    {t("modeState")}
                  </Badge>
                </div>
                <InputImage
                  name="stateImage"
                  valueControlBy="state"
                  setRepresentationFile={setStateFile}
                />
              </div>
            </CardContent>
          </Card>

          {/* 4. InputImageWithPreview */}
          <Card className="border-border bg-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading">
                  {t("inputImageWithPreview.title")}
                </CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  input-image-with-preview.tsx
                </Badge>
              </div>
              <CardDescription>{t("inputImageWithPreview.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <span className="block text-sm font-medium text-foreground">
                {t("inputImageWithPreview.fieldLabel")}
              </span>
              <InputImageWithPreview
                name="previewImage"
                selectedImageParentClassname="relative w-16 h-16 shrink-0"
                labelClassname="block w-16 h-16 overflow-hidden rounded-md"
              />
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              className="btn-tactile border-blue-800 bg-blue-600 text-white hover:bg-blue-500"
            >
              <Send className="size-4" />
              {t("actions.submit")}
            </Button>
            <Button type="button" variant="outline" onClick={handleReset}>
              <RotateCcw className="size-4" />
              {t("actions.reset")}
            </Button>
          </div>
        </form>
      </Form>

      {/* Live State & Submitted Snapshot Inspector */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-heading text-base">
              {t("inspector.liveStateTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2.5 text-sm">
              {liveRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 border-b border-border/50 pb-2 last:border-b-0 last:pb-0"
                >
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="flex items-center gap-2 truncate font-mono text-xs text-foreground">
                    {row.swatch ? (
                      <span
                        className="inline-block size-3.5 shrink-0 rounded border border-white/20"
                        style={{ backgroundColor: row.swatch }}
                      />
                    ) : null}
                    <span className="truncate">{row.value}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-heading text-base">
              {t("inspector.submittedStateTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {submittedSnapshot ? (
              <pre className="overflow-x-auto rounded-lg border border-border/70 bg-background/70 p-3 font-mono text-xs text-foreground">
                {JSON.stringify(submittedSnapshot, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("inspector.notSubmittedYet")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
