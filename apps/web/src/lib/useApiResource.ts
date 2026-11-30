"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "./api";

export function useApiResource<T>(
  path: string | null,
  refreshKey?: string | number,
  auth = true,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!path) return;

    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<T>(path, { auth });
      setData(result);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }, [path, auth]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  return { data, error, loading, reload: load, setData };
}
