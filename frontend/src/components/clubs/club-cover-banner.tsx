import { ClubJerseyPattern } from "@/components/shared/sport-svgs";
import { cn } from "@/lib/utils";

type ClubCoverBannerProps = {
  name: string;
  slug: string;
  backgroundImageUrl?: string | null;
  backgroundColorHex?: string | null;
  className?: string;
  zoomOnGroupHover?: boolean;
};

/**
 * Renders the club's chosen cover banner (custom image or custom solid color),
 * falling back to an automatic diagonal athletic jersey-stripe pattern only when
 * neither custom option has been configured.
 */
export function ClubCoverBanner({
  name,
  slug,
  backgroundImageUrl,
  backgroundColorHex,
  className,
  zoomOnGroupHover = false
}: ClubCoverBannerProps) {
  const customImage = backgroundImageUrl?.trim();
  const customColor = backgroundColorHex?.trim();

  return (
    <div className={cn("relative w-full overflow-hidden bg-[#0F1E36]", className)}>
      {customImage ? (
        <img
          src={customImage}
          alt={name}
          className={cn(
            "h-full w-full object-cover",
            zoomOnGroupHover &&
              "transition-transform duration-300 group-hover:scale-105"
          )}
        />
      ) : customColor ? (
        <div
          aria-hidden="true"
          className="h-full w-full"
          style={{
            background: `linear-gradient(160deg, ${customColor} 0%, ${customColor}E6 70%, #091324 100%)`
          }}
        />
      ) : (
        <ClubJerseyPattern slug={slug} />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
    </div>
  );
}
