"use client";

import React, { createContext, useContext, useEffect, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { getApiBaseUrl } from "@/lib/api/config";

type GetTokenFn = () => Promise<string | null>;

const defaultGetToken: GetTokenFn = async () => null;
const LAST_CLERK_USER_STORAGE_KEY = "rallies:lastClerkUserId";

const AuthTokenContext = createContext<GetTokenFn>(defaultGetToken);

export const ClerkAuthTokenProvider = ({
  children
}: {
  children: ReactNode;
}) => {
  const { getToken, userId, isLoaded } = useAuth();

  useEffect(() => {
    if (!isLoaded || typeof window === "undefined") {
      return;
    }

    if (userId) {
      window.sessionStorage.setItem(LAST_CLERK_USER_STORAGE_KEY, userId);
      return;
    }

    const previousClerkUserId = window.sessionStorage.getItem(
      LAST_CLERK_USER_STORAGE_KEY
    );
    if (!previousClerkUserId) {
      return;
    }

    window.sessionStorage.removeItem(LAST_CLERK_USER_STORAGE_KEY);
    void fetch(`${getApiBaseUrl()}/identity/reconcile-deleted`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clerkUserId: previousClerkUserId })
    }).catch(() => {});
  }, [isLoaded, userId]);

  return (
    <AuthTokenContext.Provider value={getToken}>
      {children}
    </AuthTokenContext.Provider>
  );
};

export const useOptionalAuthToken = (): GetTokenFn =>
  useContext(AuthTokenContext);
