import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Crown, Gem, Medal, Tag } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { IconWallet } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { RecordList } from "@/components/ui/record-list";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import api from "@/api/axiosConfig";
import { formatPrice, formatVndExact } from "@/lib/currency";
import { cn } from "@/lib/utils";

interface Plan {
  id: number;
  name: string;
  price: number;
  duration: number;
  typePackage: string;
  numberPost: number;
  myPackage?: boolean;
}

// Khớp backend: thứ tự ở mục việc nổi bật (JobServiceImpl) và hạn gói khi mua (SoldPackageServiceImpl).
const FEATURED_ORDER = ["DIAMOND", "GOLD", "SILVER", "NORMAL"];
const PLAN_DAYS = 30;
const TIER_ICON: Record<string, LucideIcon> = { NORMAL: Tag, SILVER: Medal, GOLD: Crown, DIAMOND: Gem };
const TIER_TINT: Record<string, string> = {
  NORMAL: "bg-muted text-secondary-600",
  SILVER: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  GOLD: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  DIAMOND: "bg-primary-50 text-primary-text dark:bg-primary/15",
};

function readAccount(): { userId?: number; clientId?: number } {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}") ?? {};
  } catch {
    return {};
  }
}

/** Bảng giá: chỉ nêu quyền lợi backend thực thi. Giá và việc trừ ví do máy chủ quyết định. */
const Pricing = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [{ userId, clientId }] = useState(readAccount);
  const [selected, setSelected] = useState<Plan | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [plans, reloadPlans] = useBlock(
    useCallback(
      () =>
        getRows<Plan>(
          clientId
            ? `/v1/voucher-packages/all-voucher/client?clientId=${clientId}`
            : "/v1/voucher-packages/all-voucher",
        ),
      [clientId],
    ),
  );
  const [wallet, reloadWallet] = useBlock(
    useCallback(async () => {
      if (!clientId || !userId) return null;
      const res = (await api.get("/v1/payments/balance", { params: { userId } })) as { data?: { balance?: number } };
      return res.data?.balance ?? null;
    }, [clientId, userId]),
  );

  const balance = wallet.data ?? null;
  const short = selected !== null && balance !== null && balance < selected.price;

  const confirm = async () => {
    if (!selected) return;
    if (short) {
      navigate("/wallet");
      return;
    }
    try {
      await api.post("/v1/clients/soldpackages", { typePackage: selected.typePackage, clientId });
      setResult({ ok: true, text: t("pricing.subscribeSuccess") });
      reloadPlans();
      reloadWallet();
    } catch (error) {
      const response = (error as { response?: { status?: number; data?: { message?: string } } }).response;
      const reason = response?.status === 400 ? response.data?.message : undefined;
      setResult({ ok: false, text: reason || t("pricing.subscribeError") });
    }
  };

  const renderAction = (plan: Plan, highlighted: boolean) => {
    if (plan.myPackage) return <p className="font-semibold text-primary-text">{t("pricing.inUse")}</p>;
    // Gói miễn phí được cấp tự động, không bán
    if (plan.typePackage === "NORMAL") return <p className="text-sm text-muted-foreground">{t("pricing.autoFree")}</p>;
    if (clientId) {
      return (
        <Button
          variant={highlighted ? "default" : "outline"}
          className={cn(
            "w-full",
            !highlighted && "border-primary text-primary-text hover:bg-primary hover:text-primary-foreground",
          )}
          aria-label={`${t("pricing.subscribe")}: ${plan.name}`}
          onClick={() => {
            setResult(null);
            setSelected(plan);
          }}
        >
          {t("pricing.subscribe")}
        </Button>
      );
    }
    if (userId) return <p className="text-sm text-muted-foreground">{t("pricing.clientOnly")}</p>;
    return (
      <Button
        asChild
        variant={highlighted ? "default" : "outline"}
        className={cn(
          "w-full",
          !highlighted && "border-primary text-primary-text hover:bg-primary hover:text-primary-foreground",
        )}
      >
        <Link to="/login">{t("pricing.loginToBuy")}</Link>
      </Button>
    );
  };

  const faqs = [
    [t("pricing.q.pay"), t("pricing.a.pay")],
    [t("pricing.q.change"), t("pricing.a.change")],
    [t("pricing.q.expire"), t("pricing.a.expire")],
    [t("pricing.q.featured"), t("pricing.a.featured")],
  ];

  const hasActivePlan = Boolean(plans.data?.some((p) => p.myPackage));

  return (
    <div className="bg-background">
      <header className="border-b border-border bg-card">
        <nav aria-label={t("jobs.breadcrumb")} className="container pt-5 text-[13px] text-muted-foreground">
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="transition-colors hover:text-primary-text">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-foreground">
              {t("pricing")}
            </li>
          </ol>
        </nav>
        <div className="container max-w-3xl pb-10 pt-10 text-center lg:pb-12 lg:pt-14">
          <h1 className="font-display text-[30px] font-bold leading-[38px] tracking-tight text-foreground lg:text-[40px] lg:leading-[50px]">
            {t("pricing.heading")}
          </h1>
          <p className="mx-auto mt-3 max-w-[60ch] text-[16px] leading-7 text-muted-foreground">
            {t("pricing.lead").replace("{n}", String(PLAN_DAYS))}
          </p>
          {clientId && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
              {balance !== null && (
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-50 px-3.5 py-1.5 font-semibold text-primary-text dark:bg-primary/15">
                  <IconWallet size={16} className="h-4 w-4" aria-hidden="true" />
                  {t("pricing.balance").replace("{amount}", formatVndExact(balance))}
                </span>
              )}
              <Link to="/client/orders" className="font-semibold text-primary-text underline-offset-4 hover:underline">
                {t("orders.title")}
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="container py-12 lg:py-16">
        <div aria-live="polite">
          {result && (
            <p
              className={cn(
                "mb-6 rounded-xl border bg-card px-4 py-3 text-sm shadow-xs",
                result.ok ? "border-success text-success" : "border-destructive text-destructive",
              )}
            >
              {result.text}
            </p>
          )}
        </div>

        {plans.state === "loading" ? (
          <div aria-busy="true" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-96 rounded-2xl" />)}</div>
        ) : plans.state === "error" ? (
          <ErrorState onRetry={reloadPlans} />
        ) : !plans.data?.length ? (
          <EmptyState icon={<Tag className="h-6 w-6" />} title={t("pricing.none")} />
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {plans.data.map((plan, index) => {
              const Icon = TIER_ICON[plan.typePackage] ?? Tag;
              const isHighlighted = Boolean(plan.myPackage) || (!hasActivePlan && plan.typePackage === "GOLD");
              const features = [
                t("pricing.col.posts") + ": " + String(plan.numberPost),
                t("pricing.col.days") + ": " + t("pricing.days").replace("{n}", String(plan.duration)),
                t("pricing.col.featured") + ": " + t("pricing.rank").replace("{n}", String(FEATURED_ORDER.indexOf(plan.typePackage) + 1)),
              ];
              return (
                <li
                  key={plan.id}
                  className={cn(
                    "stagger-item card-lift relative flex flex-col items-center rounded-2xl border px-6 py-8 text-center transition-colors",
                    isHighlighted
                      ? "border-primary bg-primary-50/45 shadow-card-hover ring-1 ring-primary/20 dark:bg-primary/10 xl:-translate-y-2"
                      : "border-border bg-card shadow-card hover:border-primary/45",
                  )}
                  style={{ "--i": index } as React.CSSProperties}
                >
                  {plan.myPackage && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground shadow-xs">
                      {t("pricing.inUse")}
                    </span>
                  )}
                  <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", TIER_TINT[plan.typePackage] ?? "bg-primary-50 text-primary-text")}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-lg font-bold text-foreground">{plan.name}</h2>
                  <p className="mt-3 flex flex-wrap items-baseline justify-center gap-x-1.5">
                    <span className="font-display text-[32px] font-bold leading-none tracking-tight tabular-nums text-foreground">
                      {plan.price ? formatPrice(plan.price) : t("pricing.free")}
                    </span>
                    {Boolean(plan.price) && <span className="text-sm text-muted-foreground">{t("pricing.per30Days")}</span>}
                  </p>
                  <ul className="mt-6 w-full flex-1 space-y-3 border-t border-border pt-6 text-left text-[14px]">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                        <span className="text-foreground/90">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-8 flex min-h-11 w-full items-center justify-center">{renderAction(plan, isHighlighted)}</div>
                </li>
              );
            })}
          </ul>
        )}

        {plans.state === "ready" && Boolean(plans.data?.length) && (
          <section className="mt-16" aria-labelledby="plan-compare">
            <h2 id="plan-compare" className="text-[22px] font-bold leading-8 text-foreground">
              {t("pricing.compare")}
            </h2>
            <RecordList className="mt-4 rounded-2xl border border-border bg-card shadow-card">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-sunken text-[13px] text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 font-semibold">{t("pricing.col.plan")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">{t("pricing.col.price")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">{t("pricing.col.posts")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">{t("pricing.col.perPost")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">{t("pricing.col.days")}</th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">{t("pricing.col.featured")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {plans.data?.map((plan) => {
                    const Icon = TIER_ICON[plan.typePackage] ?? Tag;
                    const rank = FEATURED_ORDER.indexOf(plan.typePackage) + 1;
                    return (
                      <tr key={plan.id} className={cn("transition-colors hover:bg-primary-50/40", plan.myPackage && "bg-primary-50/60 dark:bg-primary/10")}>
                        <th scope="row" data-label={t("pricing.col.plan")} className="px-5 py-3.5 font-semibold">
                          <span className="flex items-center gap-3">
                            <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", TIER_TINT[plan.typePackage] ?? "bg-primary-50 text-primary-text")}>
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            {plan.name}
                            {plan.myPackage && (
                              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">{t("pricing.inUse")}</span>
                            )}
                          </span>
                        </th>
                        <td data-label={t("pricing.col.price")} className="px-5 py-3.5 text-right font-semibold tabular-nums">{plan.price ? formatPrice(plan.price) : t("pricing.free")}</td>
                        <td data-label={t("pricing.col.posts")} className="px-5 py-3.5 text-right tabular-nums">{plan.numberPost}</td>
                        <td data-label={t("pricing.col.perPost")} className="px-5 py-3.5 text-right tabular-nums text-muted-foreground">
                          {plan.price && plan.numberPost > 0 ? formatPrice(Math.round(plan.price / plan.numberPost)) : "—"}
                        </td>
                        <td data-label={t("pricing.col.days")} className="px-5 py-3.5 text-right tabular-nums">{t("pricing.days").replace("{n}", String(plan.duration))}</td>
                        <td data-label={t("pricing.col.featured")} className="px-5 py-3.5 text-right">{rank > 0 ? t("pricing.rank").replace("{n}", String(rank)) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </RecordList>
          </section>
        )}

        <section className="mx-auto mt-16 max-w-3xl">
          <h2 className="mb-6 text-center text-[26px] font-bold leading-9 text-foreground">{t("pricing.rules")}</h2>
          <div className="space-y-3">
            {faqs.map(([question, answer]) => (
              <details
                key={question}
                className="group rounded-xl border border-border bg-card px-5 shadow-xs transition-colors open:border-primary/35 open:bg-primary-50/40 dark:open:bg-primary/10"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 group-open:text-primary-text" aria-hidden="true" />
                </summary>
                <p className="max-w-[72ch] pb-5 text-[15px] leading-6 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <div className="flex flex-col items-start gap-5 rounded-2xl bg-ink p-8 text-white shadow-card sm:flex-row sm:items-center sm:justify-between lg:p-10">
            <div>
              <h2 className="font-display text-xl font-bold lg:text-2xl">{t("help.contact.q")}</h2>
              <p className="mt-1.5 text-sm text-ink-soft">{t("contact.lead")}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/contact">{t("contact")}</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link to="/help">{t("help.title")}</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title={t("pricing.confirmPlan").replace("{plan}", selected?.name ?? "")}
        description={
          selected && (
            <>
              <span className="block">
                {t("pricing.confirmBody")
                  .replace("{amount}", formatVndExact(selected.price))
                  .replace("{n}", String(PLAN_DAYS))}
              </span>
              {balance !== null && (
                <span className="mt-2 block font-semibold text-foreground">
                  {(short ? t("pricing.short") : t("pricing.balance")).replace("{amount}", formatVndExact(balance))}
                </span>
              )}
            </>
          )
        }
        confirmLabel={short ? t("pricing.topUp") : t("pricing.confirmPay")}
        onConfirm={confirm}
      />
    </div>
  );
};

export default Pricing;
