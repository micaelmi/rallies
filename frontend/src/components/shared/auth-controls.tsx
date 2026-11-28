import { Suspense } from "react";
import { Show, UserButton } from "@clerk/nextjs";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { WalletBalanceBadge } from "@/components/wallet/wallet-balance-badge";
import { cn } from "@/lib/utils";

export const AuthControls = async () => {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return null;
  }

  const t = await getTranslations("nav");

  return (
    <Suspense fallback={null}>
      <Show when="signed-out">
        <Link
          href="/sign-in"
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            "font-medium"
          )}
        >
          {t("signIn")}
        </Link>
      </Show>
      <Show when="signed-in">
        <div className="flex items-center gap-2.5">
          <WalletBalanceBadge />
          <UserButton />
        </div>
      </Show>
    </Suspense>
  );
};
