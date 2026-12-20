import { getApiBaseUrl } from "@/lib/api/config";
import type { ClubSummaryView } from "./club-types";

export async function fetchDirectoryClubs(name = "", location = "", locale?: string): Promise<ClubSummaryView[]> {
  const items: ClubSummaryView[] = [];
  let page = 1;
  let total: number;
  do {
    const params = new URLSearchParams({ page: String(page), limit: "50" });
    if (name.trim()) params.set("name", name.trim());
    if (location.trim()) params.set("location", location.trim());
    const response = await fetch(`${getApiBaseUrl()}/clubs?${params}`, {
      headers: locale ? { "x-locale": locale } : undefined,
      cache: "no-store"
    });
    if (!response.ok) throw new Error("Failed to load clubs");
    const data = (await response.json()) as { items: ClubSummaryView[]; total: number };
    items.push(...data.items);
    total = data.total;
    if (!data.items.length) break;
    page++;
  } while (items.length < total);
  return items;
}
