"use client";

import { useId, useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// ISO 3166-1 alpha-2 codes cover countries and separately coded territories.
const countryCodes = [
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ",
  "BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ",
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ",
  "DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR",
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY",
  "HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT",
  "JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ",
  "LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ",
  "NA NC NE NF NG NI NL NO NP NR NU NZ OM",
  "PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW",
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ",
  "TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ",
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
].join(" ").split(" ");

function normalizeSearch(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

type ProfileCountrySelectProps = {
  value: string;
  onChange: (country: string) => void;
};

export function ProfileCountrySelect({ value, onChange }: ProfileCountrySelectProps) {
  const locale = useLocale();
  const t = useTranslations("profiles.setup");
  const triggerId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const countries = useMemo(() => {
    const displayNames = new Intl.DisplayNames(locale, { type: "region" });
    const englishNames = new Intl.DisplayNames("en", { type: "region" });
    const collator = new Intl.Collator(locale);
    return countryCodes
      .map((code) => ({
        code,
        label: displayNames.of(code) ?? code,
        value: englishNames.of(code) ?? code
      }))
      .sort((a, b) => collator.compare(a.label, b.label));
  }, [locale]);
  const selectedCountry = countries.find((country) => country.value === value);
  const search = normalizeSearch(query.trim());
  const results = countries.filter(({ code, label, value: englishName }) =>
    normalizeSearch(label).includes(search) ||
    normalizeSearch(englishName).includes(search) ||
    code.toLowerCase() === search
  );

  return (
    <div>
      <label htmlFor={triggerId} className="block text-sm font-medium text-foreground">
        {t("countryLabel")} <span className="text-primary">*</span>
      </label>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            id={triggerId}
            type="button"
            className="mt-2 flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate">{selectedCountry?.label ?? t("countryPlaceholder")}</span>
            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label={t("countryLabel")}
          className="flex max-h-[var(--radix-popover-content-available-height)] w-[var(--radix-popover-trigger-width)] flex-col gap-2 p-2"
        >
          <Input
            type="search"
            aria-label={t("countrySearchPlaceholder")}
            placeholder={t("countrySearchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="min-h-0 max-h-60 overflow-y-auto">
            {results.length === 0 ? (
              <p role="status" className="px-2 py-2 text-sm text-muted-foreground">
                {t("countrySearchEmpty")}
              </p>
            ) : results.map((country) => (
              <button
                key={country.code}
                type="button"
                aria-pressed={country.code === selectedCountry?.code}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                onClick={() => {
                  onChange(country.value);
                  setQuery("");
                  setOpen(false);
                }}
              >
                {country.label}
                {country.code === selectedCountry?.code && (
                  <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
