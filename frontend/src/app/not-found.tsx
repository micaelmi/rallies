import { NotFoundView } from "@/components/shared/not-found-view";

export default function RootNotFound() {
  return (
    <NotFoundView
      fullScreen
      copy={{
        badge: "Out of bounds",
        title: "Point lost — page not found",
        description:
          "That shot sailed right off the table. The page you're looking for doesn't exist or may have been moved.",
        primaryCta: "Back to Home",
        secondaryCta: "Go to Dashboard",
        errorLabel: "Error code",
        mascotAlt: "Sad Rallies mascot"
      }}
      homeHref="/en"
      appHref="/en/app"
    />
  );
}
