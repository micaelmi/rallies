"use client";

import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { AlertCircle, Loader2, UserCheck } from "lucide-react";
import { getApiBaseUrl } from "@/lib/api/config";

type StripeCheckoutForm = {
  mount: (selector: string | HTMLElement) => void;
  unmount?: () => void;
  destroy?: () => void;
  on: (event: "confirm", handler: (event: unknown) => void | Promise<void>) => void;
};

type StripeConfirmError = {
  code?: string;
  message?: string;
  type?: string;
};

type StripeCheckoutSdk = {
  createForm: (options: { layout: "expanded" }) => StripeCheckoutForm;
  loadActions: () => Promise<
    | {
        type: "success";
        actions: {
          confirm: (params: {
            formConfirmEvent: unknown;
            redirect?: "always" | "if_required";
            returnUrl?: string;
          }) => Promise<unknown>;
        };
      }
    | { type: string; error?: StripeConfirmError }
  >;
};

type StripeDahliaInstance = {
  initCheckoutFormSdk: (options: {
    clientSecret: Promise<string>;
    appearance: Record<string, unknown>;
  }) => StripeCheckoutSdk;
};

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeDahliaInstance;
  }
}

const APPEARANCE = {
  theme: "night",
  labels: "above",
  variables: {
    borderRadius: "10px",
    colorBackground: "#0B172B",
    colorDanger: "#EF4444",
    colorPrimary: "#2563EB",
    colorSuccess: "#10B981",
    colorText: "#F8FAFC",
    fontSizeBase: "15px",
    spacingUnit: "4px"
  }
} as const;

export type StripeCheckoutErrorMessages = {
  attemptFailed: string;
  pixBlockedHint: string;
  cardDeclined: string;
  insufficientFunds: string;
  expiredCard: string;
  incorrectCvc: string;
  processingError: string;
};

type StripeEmbeddedCheckoutProps = {
  priceId: string;
  locale: "pt-BR" | "en";
  loadingLabel: string;
  errorLabel: string;
  alreadySubscribedLabel?: string;
  linkedAccountLabel?: string | null;
  errorMessages?: StripeCheckoutErrorMessages;
  getToken?: () => Promise<string | null>;
  onPaymentSuccess?: (sessionId: string) => void | Promise<void>;
};

const defaultGetToken = async (): Promise<string | null> => null;

function mapStripeConfirmError(
  error: StripeConfirmError | undefined,
  fallback: string,
  messages?: StripeCheckoutErrorMessages
): string {
  const code = error?.code;
  const rawMessage = error?.message?.trim();

  if (code && messages) {
    switch (code) {
      case "payment_intent_payment_attempt_failed":
        return `${messages.attemptFailed} ${messages.pixBlockedHint}`;
      case "card_declined":
        return messages.cardDeclined;
      case "insufficient_funds":
        return messages.insufficientFunds;
      case "expired_card":
        return messages.expiredCard;
      case "incorrect_cvc":
        return messages.incorrectCvc;
      case "processing_error":
        return messages.processingError;
      default:
        break;
    }
  }

  if (rawMessage) {
    return rawMessage;
  }

  return fallback;
}

