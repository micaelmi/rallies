import { ImageResponse } from "next/og";
import type {
  StandaloneBracketResponseView,
  StandaloneTournamentDetailView
} from "@/components/tournaments/tournament-types";
import { getApiBaseUrl } from "@/lib/api/config";

export const alt = "Rallies Tournament Podium";
export const size = {
  width: 1200,
  height: 630
};
export const contentType = "image/png";

type OpenGraphImageProps = {
  params: Promise<{
    locale: string;
    id: string;
  }>;
};

export default async function OpenGraphImage({ params }: OpenGraphImageProps) {
  const { locale, id } = await params;

  let tournament: StandaloneTournamentDetailView | null = null;
  let publishedBracket: StandaloneBracketResponseView | null = null;

  try {
    const res = await fetch(
      `${getApiBaseUrl()}/tournaments/${encodeURIComponent(id)}`,
      {
        headers: { "x-locale": locale },
        cache: "no-store"
      }
    );
    if (res.ok) {
      tournament = (await res.json()) as StandaloneTournamentDetailView;
      const publishedCategory =
        tournament.categories.find((c) => Boolean(c.publishedAt)) ??
        tournament.categories[0];

      if (publishedCategory?.publishedAt) {
        const bracketRes = await fetch(
          `${getApiBaseUrl()}/tournaments/${encodeURIComponent(id)}/categories/${encodeURIComponent(publishedCategory.id)}/bracket`,
          {
            headers: { "x-locale": locale },
            cache: "no-store"
          }
        );
        if (bracketRes.ok) {
          publishedBracket =
            (await bracketRes.json()) as StandaloneBracketResponseView;
        }
      }
    }
  } catch {
    tournament = null;
  }

  const title = tournament?.name ?? "Rallies Table Tennis Tournament";
  const categoryLabel =
    publishedBracket?.category.name ??
    tournament?.categories.map((c) => c.name).slice(0, 3).join(" · ") ??
    "Official Brackets & Standings";
  const locationLabel = tournament?.location ?? null;
  const podiumEntries = (publishedBracket?.placementPreview ?? []).filter(
    (item) => item.placement <= 3
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #050914 0%, #0b1326 55%, #111c36 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif"
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "14px"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <div
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: "9999px",
                backgroundColor: "rgba(56, 189, 248, 0.16)",
                border: "1px solid rgba(56, 189, 248, 0.45)",
                color: "#7dd3fc",
                fontSize: "20px",
                fontWeight: 700
              }}
            >
              RALLIES · TABLE TENNIS
            </div>
            {locationLabel ? (
              <div
                style={{
                  display: "flex",
                  color: "#94a3b8",
                  fontSize: "22px"
                }}
              >
                {locationLabel}
              </div>
            ) : null}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "52px",
              fontWeight: 800,
              lineHeight: 1.12,
              color: "#ffffff"
            }}
          >
            {title}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "28px",
              fontWeight: 700,
              color: "#fbbf24"
            }}
          >
            {categoryLabel}
          </div>
        </div>

        {podiumEntries.length > 0 ? (
          <div
            style={{
              display: "flex",
              gap: "20px",
              alignItems: "stretch"
            }}
          >
            {podiumEntries.slice(0, 4).map((item, idx) => {
              const name = item.partnerDisplayName
                ? `${item.displayName} / ${item.partnerDisplayName}`
                : item.displayName;
              const border =
                item.placement === 1
                  ? "rgba(251, 191, 36, 0.65)"
                  : item.placement === 2
                    ? "rgba(203, 213, 225, 0.5)"
                    : "rgba(251, 146, 60, 0.5)";
              const color =
                item.placement === 1
                  ? "#fbbf24"
                  : item.placement === 2
                    ? "#e2e8f0"
                    : "#fb923c";

              return (
                <div
                  key={`${item.leaguePlayerId}-${idx}`}
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    padding: "22px",
                    borderRadius: "20px",
                    backgroundColor: "rgba(15, 23, 42, 0.85)",
                    border: `2px solid ${border}`
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: "24px",
                      fontWeight: 800,
                      color
                    }}
                  >
                    {`#${item.placement}`}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: "26px",
                      fontWeight: 700,
                      color: "#f8fafc",
                      marginTop: "12px"
                    }}
                  >
                    {name}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "24px 28px",
              borderRadius: "20px",
              backgroundColor: "rgba(15, 23, 42, 0.75)",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              fontSize: "26px",
              color: "#cbd5e1"
            }}
          >
            Live groups, knockout brackets, and final podium standings on Rallies
          </div>
        )}
      </div>
    ),
    {
      ...size
    }
  );
}
