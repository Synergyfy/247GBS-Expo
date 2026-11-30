"use client";

import { useCallback } from "react";
import { platformApi, type PlatformInput, type PlatformItem } from "./api";
import { useApiResource } from "./useApiResource";

interface Options {
  isPublic?: boolean;
  owner?: string;
  refreshKey?: string | number;
}

export function usePlatformResource<T extends PlatformItem = PlatformItem>(
  kind: string,
  options: Options = {},
) {
  const path = options.isPublic
    ? `/platform/public/${kind}`
    : `/platform/${kind}${options.owner ? `?owner=${encodeURIComponent(options.owner)}` : ""}`;
  const resource = useApiResource<T[]>(path, options.refreshKey, !options.isPublic);
  const { reload } = resource;

  const create = useCallback(
    async (data: Record<string, unknown>) => {
      await platformApi.create(kind, { data } satisfies PlatformInput);
      await reload();
    },
    [kind, reload],
  );

  const update = useCallback(
    async (id: string, data: Record<string, unknown>) => {
      await platformApi.update(kind, id, { data } satisfies PlatformInput);
      await reload();
    },
    [kind, reload],
  );

  const remove = useCallback(
    async (id: string) => {
      await platformApi.remove(kind, id);
      await reload();
    },
    [kind, reload],
  );

  return { ...resource, create, update, remove };
}
