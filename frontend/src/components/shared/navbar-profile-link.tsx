"use client";

import { useUser } from "@clerk/nextjs";
import { User } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function NavbarProfileLink() {
  const t = useTranslations("nav");
  const { user } = useUser();

  const imageUrl = user?.imageUrl;
  const label = t("myProfile");

  return (
    <Link
      href="/profiles/me"
      aria-label={label}
      title={label}
      data-testid="navbar-profile-link"
      className="group relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary/40 bg-muted text-foreground shadow-sm transition-all hover:border-primary hover:ring-2 hover:ring-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={label}
          className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
        />
      ) : (
        <User className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
      )}
    </Link>
  );
}
