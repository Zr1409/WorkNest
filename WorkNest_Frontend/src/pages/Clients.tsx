import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, Search } from "lucide-react";
import api from "@/api/axiosConfig";
import clientsService, { type ActiveClient } from "@/api/clientsService";
import { Button } from "@/components/ui/button";
import { BrandDirectory } from "@/components/common/BrandDirectory";
import { DemoNotice } from "@/components/common/DemoNotice";
import { EmployerCard } from "@/components/common/EmployerCard";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { PageHero } from "@/components/common/PageHero";
import { useLanguage } from "@/contexts/LanguageContext";
import { provinceOf, type JobListItem } from "@/lib/jobSearch";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;
const FIELD =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-[15px] text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";
const SORTS = ["openings", "rating", "name"] as const;
const FILTER_KEYS = ["province", "ward", "industry", "title", "rating"] as const;

const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter(Boolean) as string[])].sort();

/** Danh sách công ty và bên thuê. Một dòng cho mỗi client: tên công ty trước, người đại diện sau. */
const Clients = () => {
  const { t, language } = useLanguage();
  const directory = useEmployerDirectory();
  const [params, setParams] = useSearchParams();
  const [clients, setClients] = useState<ActiveClient[]>([]);
  const [openJobs, setOpenJobs] = useState<Map<number, number>>(new Map());
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const brandView = params.get("view") === "brands";
  const sort = SORTS.find((key) => key === params.get("sort")) ?? "openings";

  useEffect(() => {
    let active = true;
    setLoad("loading");
    clientsService
      .getActiveClients()
      .then((res) => {
        if (!active) return;
        setClients(res.data || []);
        setLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error loading clients:", error);
        if (active) setLoad("error");
      });
    // Số việc đang mở đếm từ danh sách việc công khai (jobsCount của API gồm cả tin đã đóng)
    api
      .get("/v1/jobs?freelancerId=0")
      .then((res: { data?: unknown }) => {
        if (!active || !Array.isArray(res.data)) return;
        const count = new Map<number, number>();
        (res.data as JobListItem[]).forEach((job) => {
          if (job.client && (job.remainingTimeInHours ?? 1) > 0) count.set(job.client.id, (count.get(job.client.id) ?? 0) + 1);
        });
        setOpenJobs(count);
      })
      .catch((error: unknown) => console.error("Error loading job counts:", error));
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
      province: unique(clients.map((c) => provinceOf(c.province))),
      ward: unique(clients.map((c) => c.ward)),
      industry: unique(clients.flatMap((c) => c.companies?.map((company) => company.industry) ?? [])),
      title: unique(clients.map((c) => c.title)),
    }),
    [clients],
  );

  const results = useMemo(() => {
    const term = (params.get("keyword") || "").normalize("NFC").toLowerCase().trim();
    const province = params.get("province");
    const ward = params.get("ward");
    const industry = params.get("industry");
    const title = params.get("title");
    const rating = Number(params.get("rating")) || 0;

    return clients
      .filter((c) => {
        const text = [c.firstName, c.lastName, `${c.lastName} ${c.firstName}`];
        c.companies?.forEach((company) => text.push(company.companyName, company.industry));
        if (term && !text.some((value) => value?.normalize("NFC").toLowerCase().includes(term))) return false;
        if (province && provinceOf(c.province) !== province) return false;
        if (ward && c.ward !== ward) return false;
        if (industry && !c.companies?.some((company) => company.industry === industry)) return false;
        if (title && c.title !== title) return false;
        return !rating || (c.averageRating || 0) >= rating;
      })
      .sort((a, b) => {
        const byOpen = (openJobs.get(b.clientId) ?? 0) - (openJobs.get(a.clientId) ?? 0);
        if (sort === "rating") return (b.averageRating || 0) - (a.averageRating || 0) || byOpen;
        if (sort === "name") return (a.companies?.[0]?.companyName || a.lastName || "").localeCompare(b.companies?.[0]?.companyName || b.lastName || "", "vi");
        return byOpen;
      });
  }, [clients, openJobs, params, sort]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), totalPages);
  const filterCount = FILTER_KEYS.filter((key) => params.get(key)).length;

  const keyword = params.get("keyword") || "";
  const tab = (brands: boolean) => {
    const next = new URLSearchParams();
    if (brands) next.set("view", "brands");
    if (keyword) next.set("keyword", keyword);
    return `/companies${next.size ? `?${next}` : ""}`;
  };
  const tabs = [
    { brands: false, label: t("employers.tabClients"), total: load === "ready" ? clients.length : null },
    { brands: true, label: t("employers.tabBrands"), total: directory.status === "ready" ? directory.brands.length : null },
  ];
  const clear = () => setParams(brandView ? { view: "brands" } : {});

  const selects = [
    { key: "province", label: t("clients.filterProvince"), all: t("clients.allProvinces"), values: options.province },
    { key: "industry", label: t("clients.filterIndustry"), all: t("clients.allIndustries"), values: options.industry },
    { key: "ward", label: t("clients.filterDistrict"), all: t("clients.allDistricts"), values: options.ward },
    { key: "title", label: t("clients.filterTitle"), all: t("clients.allTitles"), values: options.title },
  ];

  return (
    <div className="bg-background">
      <PageHero compact photo="companies" crumb={t("nav.clients")} title={t("nav.clients")} lead={t("employers.lead")}>
          <form
            role="search"
            // key: ô nhập theo lại URL khi bấm quay lại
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
              aria-label={t(brandView ? "brands.search" : "clients.searchPlaceholder")}
              placeholder={t(brandView ? "brands.search" : "clients.searchPlaceholder")}
              className={cn(FIELD, "flex-[1_1_260px]")}
            />
            <Button type="submit" className="h-11 flex-1 px-7 sm:flex-none">
              {t("Search")}
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-expanded={showFilters}
              aria-controls="company-filters"
              onClick={() => setShowFilters(!showFilters)}
              className={cn("h-11 gap-2 text-foreground lg:hidden", brandView && "hidden")}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {t("jobs.filters")}
              {filterCount > 0 && ` (${filterCount})`}
            </Button>
          </form>
      </PageHero>

      <nav aria-label={t("employers.views")} className="border-b border-border bg-card">
        <ul className="container flex overflow-x-auto [scrollbar-width:none]">
          {tabs.map(({ brands, label, total }) => (
            <li key={label} className="shrink-0">
              <Link
                to={tab(brands)}
                aria-current={brands === brandView ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 items-center gap-1.5 px-2.5 text-[13px] font-semibold transition-colors after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-t-sm after:bg-primary after:transition-transform after:duration-base sm:gap-2 sm:px-4 sm:text-[15px]",
                  brands === brandView ? "text-primary-text after:scale-x-100" : "text-foreground/75 after:scale-x-0 hover:text-foreground",
                )}
              >
                {label}
                {total !== null && <span className="rounded-full bg-muted px-2 text-caption tabular-nums text-foreground">{total}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!brandView && (
      <div className={cn("border-b border-border bg-card lg:block", showFilters ? "block" : "hidden")}>
        <div className="container py-3">
          <div
            id="company-filters"
            className={cn("grid-cols-1 gap-2 sm:grid-cols-2 lg:grid lg:grid-cols-5", showFilters ? "grid" : "hidden")}
          >
            {selects.map(({ key, label, all, values }) => (
              <select
                key={key}
                aria-label={label}
                value={params.get(key) || ""}
                onChange={(e) => set(key, e.target.value)}
                disabled={values.length === 0}
                className={cn(FIELD, "text-sm disabled:opacity-50")}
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
              aria-label={t("clients.filterRating")}
              value={params.get("rating") || ""}
              onChange={(e) => set("rating", e.target.value)}
              className={cn(FIELD, "text-sm")}
            >
              <option value="">{t("clients.allRatings")}</option>
              {[4, 3, 2, 1].map((stars) => (
                <option key={stars} value={stars}>
                  {t("clients.fromStars").replace("{count}", String(stars))}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      )}

      <div className="container py-8">
        {brandView ? (
          <BrandDirectory
            keyword={keyword}
            sector={params.get("sector") || ""}
            onSector={(value) => set("sector", value)}
            onClear={clear}
          />
        ) : (
        <>
        <div className="mb-4 flex min-h-[44px] flex-wrap items-center justify-between gap-2">
          <h2 aria-live="polite" className="text-lg font-semibold tabular-nums">
            {load === "ready" ? t("companies.count").replace("{n}", String(results.length)) : t("nav.clients")}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {(filterCount > 0 || keyword) && (
              <button type="button" onClick={clear} className="min-h-11 text-sm text-primary-text hover:underline">
                {t("common.clearFilter")}
              </button>
            )}
            <select
              aria-label={t("employers.sort")}
              value={sort}
              onChange={(e) => set("sort", e.target.value === "openings" ? "" : e.target.value)}
              className="h-11 rounded-md border border-input bg-card px-3 text-base sm:text-sm"
            >
              {SORTS.map((key) => (
                <option key={key} value={key}>
                  {t(`employers.sort.${key}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {load === "loading" ? (
          <div aria-busy="true" className="divide-y divide-border rounded-lg border border-border bg-card">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex animate-pulse gap-4 p-5">
                <div className="h-16 w-16 rounded-md bg-muted" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 w-1/2 rounded bg-muted" />
                  <div className="h-3 w-1/3 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : load === "error" ? (
          <ErrorState onRetry={() => setReloadKey((key) => key + 1)} />
        ) : results.length === 0 ? (
          <EmptyState photo="companies"
            icon={<Search className="h-6 w-6" />}
            title={t("clients.emptyTitle")}
            description={t("clients.emptyDesc")}
            action={
              <Button variant="outline" onClick={() => setParams({})}>
                {t("common.clearFilter")}
              </Button>
            }
          />
        ) : (
          <>
            {results.some((c) => directory.sampleCompany(c.companies?.[0]?.companyImage)) && <DemoNotice className="mb-4" />}
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 xl:grid-cols-3">
              {results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((client) => (
                <li key={client.clientId} className="min-w-0">
                  <EmployerCard client={client} open={openJobs.get(client.clientId) ?? 0} />
                </li>
              ))}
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
        </>
        )}
      </div>
    </div>
  );
};

export default Clients;
