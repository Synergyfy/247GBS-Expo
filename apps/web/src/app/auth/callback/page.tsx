"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setStoredSession, type ExpoRole } from "@/lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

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

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get("token");
    const redirect = params.get("redirect") || "";
    const ssoError = params.get("sso_error");

    if (ssoError) {
      setError(ssoError.replace(/_/g, " "));
      return;
    }
    if (!token) {
      setError("Missing SSO token");
      return;
    }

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
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [params, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-white px-6 text-center">
      {error ? (
        <>
          <p className="text-sm font-bold text-red-600">Sign-in failed</p>
          <p className="text-xs text-slate-500">{error}</p>
          <a
            href="/login"
            className="mt-2 text-xs font-bold text-orange-600 hover:text-orange-700"
          >
            Back to login
          </a>
        </>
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
