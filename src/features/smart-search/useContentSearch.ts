"use client";

import { useMemo, useState, useCallback } from 'react';
import { db } from '@/lib/instant/client';
import type { Content } from '@/types/entities';

type Status = 'idle' | 'loading' | 'error';

export function useContentSearch(initialQuery = '') {
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<{ type?: 'movie' | 'tv'; genre?: string; year?: number }>({});

  const where: Record<string, unknown> = useMemo(() => {
    const w: Record<string, unknown> = {};
    if (filters.type) w.type = filters.type;
    if (filters.year) w.releaseYear = filters.year;
    if (query) w.title = { $ilike: `%${query}%` };
    return w;
  }, [query, filters]);

  const dbUnknown: unknown = db;
  const useQuery = (dbUnknown as { useQuery?: (q: unknown) => { data?: unknown; error?: unknown; isLoading?: boolean } }).useQuery;
  const { data, error, isLoading } = useQuery?.({
    content: {
      $: {
        where,
        order: { releaseYear: 'desc' },
        limit: 50,
      },
    },
  }) ?? { data: undefined, error: undefined, isLoading: false } as { data?: unknown; error?: unknown; isLoading?: boolean };

  const results = useMemo<Content[]>(() => {
    const d = data as { content?: unknown[] } | undefined;
    return (d?.content as Content[]) ?? [];
  }, [data]);

  const status: Status = error ? 'error' : isLoading ? 'loading' : 'idle';

  const search = useCallback((q: string, nextFilters?: Partial<typeof filters>) => {
    setQuery(q);
    if (nextFilters) setFilters((f) => ({ ...f, ...nextFilters }));
  }, []);

  return { results, query, filters, setQuery, setFilters, search, status };
}
