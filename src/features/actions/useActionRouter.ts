"use client";

import { useCallback } from 'react';
import { generateIdempotencyKey } from '@/lib/utils';

export type ExecuteResult<T = unknown> = {
  ok: boolean;
  data?: T;
  error?: string;
  idempotencyKey?: string;
};

export function useActionRouter() {
  const execute = useCallback(async <T = unknown>(
    name: string,
    input: Record<string, unknown>,
    options?: { idempotencyKey?: string }
  ): Promise<ExecuteResult<T>> => {
    try {
      const key = options?.idempotencyKey ?? generateIdempotencyKey(name, JSON.stringify(input));
      const res = await fetch(`/api/actions/${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': key },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const text = await res.text();
        return { ok: false, error: text, idempotencyKey: key };
      }
      const data = (await res.json()) as T;
      return { ok: true, data, idempotencyKey: key };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, []);

  return { execute };
}

