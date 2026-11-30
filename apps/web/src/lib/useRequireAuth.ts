"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getStoredToken, getStoredUser, type ExpoRole } from "./auth";

export function useRequireAuth(allowedRoles?: ExpoRole[]) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const roleKey = allowedRoles?.join(",") ?? "";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const user = getStoredUser();
      const token = getStoredToken();

      if (!user || !token) {
        router.replace("/login");
        return;
      }

      const allowed = roleKey ? (roleKey.split(",") as ExpoRole[]) : null;
      if (allowed && !allowed.includes(user.role)) {
        router.replace(`/dashboard/${user.role}`);
        return;
      }

      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [router, roleKey]);

  return ready;
}