export const StripeEmbeddedCheckout: React.FC<StripeEmbeddedCheckoutProps> = ({
  priceId,
  locale,
  loadingLabel,
  errorLabel,
  alreadySubscribedLabel,
  linkedAccountLabel,
  errorMessages,
  getToken = defaultGetToken,
  onPaymentSuccess
}) => {
  const [scriptLoaded, setScriptLoaded] = useState(
    () => typeof window !== "undefined" && typeof window.Stripe === "function"
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mountedFormRef = useRef<StripeCheckoutForm | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const getTokenRef = useRef(getToken);
  const errorLabelRef = useRef(errorLabel);
  const alreadySubscribedLabelRef = useRef(alreadySubscribedLabel);
  const errorMessagesRef = useRef(errorMessages);
  const onPaymentSuccessRef = useRef(onPaymentSuccess);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    errorLabelRef.current = errorLabel;
  }, [errorLabel]);

  useEffect(() => {
    alreadySubscribedLabelRef.current = alreadySubscribedLabel;
  }, [alreadySubscribedLabel]);

  useEffect(() => {
    errorMessagesRef.current = errorMessages;
  }, [errorMessages]);

  useEffect(() => {
    onPaymentSuccessRef.current = onPaymentSuccess;
  }, [onPaymentSuccess]);

  useEffect(() => {
    if (!scriptLoaded && typeof window !== "undefined" && typeof window.Stripe === "function") {
      setScriptLoaded(true);
      return;
    }

    if (!scriptLoaded) {
      return;
    }

    const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!publishableKey || typeof window.Stripe !== "function") {
      console.error("Stripe publishable key or window.Stripe is unavailable.");
      setErrorMessage(errorLabelRef.current);
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    const mountCheckoutForm = async () => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const stripe = window.Stripe!(publishableKey);
        const token = await getTokenRef.current();
        if (cancelled) {
          return;
        }

        const response = await fetch(
          `${getApiBaseUrl()}/billing/checkout-sessions`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ priceId, locale })
          }
        );

        if (!response.ok) {
          const errorJson = (await response.json().catch(() => null)) as {
            error?: { code?: string };
          } | null;
          if (
            response.status === 409 &&
            errorJson?.error?.code === "SUBSCRIPTION_ALREADY_ACTIVE"
          ) {
            throw new Error(
              alreadySubscribedLabelRef.current ?? errorLabelRef.current
            );
          }
          throw new Error(errorLabelRef.current);
        }

        const data = (await response.json()) as {
          sessionId: string;
          client_secret: string;
        };
        if (cancelled || !containerRef.current) {
          return;
        }

        containerRef.current.replaceChildren();

        const checkout = stripe.initCheckoutFormSdk({
          clientSecret: Promise.resolve(data.client_secret),
          appearance: APPEARANCE
        });

        const form = checkout.createForm({ layout: "expanded" });
        mountedFormRef.current = form;
        form.mount(containerRef.current);

        const loadActionsResult = await checkout.loadActions();
        if (cancelled) {
          return;
        }

        if (loadActionsResult.type === "success" && "actions" in loadActionsResult) {
          form.on("confirm", async (event) => {
            setErrorMessage(null);
            try {
              const returnUrl = `${window.location.origin}${window.location.pathname}?session_id=${encodeURIComponent(data.sessionId)}`;
              const confirmResult = await loadActionsResult.actions.confirm({
                formConfirmEvent: event,
                redirect: "if_required",
                returnUrl
              });

              if (
                confirmResult &&
                typeof confirmResult === "object" &&
                "type" in confirmResult
              ) {
                const typedResult = confirmResult as {
                  type: string;
                  error?: StripeConfirmError;
                };

                if (typedResult.type === "success") {
                  await onPaymentSuccessRef.current?.(data.sessionId);
                  return;
                }

                if (typedResult.type === "error") {
                  if (process.env.NODE_ENV !== "production") {
                    console.error("[Stripe Checkout confirm error]", typedResult);
                  }
                  setErrorMessage(
                    mapStripeConfirmError(
                      typedResult.error,
                      errorLabelRef.current,
                      errorMessagesRef.current
                    )
                  );
                }
              }
            } catch (error) {
              if (process.env.NODE_ENV !== "production") {
                console.error("[Stripe Checkout confirm exception]", error);
              }
              const stripeErr =
                typeof error === "object" && error !== null
                  ? (error as StripeConfirmError)
                  : undefined;
              setErrorMessage(
                mapStripeConfirmError(
                  stripeErr,
                  errorLabelRef.current,
                  errorMessagesRef.current
                )
              );
            }
          });
        } else {
          if (process.env.NODE_ENV !== "production") {
            console.error("[Stripe Checkout loadActions failed]", loadActionsResult);
          }
          setErrorMessage(
            mapStripeConfirmError(
              "error" in loadActionsResult ? loadActionsResult.error : undefined,
              errorLabelRef.current,
              errorMessagesRef.current
            )
          );
        }
      } catch (error) {
        console.error("Stripe embedded checkout initialization error:", error);
        if (!cancelled) {
          const customMessage =
            error instanceof Error &&
            alreadySubscribedLabelRef.current &&
            error.message === alreadySubscribedLabelRef.current
              ? error.message
              : errorLabelRef.current;
          setErrorMessage(customMessage);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void mountCheckoutForm();

    return () => {
      cancelled = true;
      mountedFormRef.current?.unmount?.();
      mountedFormRef.current?.destroy?.();
      mountedFormRef.current = null;
      containerRef.current?.replaceChildren();
    };
  }, [scriptLoaded, priceId, locale]);

  return (
    <div className="w-full min-w-0 space-y-4 overflow-visible">
      <Script
        src="https://js.stripe.com/endive/stripe.js"
        strategy="afterInteractive"
        onReady={() => setScriptLoaded(true)}
        onLoad={() => setScriptLoaded(true)}
        onError={(error) => {
          console.error("Failed to load Stripe.js:", error);
          setErrorMessage(errorLabelRef.current);
          setIsLoading(false);
        }}
      />

      {linkedAccountLabel ? (
        <div
          className="flex items-start gap-2.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-2 text-xs text-slate-200"
          data-testid="wallet-checkout-account-banner"
        >
          <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <span className="min-w-0 break-words leading-snug">
            {linkedAccountLabel}
          </span>
        </div>
      ) : null}

      {isLoading && (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{loadingLabel}</span>
        </div>
      )}

      {errorMessage && (
        <div
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/15 p-3 text-sm text-destructive"
          data-testid="wallet-checkout-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div
        ref={containerRef}
        id="checkout-form"
        className="w-full min-w-0 min-h-[120px] overflow-visible [&_iframe]:w-full [&_iframe]:max-w-full"
      />
    </div>
  );
};
