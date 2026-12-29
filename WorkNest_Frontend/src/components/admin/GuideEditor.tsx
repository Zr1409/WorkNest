import { useEffect, useRef, useState } from 'react';
import { Eye, Plus, Upload } from 'lucide-react';
import api from '@/api/axiosConfig';
import userService from '@/api/userService';
import { ErrorState } from '@/components/common/ErrorState';
import { GuideCover } from '@/components/common/GuideCover';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AUDIENCE_LABEL, COVER_PRESETS, GUIDE_LANGUAGES,
  type GuideContent, type GuideEdit, type GuideLanguage,
} from '@/config/guides';
import { useLanguage } from '@/contexts/LanguageContext';
import { notification } from '@/lib/notify';
import { cn } from '@/lib/utils';

const languages = { vi: 'Tiếng Việt', en: 'English', ja: '日本語', ko: '한국어', zhcn: '中文' };
const blank = (): GuideContent => ({ title: '', lead: '', sections: [{ heading: '', body: '' }] });
const field = 'mt-1.5 block min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-base font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';
const label = 'block text-sm font-semibold';
const endpoint = '/v1/admin/guides';

function complete(content: GuideContent) {
  return content.title.trim() && content.lead.trim() && content.sections.length &&
    content.sections.every(s => s.heading.trim() && s.body.trim()) &&
    content.sections.reduce((n, s) => n + s.body.length, 0) <= 60000;
}

