import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import { IconSearch } from "@/components/icons";
import api from "@/api/axiosConfig";
import freelancerService from "@/api/freelancerService";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { JobCard } from "@/components/common/JobCard";
import { Pagination } from "@/components/common/Pagination";
import { PageHero } from "@/components/common/PageHero";
import { DemoNotice } from "@/components/common/DemoNotice";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { usePageSidebar } from "@/hooks/usePageSidebar";
import { formatPrice, formatPriceRange } from "@/lib/currency";
import {
  clearFilters,
  countFilters,
  filterJobs,
  provinceOf,
  readJobQuery,
  sortJobs,
  type JobListItem,
  type SortKey,
} from "@/lib/jobSearch";
import { cn, formatRemainingTime } from "@/lib/utils";
import { useJobLabels } from "./jobs/JobDetailExtras";

const PAGE_SIZE = 10;
const SKILLS_SHOWN = 10;
const CATEGORIES_SHOWN = 6;
const BUDGET_STEP_LOW = 5_000_000;
const BUDGET_STEP_HIGH = 15_000_000;
const POSTED_OPTIONS = [1, 7, 30];
const FIELD =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-[15px] text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";

type Change = (changes: Record<string, string | number | string[] | null>) => void;

function readFreelancerId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.freelancerId;
  } catch {
    return undefined;
  }
}

/*
 * Trạng thái tìm, lọc, sắp xếp và trang đều nằm trên URL: chia sẻ được, quay lại không mất.
 * API /v1/jobs chưa phân trang nên việc lọc tạm làm ở trình duyệt (xem lib/jobSearch.ts).
 */
