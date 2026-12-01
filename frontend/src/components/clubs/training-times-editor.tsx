"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TRAINING_DAYS,
  createEmptyTrainingTime,
  type TrainingDay,
  type TrainingTimeEntry
} from "./club-types";

type TrainingTimesEditorProps = {
  entries: TrainingTimeEntry[];
  onChange: (next: TrainingTimeEntry[]) => void;
};

export const TrainingTimesEditor: React.FC<TrainingTimesEditorProps> = ({
  entries,
  onChange
}) => {
  const t = useTranslations("clubs");

  const updateEntry = (
    index: number,
    patch: Partial<TrainingTimeEntry>
  ) => {
    onChange(
      entries.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeEntry = (index: number) => {
    onChange(entries.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="font-medium text-sm">{t("trainingTimesLabel")}</label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...entries, createEmptyTrainingTime()])}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t("addTrainingTime")}</span>
        </Button>
      </div>

      {entries.length === 0 ? (
        <p className="text-muted-foreground text-xs">{t("trainingTimesHint")}</p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, idx) => (
            <div
              key={idx}
              className="grid gap-2 rounded-lg border border-border bg-background/60 p-2.5 sm:grid-cols-[110px_110px_110px_1fr_auto]"
            >
              <select
                value={entry.day}
                onChange={(e) =>
                  updateEntry(idx, { day: e.target.value as TrainingDay })
                }
                aria-label={t("trainingDayLabel")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {TRAINING_DAYS.map((day) => (
                  <option key={day} value={day}>
                    {t(`days.${day}`)}
                  </option>
                ))}
              </select>

              <Input
                type="time"
                required
                value={entry.start}
                onChange={(e) => updateEntry(idx, { start: e.target.value })}
                aria-label={t("trainingStartLabel")}
                className="h-9"
              />

              <Input
                type="time"
                required
                value={entry.end}
                onChange={(e) => updateEntry(idx, { end: e.target.value })}
                aria-label={t("trainingEndLabel")}
                className="h-9"
              />

              <Input
                value={entry.description}
                onChange={(e) =>
                  updateEntry(idx, { description: e.target.value })
                }
                placeholder={t("trainingDescPlaceholder")}
                maxLength={120}
                className="h-9"
              />

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeEntry(idx)}
                aria-label={t("removeTrainingTime")}
                className="h-9 px-2 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