interface Props {
  slug?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function GuideEditor({ slug, onClose, onSaved }: Props) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<GuideEdit | undefined>(() => slug ? undefined : {
    audience: 'all', cover: 'guideApply', published: false, version: null, translations: { vi: blank() },
  });
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [lang, setLang] = useState<GuideLanguage>('vi');
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File>();
  const [localCover, setLocalCover] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    const { signal } = controller;
    api.get(`${endpoint}/${slug}`, { signal }).then(({ data }) => {
      if (!signal.aborted) setDraft(data);
    }).catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [slug, reload]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setLocalCover(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const content = draft?.translations[lang] ?? blank();
  const cover = file ? localCover : draft?.cover ?? '';
  function change(update: Partial<GuideEdit>) {
    if (!draft) return;
    setDraft({ ...draft, ...update });
    setDirty(true);
    setError('');
  }

  function write(update: Partial<GuideContent>) {
    change({ translations: { ...draft?.translations, [lang]: { ...content, ...update } } });
  }

  function updateSection(index: number, key: 'heading' | 'body', value: string) {
    write({ sections: content.sections.map((s, i) => i === index ? { ...s, [key]: value } : s) });
  }

  function close() {
    if (!saving && (!dirty || window.confirm(t('guides.discard')))) onClose();
  }

  async function save(published: boolean) {
    if (!draft || saving) return;
    const invalid = GUIDE_LANGUAGES.find(code => {
      const item = draft.translations[code];
      return item ? !complete(item) : code === 'vi';
    });
    if (invalid) {
      setLang(invalid);
      setPreview(false);
      setError(languages[invalid] + ' · ' + t('guides.invalid'));
      return;
    }
    if (draft.published && !published && !window.confirm(t('guides.hideConfirm'))) return;
    setSaving(true);
    setError('');
    try {
      const image = file ? await userService.uploadImage(file, 'worknest_guides') : draft.cover;
      if (file) {
        setDraft({ ...draft, cover: image });
        setFile(undefined);
      }
      const body = { ...draft, cover: image, published };
      if (slug) await api.put(`${endpoint}/${slug}`, body);
      else await api.post(endpoint, body);
      notification.success({ message: t('guides.saved') });
      onSaved();
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      setError(t(status === 409 ? 'guides.conflict' : 'guides.error'));
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent className="max-w-5xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:p-0" onPointerDownOutside={e => e.preventDefault()}>
        <DialogHeader className="border-b border-border py-4 pl-5 pr-14">
          <DialogTitle>{t(slug ? 'guides.edit' : 'guides.new')}</DialogTitle>
          <DialogDescription>{t('guides.translations')}</DialogDescription>
        </DialogHeader>
        {failed ? <ErrorState onRetry={() => { setFailed(false); setReload(n => n + 1); }} /> : !draft ? (
          <p role="status" className="p-6">{t('common.loading')}</p>
        ) : (
          <>
            <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6" key={preview ? 'preview' : 'edit'}>
              {preview ? (
                <article className="mx-auto max-w-2xl space-y-4 pb-5">
                  <span className="text-sm font-semibold text-primary-text">{t(AUDIENCE_LABEL[draft.audience])}</span>
                  <h2 className="text-title">{content.title}</h2>
                  <p className="text-muted-foreground">{content.lead}</p>
                  <GuideCover cover={cover} sizes="700px" className="aspect-[16/7] rounded-xl" />
                  {content.sections.map((section, i) => (
                    <section key={i}>
                      <h3 className="text-h3">{section.heading}</h3>
                      <p className="mt-2 whitespace-pre-line leading-8">{section.body}</p>
                    </section>
                  ))}
                </article>
              ) : (
                <fieldset disabled={saving} className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="min-w-0 space-y-4">
                    <label className={label}>{t('adm.col.title')}
                      <input className={field} maxLength={180} value={content.title} onChange={e => write({ title: e.target.value })} />
                    </label>
                    <label className={label}>{t('guides.summary')}
                      <textarea className={field} rows={3} maxLength={500} value={content.lead} onChange={e => write({ lead: e.target.value })} />
                    </label>
                    {content.sections.map((section, i) => (
                      <section key={i} className="space-y-3 rounded-xl border border-border bg-background p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold text-primary-text">{t('guides.section').replace('{n}', String(i + 1))}</h3>
                          {content.sections.length > 1 && (
                            <button type="button" className="text-sm text-destructive hover:underline" onClick={() => {
                              if ((section.heading || section.body) && !window.confirm(t('guides.removeSection') + '?')) return;
                              write({ sections: content.sections.filter((_, j) => j !== i) });
                            }}>{t('guides.removeSection')}</button>
                          )}
                        </div>
                        <label className={label}>{t('guides.heading')}
                          <input className={field} maxLength={160} value={section.heading} onChange={e => updateSection(i, 'heading', e.target.value)} />
                        </label>
                        <label className={label}>{t('guides.body')}
                          <textarea className={field} rows={6} maxLength={10000} value={section.body} onChange={e => updateSection(i, 'body', e.target.value)} />
                        </label>
                      </section>
                    ))}
                    <Button variant="outline" size="sm" disabled={content.sections.length >= 30} leftIcon={<Plus className="h-4 w-4" />}
                      onClick={() => write({ sections: [...content.sections, { heading: '', body: '' }] })}>
                      {t('guides.addSection')}
                    </Button>
                  </div>
                  <div className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:self-start">
                    <label className={label}>{t('guides.language')}
                      <select className={field} value={lang} onChange={e => setLang(e.target.value as GuideLanguage)}>
                        {GUIDE_LANGUAGES.map(code => <option key={code} value={code}>{languages[code]}{draft.translations[code] ? ' ✓' : ''}</option>)}
                      </select>
                    </label>
                    <label className={label}>{t('blog.audience')}
                      <select className={field} value={draft.audience} onChange={e => change({ audience: e.target.value as GuideEdit['audience'] })}>
                        {(['all', 'freelancer', 'client'] as const).map(a => <option key={a} value={a}>{t(AUDIENCE_LABEL[a])}</option>)}
                      </select>
                    </label>
                    <div className="space-y-2">
                      <p className={label}>{t('guides.cover')}</p>
                      <GuideCover cover={cover} sizes="300px" className="aspect-[16/9] rounded-xl" />
                      <div className="grid grid-cols-3 gap-2">
                        {COVER_PRESETS.map((preset, index) => (
                          <button key={preset} type="button" aria-pressed={cover === preset} aria-label={t('guides.cover') + ' ' + (index + 1)}
                            className={cn('rounded-lg', cover === preset && 'ring-2 ring-primary ring-offset-2')}
                            onClick={() => { setFile(undefined); change({ cover: preset }); }}>
                            <GuideCover cover={preset} sizes="90px" className="aspect-[16/10] rounded-lg" />
                          </button>
                        ))}
                      </div>
                      <input type="file" hidden ref={fileInput} accept="image/jpeg,image/png,image/webp" onChange={e => {
                        const image = e.target.files?.[0];
                        e.target.value = '';
                        if (!image) return;
                        if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) || !image.size || image.size > 10 * 1024 * 1024) {
                          setError(t('guides.imageError'));
                          return;
                        }
                        setError('');
                        setFile(image);
                        setDirty(true);
                      }} />
                      <Button variant="secondary" className="w-full" leftIcon={<Upload className="h-4 w-4" />} onClick={() => fileInput.current?.click()}>
                        {t('guides.upload')}
                      </Button>
                    </div>
                  </div>
                </fieldset>
              )}
            </div>
            <div className="border-t border-border p-3 sm:px-6">
              {error && <p role="alert" className="mb-2 text-sm text-destructive">{error}</p>}
              <div className="grid grid-cols-2 gap-2 max-sm:[&>button]:px-2 max-sm:[&>button]:text-[13px] sm:flex sm:flex-wrap sm:justify-end">
                <Button variant="ghost" className="sm:mr-auto" disabled={saving} onClick={() => setPreview(!preview)}
                  leftIcon={<Eye className="h-4 w-4" />}>{t(preview ? 'adm.edit' : 'guides.preview')}</Button>
                <Button variant="secondary" disabled={saving} onClick={close}>{t('common.cancel')}</Button>
                <Button variant="outline" disabled={saving} onClick={() => save(false)}>{t(draft.published ? 'guides.hide' : 'guides.saveDraft')}</Button>
                <Button loading={saving} onClick={() => save(true)}>{t(draft.published ? 'adm.save' : 'guides.publish')}</Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
