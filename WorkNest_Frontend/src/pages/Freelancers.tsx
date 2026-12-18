import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { IconLocation, IconProfile } from "@/components/icons";
import { RatingStars } from "@/components/common/RatingStars";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { PageHero } from "@/components/common/PageHero";
import { DemoNotice } from "@/components/common/DemoNotice";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatPrice } from "@/lib/currency";
import { provinceOf } from "@/lib/jobSearch";
import { fetchFreelancers } from "@/services/freelancerFetch";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;
const FIELD =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-[15px] text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";
const FILTER_KEYS = ["skill", "province", "title", "rating", "min", "max"] as const;

interface Freelancer {
  id: number;
  name: string;
  title?: string;
  avatar?: string;
  rating?: number;
  province?: string | null;
  skills?: string[];
  hourlyRate?: number;
  status?: string;
}

const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter(Boolean) as string[])].sort();

/** Danh sách người làm: một dòng mỗi người, giá theo giờ thành cột thẳng hàng như cột tiền của danh sách việc. */
const Freelancers = () => {
  const { t, language } = useLanguage();
  const { samplePerson } = useEmployerDirectory();
  const [params, setParams] = useSearchParams();
  const [people, setPeople] = useState<Freelancer[]>([]);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    let active = true;
    setLoad("loading");
    fetchFreelancers()
      .then((res: { data?: unknown }) => {
        if (!active) return;
        if (!Array.isArray(res.data)) throw new Error("Unexpected freelancers response");
        setPeople((res.data as Freelancer[]).filter((item) => item.status === "Hoạt động"));
        setLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error loading freelancers:", error);
        if (active) setLoad("error");
      });
    return () => {
      active = false;
    };
  }, [language, reloadKey]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: key !== "page" });
  };

  const options = useMemo(
    () => ({
      skill: unique(people.flatMap((item) => item.skills ?? [])),
      province: unique(people.map((item) => provinceOf(item.province))),
      title: unique(people.map((item) => item.title)),
    }),
    [people],
  );

  const results = useMemo(() => {
    const term = (params.get("keyword") || "").normalize("NFC").toLowerCase().trim();
    const skill = params.get("skill");
    const province = params.get("province");
    const title = params.get("title");
    const rating = Number(params.get("rating")) || 0;
    const min = Number(params.get("min")) || 0;
    const max = Number(params.get("max")) || Infinity;

    const list = people.filter((item) => {
      const text = [item.name, item.title, ...(item.skills ?? [])];
      if (term && !text.some((value) => value?.normalize("NFC").toLowerCase().includes(term))) return false;
      if (skill && !item.skills?.includes(skill)) return false;
      if (province && provinceOf(item.province) !== province) return false;
      if (title && item.title !== title) return false;
      if (rating && (item.rating ?? 0) < rating) return false;
      const rate = item.hourlyRate ?? 0;
      return rate >= min && rate <= max;
    });

    const sort = params.get("sort");
    if (sort === "rate-asc") list.sort((a, b) => (a.hourlyRate ?? 0) - (b.hourlyRate ?? 0));
    else if (sort === "rate-desc") list.sort((a, b) => (b.hourlyRate ?? 0) - (a.hourlyRate ?? 0));
    else list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return list;
  }, [people, params]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), totalPages);
  const filterCount = FILTER_KEYS.filter((key) => params.get(key)).length;
  const listView = params.get("view") === "list";

  const selects = [
    { key: "skill", label: t("freelancers.skill"), all: t("freelancers.allSkills"), values: options.skill },
    { key: "province", label: t("freelancers.province"), all: t("freelancers.allProvinces"), values: options.province },
    { key: "title", label: t("freelancers.title"), all: t("freelancers.allTitles"), values: options.title },
  ];

  return (
    <div className="bg-background">
      <PageHero compact photo="freelancers" photoPosition="60% 12%" crumb={t("freelancers")} title={t("SearchFreelancer")}>
          <form
            role="search"
            key={params.get("keyword") || ""}
            onSubmit={(event) => {
              event.preventDefault();
              set("keyword", String(new FormData(event.currentTarget).get("keyword") || "").trim());
            }}
            className="mt-6 flex flex-wrap gap-2 rounded-xl bg-card p-2 text-foreground"
          >
            <input
              name="keyword"
              type="search"
              defaultValue={params.get("keyword") || ""}
              aria-label={t("freelancers.searchLabel")}
              placeholder={t("freelancers.searchPlaceholder")}
              className={cn(FIELD, "flex-[1_1_260px]")}
            />
            <Button type="submit" className="h-11 flex-1 px-7 sm:flex-none">
              {t("Search")}
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-expanded={showFilters}
              aria-controls="people-filters"
              onClick={() => setShowFilters(!showFilters)}
              className="h-11 gap-2 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {t("jobs.filters")}
              {filterCount > 0 && ` (${filterCount})`}
            </Button>
          </form>
      </PageHero>

      <div className={cn("border-b border-border bg-card lg:block", showFilters ? "block" : "hidden")}>
        <div className="container py-3">
          <div
            id="people-filters"
            className={cn("grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center", showFilters ? "grid" : "hidden")}
          >
            {selects.map(({ key, label, all, values }) => (
              <select
                key={key}
                aria-label={label}
                value={params.get(key) || ""}
                onChange={(e) => set(key, e.target.value)}
                className={cn(FIELD, "h-10 text-sm font-medium lg:w-auto lg:min-w-[150px] lg:max-w-[220px]")}
              >
                <option value="">{all}</option>
                {values.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            ))}
            <select
              aria-label={t("freelancers.minRating")}
              value={params.get("rating") || ""}
              onChange={(e) => set("rating", e.target.value)}
              className={cn(FIELD, "h-10 text-sm font-medium lg:w-auto lg:min-w-[150px]")}
            >
              <option value="">{t("freelancers.anyRating")}</option>
              {["4.5", "4", "3"].map((value) => (
                <option key={value} value={value}>
                  {t("freelancers.ratingFrom").replace("{value}", value)}
                </option>
              ))}
            </select>
            {(["min", "max"] as const).map((key) => (
              <input
                key={`${key}-${params.get(key) || ""}`}
                type="number"
                min={0}
                inputMode="numeric"
                defaultValue={params.get(key) || ""}
                aria-label={key === "min" ? t("freelancers.priceFrom") : t("freelancers.priceTo")}
                placeholder={key === "min" ? t("freelancers.priceFrom") : t("freelancers.priceTo")}
                onBlur={(e) => e.currentTarget.value !== (params.get(key) || "") && set(key, e.currentTarget.value)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className={cn(FIELD, "h-10 text-sm lg:w-36")}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="container py-8">
        <div className="mb-4 flex min-h-[44px] flex-wrap items-center justify-between gap-2">
          <h2 aria-live="polite" className="text-lg font-semibold tabular-nums">
            {load === "ready" ? t("people.count").replace("{n}", String(results.length)) : t("freelancers")}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {(filterCount > 0 || params.get("keyword")) && (
              <button type="button" onClick={() => setParams({})} className="text-sm text-primary-text hover:underline">
                {t("common.clearFilter")}
              </button>
            )}
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5" role="group">
              {([["", LayoutGrid, "people.viewGrid"], ["list", List, "people.viewList"]] as const).map(([value, Icon, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={(params.get("view") || "") === value}
                  aria-label={t(label)}
                  title={t(label)}
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    if (value) next.set("view", value);
                    else next.delete("view");
                    setParams(next, { replace: true });
                  }}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-md transition-colors",
                    (params.get("view") || "") === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              ))}
            </div>
            <select
              aria-label={t("jobs.sort")}
              value={params.get("sort") || ""}
              onChange={(e) => set("sort", e.target.value)}
              className={cn(FIELD, "h-10 w-auto text-sm")}
            >
              <option value="">{t("people.sortRating")}</option>
              <option value="rate-asc">{t("people.sortRateAsc")}</option>
              <option value="rate-desc">{t("people.sortRateDesc")}</option>
            </select>
          </div>
        </div>

        {load === "loading" ? (
          <div aria-busy="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="skeleton h-72 rounded-2xl" />)}</div>
        ) : load === "error" ? (
          <ErrorState title={t("freelancers.empty.loadError")} onRetry={() => setReloadKey((key) => key + 1)} />
        ) : results.length === 0 ? (
          <EmptyState photo="freelancers"
            icon={<IconProfile size={24} className="h-6 w-6" />}
            title={t("freelancers.empty.notFound")}
            description={t("freelancers.notFoundDesc")}
            action={
              <Button variant="outline" onClick={() => setParams({})}>
                {t("common.clearFilter")}
              </Button>
            }
          />
        ) : (
          <>
            {results.some((person) => samplePerson(person.avatar)) && <DemoNotice messageKey="demo.profile" className="mb-4" />}
            <ul
              className={cn(
                "grid grid-cols-[minmax(0,1fr)] gap-5",
                listView ? "" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
              )}
            >
              {results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((person, index) => {
                const rate = person.hourlyRate
                  ? `${formatPrice(person.hourlyRate, { compact: true })}${t("common.perHour")}`
                  : t("common.negotiable");
                const skills = person.skills ?? [];
                return (
                  <li key={person.id} className="stagger-item min-w-0" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
                    <Link
                      to={`/freelancers/${person.id}`}
                      data-tilt={listView ? undefined : true}
                      className={cn(
                        "card-lift group flex h-full rounded-2xl border border-border bg-card shadow-card hover:border-primary/45 hover:shadow-card-hover",
                        !listView && "tilt-card",
                        listView ? "flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6" : "flex-col items-center p-6 text-center",
                      )}
                    >
                      <CompanyLogo
                        fit="cover"
                        src={person.avatar}
                        name={person.name}
                        className={cn(
                          "shrink-0 rounded-full bg-card ring-4 ring-primary-50 transition-[transform,box-shadow] duration-card ease-spring group-hover:ring-primary-100 motion-safe:group-hover:scale-105",
                          listView ? "h-16 w-16" : "h-24 w-24 text-2xl",
                        )}
                      />
                      <div className={cn("min-w-0", listView ? "flex-1" : "mt-4 w-full")}>
                        <h3 className="break-words text-h4 group-hover:text-primary-text">{person.name}</h3>
                        {person.title && <p className="mt-0.5 truncate text-sm text-muted-foreground">{person.title}</p>}
                        <div className={cn("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground", !listView && "justify-center")}>
                          {person.rating ? <RatingStars rating={person.rating} /> : <span>{t("common.noReviews")}</span>}
                          {listView && person.province && (
                            <span className="inline-flex items-center gap-1">
                              <IconLocation size={15} className="h-3.5 w-3.5 text-foreground/75" aria-hidden="true" />
                              {provinceOf(person.province)}
                            </span>
                          )}
                        </div>
                        {skills.length > 0 && (
                          <ul className={cn("mt-3 flex flex-wrap gap-1.5", !listView && "justify-center")}>
                            {skills.slice(0, 4).map((skill) => (
                              <li key={skill} className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-text transition-colors duration-micro group-hover:bg-primary-100">
                                {skill}
                              </li>
                            ))}
                            {skills.length > 4 && (
                              <li className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">+{skills.length - 4}</li>
                            )}
                          </ul>
                        )}
                      </div>
                      {listView ? (
                        <div className="flex shrink-0 items-center justify-between gap-3 tabular-nums sm:flex-col sm:items-end">
                          <span className="text-[15px] font-bold text-primary-text">{rate}</span>
                          <span className="inline-flex min-h-9 items-center rounded-lg border border-primary/40 bg-card px-3 text-sm font-semibold text-primary-text transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                            {t("freelancerCard.viewProfile")}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-auto w-full pt-5">
                          <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-left text-[13px]">
                            <div className="min-w-0">
                              <dt className="font-semibold text-foreground">{t("companies.address")}</dt>
                              <dd className="truncate text-muted-foreground">{person.province ? provinceOf(person.province) : "—"}</dd>
                            </div>
                            <div className="min-w-0">
                              <dt className="font-semibold text-foreground">{t("fDetail.hourlyRate")}</dt>
                              <dd className="truncate font-semibold tabular-nums text-primary-text">{rate}</dd>
                            </div>
                          </dl>
                          <span className="mt-4 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary-50 text-sm font-semibold text-primary-text transition-colors duration-button group-hover:bg-primary group-hover:text-primary-foreground dark:bg-primary/15">
                            {t("freelancerCard.viewProfile")}
                            <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-button ease-out-expo motion-safe:group-hover:translate-x-1" />
                          </span>
                        </div>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {totalPages > 1 && (
              <Pagination
                className="pt-6"
                currentPage={page}
                totalPages={totalPages}
                onPageChange={(next) => {
                  set("page", String(next));
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Freelancers;
