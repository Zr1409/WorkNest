import { useEffect, useState } from 'react';
import api from '@/api/axiosConfig';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Guide, GuideArticle } from '@/config/guides';

type Result<T> = { key: string; data?: T; status: 'ready' | 'missing' | 'error' };

export function useGuideData<T>(path: string) {
  const { language } = useLanguage();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const key = `${path}:${language}:${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.get(path, { signal, headers: { 'X-Lang': language } }).then(({ data }) => {
      if (!signal.aborted) setResult({ key, data, status: 'ready' });
    }).catch((error) => {
      if (!signal.aborted) setResult({ key, status: error.response?.status === 404 ? 'missing' : 'error' });
    });
    return () => controller.abort();
  }, [key, language, path]);
  const current = result?.key === key ? result : undefined;
  return { data: current?.data, status: current?.status ?? 'loading', retry: () => setAttempt(n => n + 1) };
}

const EMPTY: Guide[] = [];

export function useGuides(limit?: number) {
  const result = useGuideData<Guide[]>(limit ? `/v1/guides?limit=${limit}` : '/v1/guides');
  return { ...result, guides: result.data ?? EMPTY };
}

export function useGuide(slug: string) {
  return useGuideData<GuideArticle>(`/v1/guides/${encodeURIComponent(slug)}`);
}
