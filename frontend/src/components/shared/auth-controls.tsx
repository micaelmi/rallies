import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import { WalletBalanceBadge } from "@/components/wallet/wallet-balance-badge";
import { NavbarProfileLink } from "./navbar-profile-link";

export const AuthControls = async () => {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <Show when="signed-in">
        <div className="flex items-center gap-2.5">
          <WalletBalanceBadge />
          <NavbarProfileLink />
        </div>
      </Show>
    </Suspense>
  );
};
