import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { NotificationsInboxClient } from "@/components/notifications/notifications-inbox-client";
import { PageFrame } from "@/components/shared/page-frame";

async function AuthenticatedNotificationsView() {
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  if (hasClerk) {
    await auth.protect();
  }

  return (
    <PageFrame className="py-8">
      <NotificationsInboxClient hasClerk={hasClerk} />
    </PageFrame>
  );
}

export default async function NotificationsPage() {
  return (
    <Suspense fallback={null}>
      <AuthenticatedNotificationsView />
    </Suspense>
  );
}
