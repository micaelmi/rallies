import { auth } from "@clerk/nextjs/server";
import { ProfilesDirectoryClient } from "@/components/profiles/profiles-directory-client";
import type { PublicProfileDirectoryItem } from "@/components/profiles/profile-types";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";

type DirectoryResponse = {
  items: PublicProfileDirectoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

async function fetchInitialProfiles(
  token: string | null
): Promise<DirectoryResponse> {
  try {
    const res = await fetch(
      `${getApiBaseUrl()}/profiles?page=1&limit=24&excludeSelf=true`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        cache: "no-store"
      }
    );
    if (!res.ok) {
      return {
        items: [],
        pagination: { page: 1, limit: 24, total: 0, totalPages: 0 }
      };
    }
    return (await res.json()) as DirectoryResponse;
  } catch {
    return {
      items: [],
      pagination: { page: 1, limit: 24, total: 0, totalPages: 0 }
    };
  }
}

export default async function ProfilesPage() {
  let token: string | null = null;
  if (
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY
  ) {
    try {
      const session = await auth();
      token = await session.getToken();
    } catch {
      token = null;
    }
  }

  const initialData = await fetchInitialProfiles(token);

  return (
    <PageFrame className="py-10">
      <ProfilesDirectoryClient
        initialItems={initialData.items}
        initialTotal={initialData.pagination.total}
        initialTotalPages={initialData.pagination.totalPages}
        initialHadAuth={Boolean(token)}
      />
    </PageFrame>
  );
}
