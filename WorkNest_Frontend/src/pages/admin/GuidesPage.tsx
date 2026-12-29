import { useState } from 'react';
import { Pencil, PlusCircle } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { GuideEditor } from '@/components/admin/GuideEditor';
import { ErrorState } from '@/components/common/ErrorState';
import { GuideCover } from '@/components/common/GuideCover';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { AUDIENCE_LABEL, type Guide } from '@/config/guides';
import { useLanguage } from '@/contexts/LanguageContext';
import { useGuideData } from '@/hooks/useGuides';
import { cn } from '@/lib/utils';

export default function GuidesPage() {
  const { t, language } = useLanguage();
  const { data, status, retry } = useGuideData<Guide[]>('/v1/admin/guides');
  const [editor, setEditor] = useState<{ slug?: string }>();
  const [filter, setFilter] = useState('all');
  const rows = (data ?? []).filter(g => filter === 'all' || Boolean(g.publishedAt) === (filter === 'live'));
  const formatter = new Intl.DateTimeFormat(language === 'zhcn' ? 'zh-CN' : language,
    { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-5">
      <AdminPageHeader title={t('guides.manage')} lead="guides.description">
        <Button onClick={() => setEditor({})} leftIcon={<PlusCircle className="h-4 w-4" />}>{t('guides.new')}</Button>
      </AdminPageHeader>
      {status === 'error' || status === 'missing' ? <ErrorState onRetry={retry} /> : (
        <DataTable
          data={rows}
          loading={status === 'loading'}
          searchable
          searchPlaceholder={t('blog.search')}
          toolbarActions={
            <select className="h-11 rounded-lg border border-input bg-card px-3 text-sm" aria-label={t('common.status')}
              value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="all">{t('common.all')} ({data?.length ?? 0})</option>
              <option value="live">{t('guides.live')}</option>
              <option value="draft">{t('guides.draft')}</option>
            </select>
          }
          columns={[
            {
              accessorKey: 'title', header: t('adm.col.title'),
              cell: ({ row: { original: guide } }) => (
                <div className="flex items-center gap-3">
                  <GuideCover cover={guide.cover} sizes="96px" className="aspect-[16/10] w-20 shrink-0 rounded-lg sm:w-24" />
                  <div className="max-w-md [overflow-wrap:anywhere]">
                    <button type="button" className="text-left font-semibold hover:text-primary-text hover:underline"
                      onClick={() => setEditor({ slug: guide.slug })}>{guide.title}</button>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{guide.lead}</p>
                  </div>
                </div>
              ),
            },
            { id: 'audience', header: t('blog.audience'), accessorFn: g => t(AUDIENCE_LABEL[g.audience]) },
            {
              id: 'status', header: t('common.status'), accessorFn: g => t(g.publishedAt ? 'guides.live' : 'guides.draft'),
              cell: ({ row }) => (
                <span className={cn('inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold',
                  row.original.publishedAt ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground')}>
                  {t(row.original.publishedAt ? 'guides.live' : 'guides.draft')}
                </span>
              ),
            },
            {
              accessorKey: 'publishedAt', header: t('guides.date'),
              cell: ({ row }) => row.original.publishedAt
                ? <time dateTime={row.original.publishedAt}>{formatter.format(new Date(row.original.publishedAt))}</time> : '—',
            },
            {
              id: 'actions', header: t('common.actions'),
              cell: ({ row }) => (
                <Button size="sm" variant="outline" onClick={() => setEditor({ slug: row.original.slug })}
                  leftIcon={<Pencil className="h-4 w-4" />}>{t('adm.edit')}</Button>
              ),
            },
          ]}
        />
      )}
      {editor && (
        <GuideEditor slug={editor.slug} onClose={() => setEditor(undefined)} onSaved={() => {
          setEditor(undefined);
          setFilter('all');
          retry();
        }} />
      )}
    </div>
  );
}
