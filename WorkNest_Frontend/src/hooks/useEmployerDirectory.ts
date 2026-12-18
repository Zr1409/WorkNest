import { useEffect, useSyncExternalStore } from 'react';
import api from '@/api/axiosConfig';
import { readDirectory } from '@/lib/companyMedia';
import type { EmployerDirectory, SampleMedia } from '@/lib/companyMedia';

interface State extends EmployerDirectory {
  status: 'idle' | 'loading' | 'ready' | 'error';
}

// Danh bạ dùng chung cho mọi thẻ công ty nên chỉ tải một lần
let state: State = { status: 'idle', brands: [], media: new Map() };
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((notify) => notify());
}

function load() {
  if (state.status === 'loading') return;
  set({ ...state, status: 'loading' });
  api
    .get('/v1/employer-directory')
    .then(({ data }) => set({ status: 'ready', ...readDirectory(data) }))
    .catch((error: unknown) => {
      console.error('Error loading employer directory:', error);
      set({ ...state, status: 'error' });
    });
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

export function useEmployerDirectory() {
  const current = useSyncExternalStore(subscribe, () => state);

  useEffect(() => {
    if (state.status === 'idle') load();
  }, []);

  const find = (url: string | null | undefined, kind: SampleMedia['kind']) => {
    const found = url ? current.media.get(url) : undefined;
    return found?.kind === kind ? found : undefined;
  };

  return {
    status: current.status === 'idle' ? ('loading' as const) : current.status,
    brands: current.brands,
    brand: (id?: string | null) => (id ? current.brands.find((brand) => brand.id === id) : undefined),
    sampleCompany: (url?: string | null) => find(url, 'COMPANY'),
    samplePerson: (url?: string | null) => find(url, 'PERSON'),
    retry: load,
  };
}
