import { useEffect, useMemo, useState } from 'react';
import { photoSources } from '@/config/assets';
import api from '@/api/axiosConfig';
import { activeHomeBanners, visibleBannerMedia, type HomeBanner } from '@/lib/homeBanners';

const presets = [photoSources('hero'), photoSources('together'), photoSources('freelancers'), photoSources('employer')];

// Dùng kích thước phù hợp với màn hình và vị trí cắt gốc cho ảnh có sẵn của WorkNest.
function presetFor(src: string) {
  return presets.find(photo => photo.src === src.replace(/-1920\.webp$/, '-960.webp'));
}

export function useHomeBanners() {
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [ready, setReady] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let request: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      try {
        const response = await api.get('/v1/banners', { signal });
        if (!signal.aborted) setBanners(activeHomeBanners(response.data));
      } catch {
        if (!signal.aborted) setBanners([]);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    const sources = new Map<string, 'high' | 'low'>();
    for (const { image, logo } of banners) {
      sources.set(image, 'high');
      if (logo && !sources.has(logo.src)) sources.set(logo.src, 'low');
    }
    // Không để một ảnh lỗi hoặc tải chậm chặn các ảnh còn lại.
    const pending: HTMLImageElement[] = [];
    for (const [src, priority] of sources) {
      const preview = new Image();
      preview.fetchPriority = priority;
      preview.onload = () => {
        if (preview.naturalWidth && preview.naturalHeight) {
          setReady(loaded => loaded.has(src) ? loaded : new Set(loaded).add(src));
        }
      };
      const preset = priority === 'high' && presetFor(src);
      if (preset) {
        preview.sizes = '100vw';
        preview.srcset = preset.srcSet;
      }
      preview.src = src;
      pending.push(preview);
    }
    return () => {
      for (const preview of pending) preview.onload = null;
    };
  }, [banners]);

  const media = useMemo(() => visibleBannerMedia(banners, ready), [banners, ready]);
  const slides = useMemo(() => media.images.map(({ image, title }) => {
    const preset = presetFor(image);
    return { src: image, title, srcSet: preset?.srcSet, position: preset?.position };
  }), [media.images]);
  const skip = (src: string) => setReady(loaded => {
    const next = new Set(loaded);
    next.delete(src);
    return next;
  });

  return { slides, logos: media.logos, skip };
}
