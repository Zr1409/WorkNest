import { useCallback, useEffect, useState } from 'react';
import api from '@/api/axiosConfig';

export type Block<T> = { state: 'loading' | 'ready' | 'error'; data?: T };

/** Tải một khối dashboard độc lập: một API lỗi thì chỉ khối đó báo lỗi. `load` phải ổn định (useCallback). */
export function useBlock<T>(load: () => Promise<T>): [Block<T>, () => void] {
  const [block, setBlock] = useState<Block<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setBlock({ state: 'loading' });
    load()
      .then((data) => active && setBlock({ state: 'ready', data }))
      .catch(() => {
        if (active) setBlock({ state: 'error' });
      });
    return () => {
      active = false;
    };
  }, [load, attempt]);
  return [block, useCallback(() => setAttempt((n) => n + 1), [])];
}

/** GET trả danh sách: nhận cả body là mảng lẫn { data: [] }. */
export async function getRows<T>(path: string): Promise<T[]> {
  const res: unknown = await api.get(path);
  const data = Array.isArray(res) ? res : (res as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}