const Jobs = () => {
  const filtersRef = usePageSidebar();
  const [params, setParams] = useSearchParams();
  const { t, language } = useLanguage();
  const { sampleCompany } = useEmployerDirectory();
  const { saved, toggle, canSave } = useSavedJobs();
  const [freelancerId] = useState(readFreelancerId);
  const labels = useJobLabels();

  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);

  const query = useMemo(() => readJobQuery(params), [params]);
  const gridView = params.get("view") === "grid";

  const change: Change = (changes) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    Object.entries(changes).forEach(([key, value]) => {
      next.delete(key);
      if (Array.isArray(value)) value.forEach((item) => next.append(key, item));
      else if (value !== null && value !== "" && value !== 0) next.set(key, String(value));
    });
    setParams(next, { replace: true });
  };

  // Freelancer mở trang không kèm điều kiện: gợi ý sẵn ngành trong hồ sơ, hiện thành bộ lọc bỏ được.
  useEffect(() => {
    const hasFilter = [...new URLSearchParams(window.location.search).keys()].some((key) => key !== "view");
    if (!freelancerId || hasFilter) return;
    let active = true;
    freelancerService
      .getFreelancerById(Number(freelancerId))
      .then((res: { data?: unknown }) => {
        const category = (res?.data as { categoryName?: string } | undefined)?.categoryName;
        // Người dùng đã tự lọc trong lúc chờ thì không ghi đè
        // (tham số "view" chỉ là cách hiển thị, không tính là đã lọc)
        const current = new URLSearchParams(window.location.search);
        const filtered = [...current.keys()].some((key) => key !== "view");
        if (active && category && !filtered) {
          current.set("category", category);
          setParams(current, { replace: true });
        }
      })
      .catch((error: unknown) => console.error("Error fetching freelancer data:", error));
    return () => {
      active = false;
    };
  }, [freelancerId, setParams]);

  useEffect(() => {
    let active = true;
    setLoad("loading");
    api
      // Khách chưa đăng nhập gửi 0: backend bắt buộc có tham số này
      .get("/v1/jobs", { params: { freelancerId: freelancerId ?? 0 } })
      .then((res: { data?: unknown }) => {
        if (!active) return;
        if (!Array.isArray(res.data)) throw new Error("Unexpected /v1/jobs response");
        setJobs((res.data as JobListItem[]).filter((job) => job.remainingTimeInHours == null || job.remainingTimeInHours > 0));
        setLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error fetching jobs:", error);
        if (active) setLoad("error");
      });
    return () => {
      active = false;
    };
  }, [freelancerId, reloadKey, language]);

  const options = useMemo(() => {
    const unique = (values: (string | undefined)[]) => [...new Set(values.filter(Boolean) as string[])];
    const inCategory = query.categories.length
      ? jobs.filter((job) => job.categoryName && query.categories.includes(job.categoryName))
      : jobs;
    const skillCount = new Map<string, number>();
    inCategory.forEach((job) =>
      job.skillName?.forEach((skill) => skillCount.set(skill, (skillCount.get(skill) ?? 0) + 1)),
    );
    const categoryCount: Record<string, number> = {};
    jobs.forEach((job) => {
      if (job.categoryName) categoryCount[job.categoryName] = (categoryCount[job.categoryName] ?? 0) + 1;
    });
    return {
      categoryCount,
      categories: unique([...jobs.map((job) => job.categoryName), ...query.categories]).sort(),
      modes: unique([...jobs.map((job) => job.workMode ?? undefined), ...query.modes]),
      levels: unique([...jobs.map((job) => job.experienceLevel ?? undefined), ...query.levels]),
      places: unique([...jobs.map((job) => provinceOf(job.companyAddress)), query.location]).sort(),
      // Kỹ năng đang chọn luôn đứng đầu để bỏ chọn được, kể cả khi đổi ngành
      skills: unique([...query.skills, ...[...skillCount].sort((a, b) => b[1] - a[1]).map(([skill]) => skill)]),
    };
  }, [jobs, query.categories, query.location, query.skills, query.modes, query.levels]);

  const results = useMemo(() => sortJobs(filterJobs(jobs, query), query.sort), [jobs, query]);
  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(query.page, totalPages);
  const visible = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const filterCount = countFilters(query);

  const goToPage = (next: number) => {
    const search = new URLSearchParams(params);
    search.set("page", String(next));
    setParams(search);
    resultsRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
  };

  const reset = () => setParams(clearFilters(params), { replace: true });

  const postedLabel = (days: number) => t("jobs.postedWithin").replace("{n}", String(days));
  const money = (value: number) => formatPrice(value, { compact: true });

  const chips: { label: string; remove: () => void }[] = [];
  if (query.keyword) chips.push({ label: `“${query.keyword}”`, remove: () => change({ keyword: null, q: null }) });
  query.categories.forEach((name) =>
    chips.push({ label: name, remove: () => change({ category: query.categories.filter((c) => c !== name) }) }),
  );
  if (query.location) chips.push({ label: query.location, remove: () => change({ location: null }) });
  if (query.min || query.max) {
    const label = !query.max
      ? t("jobs.budgetOver").replace("{amount}", money(query.min))
      : !query.min
        ? t("jobs.budgetUnder").replace("{amount}", money(query.max))
        : formatPriceRange(query.min, query.max, { compact: true });
    chips.push({ label, remove: () => change({ min: null, max: null }) });
  }
  if (query.days) chips.push({ label: postedLabel(query.days), remove: () => change({ days: null }) });
  if (query.longTerm) chips.push({ label: t("jobs.longTerm"), remove: () => change({ longTerm: null }) });
  if (query.minHours || query.maxHours) {
    chips.push({
      label: `${t("jobs.filter.duration")}: ${query.minHours || 0}–${query.maxHours || "∞"}`,
      remove: () => change({ minHours: null, maxHours: null }),
    });
  }
  query.modes.forEach((name) =>
    chips.push({ label: labels[name] ?? name, remove: () => change({ mode: query.modes.filter((m) => m !== name) }) }),
  );
  query.levels.forEach((name) =>
    chips.push({ label: labels[name] ?? name, remove: () => change({ level: query.levels.filter((l) => l !== name) }) }),
  );
  query.skills.forEach((name) =>
    chips.push({ label: name, remove: () => change({ skill: query.skills.filter((s) => s !== name) }) }),
  );

  const filters = (idPrefix: string) => (
    <Filters idPrefix={idPrefix} query={query} options={options} change={change} postedLabel={postedLabel} />
  );

  return (
    <div className="bg-background">
      <PageHero compact photo="laptop" photoLayout="background" crumb={t("jobs")} title={t("SearchforFreelancejobs")}>
          {/* key: ô nhập theo lại URL khi bấm quay lại hoặc xóa một điều kiện */}
          <SearchBar
            key={`${query.keyword}|${query.location}|${query.categories.join()}`}
            query={query}
            options={options}
            change={change}
          />
      </PageHero>

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-8 py-6 lg:grid-cols-[264px_minmax(0,1fr)] lg:py-8">
        <aside aria-label={t("jobs.filters")} className="hidden lg:block">
          <div ref={filtersRef} className="sticky top-20 [--sidebar-top:5rem] rounded-2xl border border-border bg-card p-5 shadow-card">
            <div className="mb-2 flex min-h-[36px] items-center justify-between border-b border-border pb-2.5">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">{t("jobs.filters")}</h2>
                {filterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">
                    {filterCount}
                  </span>
                )}
              </div>
              {filterCount > 0 && (
                <button type="button" onClick={reset} className="text-xs font-semibold text-primary-text hover:underline">
                  {t("jobs.clearFilters")}
                </button>
              )}
            </div>
            {filters("desktop")}
          </div>
        </aside>

        <section ref={resultsRef} aria-labelledby="jobs-result-count" className="min-w-0 scroll-mt-20">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-3 max-lg:sticky max-lg:top-16 max-lg:z-20 max-lg:border-b max-lg:bg-background max-lg:py-2">
            <h2 id="jobs-result-count" aria-live="polite" className="text-lg font-semibold tabular-nums">
              {load === "ready" ? t("jobs.resultCount").replace("{n}", String(results.length)) : t("jobs")}
            </h2>

            <div className="flex items-center gap-2">
              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger asChild>
                  <Button type="button" variant="outline" className="h-10 gap-2 lg:hidden">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    {t("jobs.filters")}
                    {filterCount > 0 && <span className="tabular-nums">({filterCount})</span>}
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="flex w-[88vw] max-w-sm flex-col gap-0 p-0">
                  <SheetHeader className="border-b border-border p-4 text-left">
                    <SheetTitle>{t("jobs.filters")}</SheetTitle>
                    <SheetDescription className="sr-only">{t("jobs.filtersHint")}</SheetDescription>
                  </SheetHeader>
                  <div className="flex-1 overflow-y-auto px-4 py-2">{filters("drawer")}</div>
                  <div className="grid grid-cols-2 gap-2 border-t border-border p-4">
                    <Button variant="outline" onClick={reset}>
                      {t("jobs.clearFilters")}
                    </Button>
                    <Button onClick={() => setDrawerOpen(false)}>
                      {t("jobs.viewCount").replace("{count}", String(results.length))}
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>

              <div className="hidden rounded-lg border border-border bg-card p-0.5 sm:inline-flex" role="group">
                {([[false, List, "people.viewList"], [true, LayoutGrid, "people.viewGrid"]] as const).map(([grid, Icon, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={gridView === grid}
                    aria-label={t(label)}
                    title={t(label)}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      if (grid) next.set("view", "grid");
                      else next.delete("view");
                      setParams(next, { replace: true });
                    }}
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-md transition-colors",
                      gridView === grid ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                ))}
              </div>
              <span aria-hidden="true" className="hidden text-sm text-muted-foreground md:inline">
                {t("jobs.sortBy")}
              </span>
              <select
                aria-label={t("jobs.sort")}
                value={query.sort}
                onChange={(e) => change({ sort: (e.target.value as SortKey) === "newest" ? null : e.target.value })}
                className={cn(FIELD, "h-10 w-auto max-w-[170px] text-sm")}
              >
                <option value="newest">{t("jobs.sortNewest")}</option>
                <option value="deadline">{t("jobs.sortDeadline")}</option>
                <option value="budget-desc">{t("jobs.sortBudgetDesc")}</option>
                <option value="budget-asc">{t("jobs.sortBudgetAsc")}</option>
              </select>
            </div>
          </div>

          {chips.length > 0 && (
            <ul aria-label={t("jobs.activeFilters")} className="mt-3 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <li key={chip.label} className="max-w-full">
                  <button
                    type="button"
                    onClick={chip.remove}
                    aria-label={`${t("jobs.removeFilter")}: ${chip.label}`}
                    className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-primary/20 bg-primary-50/80 px-3 py-1 text-left text-[13px] font-medium text-primary-text transition-colors hover:bg-primary-100 dark:bg-primary/15 dark:hover:bg-primary/25"
                  >
                    <span className="truncate">{chip.label}</span>
                    <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4">
            {load === "loading" ? (
              <div aria-busy="true" className="space-y-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="flex animate-pulse gap-4 rounded-2xl border border-border bg-card px-5 py-6">
                    <div className="h-12 w-12 rounded-md bg-muted" />
                    <div className="flex-1 space-y-2.5">
                      <div className="h-4 w-3/5 rounded bg-muted" />
                      <div className="h-3 w-2/5 rounded bg-muted" />
                      <div className="h-3 w-1/2 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : load === "error" ? (
              <ErrorState
                title={t("jobs.empty.loadError")}
                description={t("jobs.loadErrorDesc")}
                onRetry={() => setReloadKey((key) => key + 1)}
              />
            ) : results.length === 0 ? (
              <EmptyState photo="jobs"
                icon={<IconSearch size={24} className="h-6 w-6" />}
                title={t("jobs.empty.notFound")}
                description={t("jobs.notFoundDesc")}
                action={
                  <Button variant="outline" onClick={reset}>
                    {t("common.resetFilter")}
                  </Button>
                }
              />
            ) : (
              <>
                {visible.some((job) => sampleCompany(job.companyImage)) && <DemoNotice className="mb-3" />}
                <div className={gridView ? "grid gap-5 sm:grid-cols-2" : "space-y-4"}>
                  {visible.map((job, index) => (
                    <JobCard
                      status={job.statusJob}
                      variant={gridView ? "card" : "row"}
                      wide={!gridView}
                      description={gridView ? undefined : job.description}
                      className={cn(
                        "stagger-item",
                        !gridView && "card-lift rounded-2xl border border-border bg-card shadow-card hover:bg-card",
                      )}
                      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
                      key={job.id}
                      id={job.id}
                      title={job.title}
                      companyName={job.companyName}
                      companyLogo={job.companyImage || job.client?.image}
                      location={job.companyAddress}
                      jobType={
                        [
                          job.workMode && labels[job.workMode],
                          job.experienceLevel && labels[job.experienceLevel],
                          job.jobOpportunity && t("jobs.longTerm"),
                        ]
                          .filter(Boolean)
                          .join(", ") || undefined
                      }
                      postedAt={
                        job.seen
                          ? t("jobs.viewed")
                          : job.createdTimeFormatted && t("jobs.postedAgo").replace("{time}", job.createdTimeFormatted)
                      }
                      deadline={
                        job.remainingTimeFormatted
                          ? t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))
                          : undefined
                      }
                      skills={job.skillName}
                      minBudget={job.fromPrice}
                      maxBudget={job.toPrice}
                      isSaved={saved.has(Number(job.id))}
                      onToggleSave={canSave ? toggle : undefined}
                    />
                  ))}
                </div>
                {totalPages > 1 && (
                  <Pagination className="pt-6" currentPage={page} totalPages={totalPages} onPageChange={goToPage} />
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

interface Options {
  /** Số việc đang mở của mỗi lĩnh vực, đếm trên danh sách đã tải. */
  categoryCount: Record<string, number>;
  categories: string[];
  modes: string[];
  levels: string[];
  places: string[];
  skills: string[];
}

type Query = ReturnType<typeof readJobQuery>;

function SearchBar({ query, options, change }: { query: Query; options: Options; change: Change }) {
  const { t } = useLanguage();
  const [keyword, setKeyword] = useState(query.keyword);
  const [category, setCategory] = useState(query.categories.length === 1 ? query.categories[0] : "");
  const [place, setPlace] = useState(query.location);
  const many = query.categories.length > 1;

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        change({
          keyword: keyword.trim(),
          q: null,
          location: place,
          // Đang chọn nhiều ngành ở cột lọc thì ô này không được xóa chúng
          ...(many && !category ? {} : { category: category ? [category] : [] }),
        });
      }}
      className="mt-6 grid grid-cols-1 gap-2 rounded-xl bg-card p-2 text-foreground min-[430px]:grid-cols-[1.15fr_1fr] md:grid-cols-[minmax(0,1.6fr)_minmax(11.5rem,1fr)_minmax(9rem,0.8fr)_auto]"
    >
      <input
        type="search"
        aria-label={t("JobSearch...")}
        placeholder={t("jobs.searchPlaceholder")}
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        className={cn(FIELD, "text-ellipsis min-[430px]:col-span-2 md:col-span-1")}
      />
      <select
        aria-label={t("jobs.filter.category")}
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className={FIELD}
      >
        <option value="">{many ? t("jobs.manyFields").replace("{n}", String(query.categories.length)) : t("jobs.allFields")}</option>
        {options.categories.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label={t("home.sentence.placeLabel")}
        value={place}
        onChange={(e) => setPlace(e.target.value)}
        className={FIELD}
      >
        <option value="">{t("jobs.allPlaces")}</option>
        {options.places.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <Button type="submit" className="min-[430px]:col-span-2 h-11 px-7 md:col-span-1 md:px-4 lg:px-7">
        {t("Search")}
      </Button>
    </form>
  );
}

function Filters({
  idPrefix,
  query,
  options,
  change,
  postedLabel,
}: {
  idPrefix: string;
  query: Query;
  options: Options;
  change: Change;
  postedLabel: (days: number) => string;
}) {
  const { t } = useLanguage();
  const [allSkills, setAllSkills] = useState(false);
  const [allCategories, setAllCategories] = useState(false);
  const labels = useJobLabels();
  const id = (name: string | number) => `${idPrefix}-${name}`;
  const flip = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  const money = (value: number) => formatPrice(value, { compact: true });

  const budgets = [
    { min: 0, max: BUDGET_STEP_LOW, label: t("jobs.budgetUnder").replace("{amount}", money(BUDGET_STEP_LOW)) },
    { min: BUDGET_STEP_LOW, max: BUDGET_STEP_HIGH, label: formatPriceRange(BUDGET_STEP_LOW, BUDGET_STEP_HIGH, { compact: true }) },
    { min: BUDGET_STEP_HIGH, max: 0, label: t("jobs.budgetOver").replace("{amount}", money(BUDGET_STEP_HIGH)) },
  ];
  const skills = allSkills ? options.skills : options.skills.slice(0, Math.max(SKILLS_SHOWN, query.skills.length));

  return (
    <div className="divide-y divide-border">
      <Group title={t("jobs.filter.category")}>
        {options.categories.length === 0 && <p className="text-sm text-muted-foreground">{t("jobs.noCategories")}</p>}
        {options.categories.map((name, index) =>
          allCategories || index < CATEGORIES_SHOWN || query.categories.includes(name) ? (
            <CheckRow
              key={name}
              id={id(`category-${index}`)}
              label={name}
              count={options.categoryCount[name] ?? 0}
              checked={query.categories.includes(name)}
              onChange={() => change({ category: flip(query.categories, name) })}
            />
          ) : null,
        )}
        {options.categories.length > CATEGORIES_SHOWN && (
          <button
            type="button"
            aria-expanded={allCategories}
            onClick={() => setAllCategories(!allCategories)}
            className="min-h-[36px] text-sm font-medium text-primary-text hover:underline"
          >
            {allCategories ? t("home.collapse") : t("common.showMoreCount").replace("{count}", String(options.categories.length - CATEGORIES_SHOWN))}
          </button>
        )}
      </Group>

      <Group title={t("jobs.filter.budget")}>
        {budgets.map((budget) => {
          const checked = query.min === budget.min && query.max === budget.max;
          return (
            <CheckRow
              key={budget.label}
              id={id(`budget-${budget.min}`)}
              label={budget.label}
              checked={checked}
              onChange={() => change(checked ? { min: null, max: null } : { min: budget.min, max: budget.max })}
            />
          );
        })}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <NumberField label={t("jobs.fromVnd")} value={query.min} onCommit={(min) => change({ min })} />
          <NumberField label={t("jobs.toVnd")} value={query.max} onCommit={(max) => change({ max })} />
        </div>
      </Group>

      {options.modes.length > 0 && (
        <Group title={labels.workMode}>
          {options.modes.map((name) => (
            <CheckRow
              key={name}
              id={id(`mode-${name}`)}
              label={labels[name] ?? name}
              checked={query.modes.includes(name)}
              onChange={() => change({ mode: flip(query.modes, name) })}
            />
          ))}
        </Group>
      )}

      {options.levels.length > 0 && (
        <Group title={labels.level}>
          {options.levels.map((name) => (
            <CheckRow
              key={name}
              id={id(`level-${name}`)}
              label={labels[name] ?? name}
              checked={query.levels.includes(name)}
              onChange={() => change({ level: flip(query.levels, name) })}
            />
          ))}
        </Group>
      )}

      <Group title={t("jobs.filter.posted")}>
        {POSTED_OPTIONS.map((days) => (
          <CheckRow
            key={days}
            id={id(`days-${days}`)}
            label={postedLabel(days)}
            checked={query.days === days}
            onChange={() => change({ days: query.days === days ? null : days })}
          />
        ))}
      </Group>

      <Group title={t("jobs.filter.engagement")}>
        <CheckRow
          id={id("long-term")}
          label={t("jobs.longTerm")}
          checked={query.longTerm}
          onChange={() => change({ longTerm: query.longTerm ? null : 1 })}
        />
      </Group>

      <Group title={t("jobs.filter.skills")}>
        {options.skills.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("jobs.pickCategoryForSkills")}</p>
        )}
        {skills.map((name, index) => (
          <CheckRow
            key={name}
            id={id(`skill-${index}`)}
            label={name}
            checked={query.skills.includes(name)}
            onChange={() => change({ skill: flip(query.skills, name) })}
          />
        ))}
        {options.skills.length > SKILLS_SHOWN && (
          <button
            type="button"
            aria-expanded={allSkills}
            onClick={() => setAllSkills(!allSkills)}
            className="min-h-[36px] text-sm text-primary-text hover:underline"
          >
            {allSkills ? t("home.collapse") : t("jobs.moreSkills").replace("{n}", String(options.skills.length))}
          </button>
        )}
      </Group>

      <Group title={t("jobs.filter.duration")}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label={t("jobs.minHours")} value={query.minHours} onCommit={(minHours) => change({ minHours })} />
          <NumberField label={t("jobs.maxHours")} value={query.maxHours} onCommit={(maxHours) => change({ maxHours })} />
        </div>
      </Group>
    </div>
  );
}

/** Nhóm lọc thu gọn được (mặc định mở), giống sidebar Freeio. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div role="group" aria-label={title} className="py-3">
      <h3 className="text-[15px] font-semibold tracking-normal">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-10 w-full items-center justify-between gap-2 text-left hover:text-primary-text"
        >
          {title}
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
        </button>
      </h3>
      {open && <div className="pb-1">{children}</div>}
    </div>
  );
}

function CheckRow({
  id,
  label,
  count,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
      <label htmlFor={id} className="flex flex-1 cursor-pointer items-center justify-between gap-2 py-2 text-sm leading-5">
        <span className="min-w-0">{label}</span>
        {count !== undefined && <span className="shrink-0 tabular-nums text-muted-foreground">({count})</span>}
      </label>
    </div>
  );
}

/** Chỉ áp dụng khi rời ô hoặc nhấn Enter, để danh sách không nhảy theo từng chữ số. */
function NumberField({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const commit = (raw: string) => {
    const next = Math.max(0, Number(raw) || 0);
    if (next !== value) onCommit(next);
  };
  return (
    <label className="min-w-0 text-[13px] text-muted-foreground">
      {label}
      <input
        key={value}
        type="number"
        inputMode="numeric"
        min={0}
        defaultValue={value || ""}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)}
        className={cn(FIELD, "mt-1 h-10 text-sm")}
      />
    </label>
  );
}

export default Jobs;
