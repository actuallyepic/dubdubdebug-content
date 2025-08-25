"use client";

import { useMemo } from 'react';
import { db, id } from '@/lib/instant/client';
import type { WatchRecord } from '@/types/entities';

type Status = 'idle' | 'loading' | 'error';

export function useWatchRecords(userId: string = 'temp-user') {
  // Subscription to the user's watch records (basic ordering by createdAt desc)
  const dbUnknown: unknown = db;
  const useQuery = (dbUnknown as { useQuery?: (q: unknown) => { data?: unknown; error?: unknown; isLoading?: boolean } }).useQuery;
  const { data, error, isLoading } = useQuery?.({
    watchRecords: {
      $: {
        where: { userId },
        order: { createdAt: 'desc' },
        limit: 200,
      },
    },
  }) ?? { data: undefined, error: undefined, isLoading: false } as { data?: unknown; error?: unknown; isLoading?: boolean };

  const records = useMemo<WatchRecord[]>(() => {
    const d = data as { watchRecords?: unknown[] } | undefined;
    return (d?.watchRecords as WatchRecord[]) ?? [];
  }, [data]);

  async function add(input: Omit<WatchRecord, 'id' | 'createdAt' | 'updatedAt'>) {
    const recordId = id();
    const now = Date.now();
    await db.transact(
      db.tx.watchRecords[recordId].update({
        ...input,
        userId,
        createdAt: now,
        updatedAt: now,
      })
    );
    return recordId;
  }

  async function update(recordId: string, patch: Partial<WatchRecord>) {
    await db.transact(
      db.tx.watchRecords[recordId].update({
        ...patch,
        updatedAt: Date.now(),
      })
    );
  }

  async function remove(recordId: string) {
    await db.transact(db.tx.watchRecords[recordId].delete());
  }

  const status: Status = error ? 'error' : isLoading ? 'loading' : 'idle';

  return { records, add, update, remove, status };
}
