"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, ExternalLink } from "lucide-react";
import { setStoredSession, type ExpoRole } from "@/lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const CHS_URL =
  process.env.NEXT_PUBLIC_CHS_URL || "https://centralhubsolution.com";

interface BackendUser {
  id: string;
  email: string;
  name?: string | null;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  role?: string;
  profileType?: string;
}

interface SsoErrorInfo {
  title: string;
  message: string;
  code?: string;
  actionLabel?: string;
  actionHref?: string;
}

function mapRole(role?: string): ExpoRole {
  switch ((role || "").toUpperCase()) {
    case "ADMIN":
      return "admin";
    case "BUSINESS":
      return "business";
    case "AGENT":
      return "agent";
    case "CONSULTANT":
      return "consultant";
    case "ACCOUNT_MANAGER":
      return "account_manager";
    case "PARTNER":
      return "partner";
    default:
      return "customer";
  }
}

function dashboardFor(role: ExpoRole): string {
  if (role === "admin") return "/dashboard/admin";
  if (role === "business") return "/dashboard/business";
  return "/dashboard/customer";
}

function safeHttpUrl(value: string | null): string {
  if (!value) return "";
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : "";
  } catch {
    return "";
  }
}

function formatReason(reason: string): string {
  return reason
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (value) => value.toUpperCase());
}

function describeSsoError(rawReason: string, actionUrl: string): SsoErrorInfo {
  const reason = rawReason
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const code = formatReason(rawReason);
  const chsAction = {
    actionLabel: "Go to Central Hub Solution",
    actionHref: CHS_URL,
  };

  if (reason.includes("cancel") || reason === "access_denied") {
    return {
      title: "Sign-in cancelled",
      message:
        "You cancelled the Central Hub Solution sign-in. Try again when you are ready.",
      code,
    };
  }

  if (
    reason.includes("verif") ||
    reason.includes("kyb") ||
    reason.includes("identity") ||
    reason.includes("email_not_confirmed")
  ) {
    return {
      title: "Account verification required",
      message:
        "Your Central Hub Solution account is not verified yet. Complete verification on Central Hub Solution, then sign in again.",
      code,
      ...chsAction,
    };
  }

  if (reason.includes("whitelabel") || reason.includes("white_label")) {
    return {
      title: "White-label access required",
      message:
        "Your Central Hub Solution account does not have the white-label access required for the 247GBS Expo. Ask your account administrator to enable it, then sign in again.",
      code,
      ...chsAction,
    };
  }

  if (
    reason.includes("plan") ||
    reason.includes("membership") ||
    reason.includes("subscription") ||
    reason.includes("payment_required") ||
    reason.includes("upgrade") ||
    reason.includes("trial_expired") ||
    reason.includes("entitlement")
  ) {
    return {
      title: "Active plan required",
      message:
        "Your Central Hub Solution account does not have an active plan or membership for the 247GBS Expo. Activate or renew your plan, then sign in again.",
      code,
      actionLabel: "Manage your plan",
      actionHref: actionUrl || CHS_URL,
    };
  }

  if (reason.includes("suspend") || reason.includes("blocked")) {
    return {
      title: "Account access unavailable",
      message:
        "Your Central Hub Solution account is currently suspended or blocked. Contact Central Hub Solution support for help restoring access.",
      code,
      ...chsAction,
    };
  }

  if (
    reason.includes("invalid_client") ||
    reason.includes("inactive_client") ||
    reason.includes("unauthorized_client")
  ) {
    return {
      title: "Expo sign-in is not configured",
      message:
        "The Expo connection to Central Hub Solution is not active. Contact the platform administrator to restore SSO access.",
      code,
    };
  }

  if (
    reason.includes("state") ||
    reason.includes("missing_code") ||
    reason.includes("nonce")
  ) {
    return {
      title: "Sign-in session expired",
      message:
        "Your secure sign-in session expired or became invalid. Start the sign-in again.",
      code,
    };
  }

  if (reason.includes("token") || reason.includes("exchange")) {
    return {
      title: "Unable to verify sign-in",
      message:
        "We could not verify your Central Hub Solution sign-in response. Please try again.",
      code,
    };
  }

  if (reason.includes("provision")) {
    return {
      title: "Unable to create your Expo profile",
      message:
        "Your Central Hub Solution account was verified, but we could not create your Expo profile. Please try again or contact support.",
      code,
    };
  }

  if (reason.includes("no_access") || reason.includes("access")) {
    return {
      title: "Access not available",
      message:
        "Your Central Hub Solution account does not currently have access to the 247GBS Expo. Check your account status or contact support.",
      code,
      ...chsAction,
    };
  }

  return {
    title: "Sign-in could not be completed",
    message:
      "Central Hub Solution could not complete this sign-in. Please try again or contact support if the problem continues.",
    code,
  };
}

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [asyncError, setAsyncError] = useState<SsoErrorInfo | null>(null);

  const token = params.get("token");
  const redirect = params.get("redirect") || "";
  const ssoError = params.get("sso_error");
  const actionUrl = safeHttpUrl(params.get("sso_action"));
  const paramError = ssoError
    ? describeSsoError(ssoError, actionUrl)
    : !token
      ? {
          title: "Missing sign-in token",
          message:
            "The sign-in response did not include a valid token. Start again from the login page.",
          code: "missing_token",
        }
      : null;
  const errorInfo = paramError || asyncError;

  useEffect(() => {
    if (ssoError || !token) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/sso/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`Failed to load profile (${res.status})`);
        const user = (await res.json()) as BackendUser;

        const role = mapRole(user.role || user.profileType);
        const name =
          user.name ||
          user.fullName ||
          [user.firstName, user.lastName].filter(Boolean).join(" ") ||
          user.email;

        setStoredSession({ name, email: user.email, role }, token);
        if (cancelled) return;
        router.replace(redirect || dashboardFor(role));
      } catch {
        if (!cancelled) {
          setAsyncError({
            title: "Unable to load your profile",
            message:
              "Sign-in completed, but we could not load your Central Hub Solution profile. Please try again.",
            code: "profile_load_failed",
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [redirect, router, ssoError, token]);

  const loginHref = redirect
    ? `/login?redirect=${encodeURIComponent(redirect)}`
    : "/login";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-white px-6 text-center">
      {errorInfo ? (
        <div className="w-full max-w-md">
          <div className="mx-auto mb-4 w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {errorInfo.title}
          </h1>
          <p className="mt-3 text-sm text-slate-500 leading-relaxed">
            {errorInfo.message}
          </p>
          {errorInfo.code && (
            <p className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Reason: {errorInfo.code}
            </p>
          )}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            {errorInfo.actionHref && (
              <a
                href={errorInfo.actionHref}
                className="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                {errorInfo.actionLabel || "Continue"}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <a
              href={loginHref}
              className="w-full sm:w-auto py-2.5 px-5 rounded-xl border border-slate-200 hover:border-orange-500 hover:bg-orange-50/40 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to login
            </a>
          </div>
        </div>
      ) : (
        <p className="text-sm font-bold text-orange-600 animate-pulse">
          Completing secure sign-in…
        </p>
      )}
    </div>
  );
}

export default function SsoCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-orange-600 font-bold animate-pulse text-sm">
          Loading…
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}
