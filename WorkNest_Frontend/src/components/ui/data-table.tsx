import * as React from 'react';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getPaginationRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  SortingState,
  ColumnFiltersState,
} from '@tanstack/react-table';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Inbox,
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { RecordList } from '@/components/ui/record-list';

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onAction?: unknown;
  loading?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarActions?: React.ReactNode;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  onAction,
  loading = false,
  searchable = false,
  searchPlaceholder: searchPlaceholderProp,
  emptyTitle: emptyTitleProp,
  emptyDescription: emptyDescriptionProp,
  toolbarActions,
}: DataTableProps<TData, TValue>) {
  const { t } = useLanguage();
  const searchPlaceholder = searchPlaceholderProp ?? t('table.search');
  const emptyTitle = emptyTitleProp ?? t('table.emptyTitle');
  const emptyDescription = emptyDescriptionProp ?? t('table.emptyDesc');
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );
  const [globalFilter, setGlobalFilter] = React.useState('');

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    meta: {
      onAction,
    },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const leafHeaders = table.getLeafHeaders().filter(header => !header.isPlaceholder);
  const headers = new Map(leafHeaders.map(header => [header.column.id, header]));
  const top = React.useRef<HTMLDivElement>(null);
  const pageIndex = table.getState().pagination.pageIndex;
  const pageCount = Math.max(1, table.getPageCount());
  const totalRows = table.getFilteredRowModel().rows.length;

  function changePage(index: number) {
    table.setPageIndex(index);
    if (top.current && top.current.getBoundingClientRect().top < 64) {
      top.current.scrollIntoView({ block: 'start' });
    }
  }

  return (
    <div ref={top} aria-busy={loading} className="min-w-0 scroll-mt-20 space-y-4">
      {(searchable || toolbarActions) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {searchable ? (
            <div className="w-full sm:max-w-xs">
              <Input
                type="search" aria-label={searchPlaceholder} placeholder={searchPlaceholder}
                value={globalFilter ?? ''}
                onChange={(event) => setGlobalFilter(event.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
          ) : (
            <div />
          )}
          {toolbarActions && (
            <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div>
          )}
        </div>
      )}

      <RecordList wide={leafHeaders.length >= 8}>
        <div className="record-sort mb-3 flex-wrap gap-2">
          {leafHeaders.filter(h => h.column.getCanSort()).map(h => (
            <Button type="button" key={h.id} variant={h.column.getIsSorted() ? "secondary" : "outline"}
              size="sm" onClick={h.column.getToggleSortingHandler()}>
              {flexRender(h.column.columnDef.header, h.getContext())}
              {h.column.getIsSorted() === "asc" ? "↑" : h.column.getIsSorted() === "desc" ? "↓" : "↕"}
            </Button>
          ))}
        </div>
        <div className="rounded-lg border border-border bg-card">
          <Table className="[&_td]:px-3 [&_th]:px-3">
            <TableHeader className="sticky top-16 z-10 bg-card">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className="bg-muted/50 hover:bg-muted/50"
                >
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id} aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : undefined}>
                      {header.column.getCanSort() && !header.isPlaceholder ? (
                        <button type="button" className="inline-flex min-h-11 items-center gap-1 py-2 text-left hover:text-primary-text" onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <span aria-hidden>{header.column.getIsSorted() === 'asc' ? '↑' : header.column.getIsSorted() === 'desc' ? '↓' : '↕'}</span>
                        </button>
                      ) : null}
                      {header.isPlaceholder || header.column.getCanSort()
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={`skeleton-${idx}`} className="h-14">
                    {columns.map((_col, colIdx) => (
                      <TableCell key={`skeleton-cell-${idx}-${colIdx}`}>
                        <Skeleton className="h-4 w-full max-w-[160px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} className="h-14">
                    {row.getVisibleCells().map((cell) => {
                      const header = headers.get(cell.column.id);
                      return (
                      <TableCell key={cell.id}>
                        <span className="record-label">
                          {header && flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ); })}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-48 text-center"
                  >
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 py-6">
                      <div className="flex h-11 w-11 items-center justify-center rounded-md bg-muted text-muted-foreground">
                        <Inbox className="h-5 w-5" />
                      </div>
                      <p className="font-display text-sm font-semibold text-foreground">
                        {emptyTitle}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {emptyDescription}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </RecordList>

      <div className="flex flex-col items-center justify-between gap-3 px-1 sm:flex-row">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums">{t('table.total').replace('{count}', String(totalRows))}</span>
          <span className="sr-only">{t('table.rowsPerPage')}</span>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger aria-label={t('table.rowsPerPage')} className="h-11 w-[72px] rounded-lg px-2.5 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {[10, 20, 30, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="mr-2 text-xs text-muted-foreground tabular-nums">
            {t('table.page').replace('{page}', String(pageIndex + 1)).replace('{pages}', String(pageCount))}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => changePage(0)}
            disabled={!table.getCanPreviousPage()}
            aria-label={t('table.first')}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="min-h-11" size="sm"
            onClick={() => changePage(pageIndex - 1)}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="h-4 w-4" />
            {t('table.prev')}
          </Button>
          <Button
            variant="outline"
            className="min-h-11" size="sm"
            onClick={() => changePage(pageIndex + 1)}
            disabled={!table.getCanNextPage()}
          >
            {t('table.next')}
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => changePage(pageCount - 1)}
            disabled={!table.getCanNextPage()}
            aria-label={t('table.last')}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
