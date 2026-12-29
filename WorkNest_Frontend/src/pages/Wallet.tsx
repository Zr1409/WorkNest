import { AnimatedCounter } from "@/components/common/AnimatedCounter";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, Download, Lock, Printer, ReceiptText, RefreshCw } from "lucide-react";
import { IconEye, IconSecurity, IconWallet } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import api from "@/api/axiosConfig";
import { formatDateTime, formatVndExact } from "@/lib/currency";
import {
  DEPOSIT,
  MAX_TOPUP,
  MIN_TOPUP,
  NO_FILTER,
  WITHDRAW,
  filterLedger,
  isValidTopUp,
  type Transaction,
} from "@/lib/walletLedger";
import { cn } from "@/lib/utils";

interface Summary {
  balance: number;
  latestDeposit: number; // tổng đã nạp thành công, tên trường cũ của backend
  todaySpending: number; // tổng đã chi thành công, tên trường cũ của backend
}

const PRESETS = [50_000, 100_000, 200_000, 500_000, 1_000_000];
const PAGE_SIZE = 10;
const FILTER_LABEL = "flex min-w-0 flex-col gap-1.5 text-[13px]";
const FIELD = "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";

function readUserId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.userId;
  } catch {
    return undefined;
  }
}

/** Ví: số dư và sổ giao dịch đọc từ máy chủ. Lỗi tải không được hiện thành 0 ₫. */
const Wallet = () => {
  const navigate = useNavigate();
  const [userId] = useState(readUserId);

  useEffect(() => {
    if (!userId) navigate("/login", { replace: true });
  }, [userId, navigate]);

  return userId ? <WalletPage userId={userId} /> : null;
};

function WalletPage({ userId }: { userId: number }) {
  const { t } = useLanguage();
  const [summary, reloadSummary] = useBlock(
    useCallback(async () => {
      const res = (await api.get("/v1/payments/balance", { params: { userId } })) as { data?: Summary };
      if (!res.data) throw new Error("Empty balance response");
      return res.data;
    }, [userId]),
  );
  const [ledger, reloadLedger] = useBlock(
    useCallback(() => getRows<Transaction>(`/v1/transactions?userId=${userId}`), [userId]),
  );

  const amounts = [
    [t("wallet.available"), summary.data?.balance],
    [t("wallet.totalDeposited"), summary.data?.latestDeposit],
    [t("wallet.totalSpent"), summary.data?.todaySpending],
  ] as const;

  return (
    <div className="bg-background">
      <header className="container pt-6 lg:pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
          <h1 className="text-title lg:text-[1.75rem] lg:leading-9">{t("wallet.title")}</h1>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              reloadSummary();
              reloadLedger();
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("wallet.refreshBalance")}
          </Button>
        </div>

        {summary.state === "error" ? (
          <p role="alert" className="mt-5 flex flex-wrap gap-x-3 rounded-xl border border-destructive/30 bg-destructive-50 px-4 py-3 text-sm text-destructive">
            {t("wallet.balanceError")}
            <button type="button" onClick={reloadSummary} className="font-semibold underline underline-offset-4">
              {t("common.retry")}
            </button>
          </p>
        ) : (
          <dl aria-busy={summary.state === "loading"} className="mt-6 grid gap-4 sm:grid-cols-3">
            {amounts.map(([label, value], index) => {
              const Icon = [IconWallet, ArrowDownLeft, ArrowUpRight][index];
              return (
                <div
                  key={label}
                  className="card-lift flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
                >
                  <div className="min-w-0">
                    <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                    <dd className={cn("mt-2 truncate font-display text-[26px] font-bold leading-9 tracking-tight tabular-nums", index === 0 && "text-primary-text")}>
                      <AnimatedCounter value={summary.state === "ready" ? value : null} loading={summary.state === "loading"} format="vnd" />
                    </dd>
                  </div>
                  <span
                    className={cn(
                      "flex h-14 w-14 shrink-0 items-center justify-center rounded-full",
                      index === 1 ? "bg-success-50 text-success dark:bg-success/15" : "bg-primary-50 text-primary-text dark:bg-primary/15",
                    )}
                  >
                    <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                </div>
              );
            })}
          </dl>
        )}
      </header>

        <div className="container grid gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:py-8">
          <div className="lg:order-2">
            <TopUp currentBalance={summary.state === "ready" ? summary.data?.balance : undefined} />
          </div>
          <section className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-6 lg:order-1">
            {ledger.state === "loading" ? (
              <ul aria-busy="true" className="divide-y divide-border rounded-xl border border-border">
                {Array.from({ length: 6 }, (_, index) => (
                  <li key={index} className="flex items-center gap-4 px-4 py-4 sm:px-5">
                    <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-muted" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3.5 w-1/2 animate-pulse rounded bg-muted" />
                      <span className="block h-3 w-1/3 animate-pulse rounded bg-muted" />
                    </span>
                    <span className="h-4 w-24 animate-pulse rounded bg-muted" />
                  </li>
                ))}
              </ul>
            ) : ledger.state === "error" ? (
              <ErrorState onRetry={reloadLedger} />
            ) : (
              <Ledger rows={ledger.data ?? []} />
            )}
          </section>
        </div>
      </div>
      );
}

interface PaymentMethod {
  code: string;
  name: string;
  enabled: boolean;
  minAmount: number;
  maxAmount: number;
}

function MethodMark({ code }: { code: string }) {
  if (code === "VNPAY") {
    return <img src="/assets/worknest/payment/vnpay.svg" alt="" width={64} height={22} className="h-6 w-16 shrink-0 rounded object-contain" />;
  }
  return (
    <span aria-hidden="true" className="flex h-6 w-16 shrink-0 items-center justify-center rounded bg-[hsl(var(--momo-mark))] text-[11px] font-bold tracking-wide text-white">
      MoMo
    </span>
  );
}

function TopUp({ currentBalance }: { currentBalance?: number }) {
  const { t } = useLanguage();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState("VNPAY");
  const [confirming, confirm] = useState(false);
  const submitting = useRef(false);
  const [options, retry] = useBlock(useCallback(async () => {
    const result = await api.get("/v1/payments/methods") as { data?: PaymentMethod[] };
    if (!Array.isArray(result.data)) throw new Error("Invalid methods");
    return result.data;
  }, []));
  if (options.state === "loading") return <div aria-busy className="skeleton h-72 rounded-xl" />;
  if (options.state === "error") return <ErrorState onRetry={retry} />;
  const methods = options.data ?? [];
  const selected = methods.find(m => m.code === method && m.enabled) ?? methods.find(m => m.enabled) ?? methods[0];
  if (!selected) return <Button variant="outline" onClick={retry}>{t("wallet.noMethods")} · {t("common.retry")}</Button>;
  const min = Math.max(MIN_TOPUP, Number(selected.minAmount) || MIN_TOPUP);
  const max = Math.min(MAX_TOPUP, Number(selected.maxAmount) || MAX_TOPUP);
  const numericAmount = Number(value) || 0;
  const inRange = (amount: number) => isValidTopUp(amount) && amount >= min && amount <= max;
  const isMoMo = selected.code === "MOMO";
  const range = t("wallet.range").replace("{min}", formatVndExact(min)).replace("{max}", formatVndExact(max));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(value);
    if (!inRange(amount)) {
      setError(range);
      return;
    }
    setError("");
    if (!selected.enabled || submitting.current) return;
    if (isMoMo) return confirm(true);
    await pay(amount);
  };

  const pay = async (amount: number) => {
    if (!selected.enabled || submitting.current || !inRange(amount)) return;
    submitting.current = true;
    confirm(false);
    setBusy(true);
    try {
      // Máy chủ tạo giao dịch PENDING và trả URL cổng đã ký; số tiền do máy chủ ghi lại
      const res = (isMoMo
        ? await api.post("/v1/payments/momo", null, { params: { amount } })
        : await api.get("/v1/payments/vnpay", { params: { amount } })) as { data?: { url?: string; deeplink?: string } };
      if (!res.data?.url) throw new Error("Missing payment URL");
      const url = new URL(res.data.url);
      if (url.protocol !== "https:") throw new Error("Invalid payment URL");
      const deep = res.data.deeplink;
      if (isMoMo && deep?.startsWith("momo://") && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        window.location.assign(deep);
        window.setTimeout(() => {
          if (!document.hidden) window.location.assign(url.href);
          else { submitting.current = false; setBusy(false); }
        }, 1800);
      } else window.location.assign(url.href);
    } catch {
      submitting.current = false;
      setError(t(isMoMo ? "wallet.momoInitError" : "wallet.vnpayInitError"));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <h2 className="text-[20px] font-bold leading-7 text-foreground">{t("wallet.tabDeposit")}</h2>
      <label htmlFor="topup-amount" className="mt-4 block text-sm font-medium text-foreground">
        {t("wallet.amountLabel")}
      </label>
      <div className="relative mt-1.5 flex items-center">
        <input
          id="topup-amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={busy}
          value={value ? Number(value).toLocaleString("vi-VN") : ""}
          onChange={event => {
            const digits = event.target.value.replace(/[.\s₫]/g, "");
            if (/^\d{0,9}$/.test(digits)) {
              setValue(digits);
              setError("");
            }
          }}
          aria-invalid={!!error}
          aria-describedby="topup-help"
          placeholder={t("wallet.amountPlaceholder")}
          className={cn(FIELD, "pr-10 tabular-nums")}
        />
        <span className="pointer-events-none absolute right-3.5 text-sm font-semibold text-muted-foreground">₫</span>
      </div>
      <p id="topup-help" role={error ? "alert" : undefined} className={cn("mt-1.5 text-[13px]", error ? "text-destructive" : "text-muted-foreground")}>
        {error || range}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {PRESETS.map((amount) => (
          <button
            key={amount}
            type="button"
            aria-pressed={value === String(amount)}
            disabled={busy || !inRange(amount)}
            onClick={() => { setValue(String(amount)); setError(""); }}
            className={cn(
              "h-11 rounded-md border text-sm tabular-nums transition-colors last:col-span-2",
              value === String(amount)
                ? "border-primary bg-primary-50 font-semibold text-primary-text dark:bg-primary/15"
                : "border-input bg-card hover:border-border-strong",
            )}
          >
            {formatVndExact(amount)}
          </button>
        ))}
      </div>

      <fieldset className="mt-4">
        <legend className="mb-1.5 text-sm font-medium text-foreground">{t("wallet.method")}</legend>
        <div className="space-y-2">
          {methods.map((m) => {
            const active = m.enabled && selected.code === m.code;
            return (
              <label
                key={m.code}
                className={cn(
                  "flex min-h-14 items-center gap-3 rounded-xl border p-3 transition-colors",
                  m.enabled ? "cursor-pointer" : "cursor-not-allowed opacity-60",
                  active ? "border-primary bg-primary-50/50 dark:bg-primary/10" : "border-border hover:border-border-strong",
                )}
              >
                <input
                  type="radio"
                  name="topup-method"
                  value={m.code}
                  aria-label={m.name}
                  checked={active}
                  disabled={busy || !m.enabled}
                  onChange={() => {
                    setMethod(m.code);
                    setError("");
                  }}
                  className="h-4 w-4 shrink-0 accent-primary"
                />
                <MethodMark code={m.code} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">{m.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {!m.enabled
                      ? t("wallet.methodOff")
                      : m.code === "MOMO"
                        ? `${t("wallet.methodMomoDesc")} · ${t("wallet.methodLimit").replace("{max}", formatVndExact(m.maxAmount))}`
                        : t("wallet.methodVnpayDesc")}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {currentBalance !== undefined && inRange(numericAmount) && (
        <div className="mt-4 space-y-1.5 rounded-xl bg-surface-sunken p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{t("wallet.amountLabel")}</span>
            <span className="font-semibold tabular-nums text-foreground">{formatVndExact(numericAmount)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-1.5">
            <span className="text-muted-foreground">{t("wallet.available")}</span>
            <span className="font-bold tabular-nums text-nest-text">{formatVndExact(currentBalance + numericAmount)}</span>
          </div>
        </div>
      )}

      <Dialog open={confirming} onOpenChange={confirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("wallet.confirmTopUp")}</DialogTitle>
            <DialogDescription>{selected.name} · {formatVndExact(numericAmount)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => confirm(false)}>{t("common.cancel")}</Button>
            <Button type="button" disabled={busy} onClick={() => pay(numericAmount)}>{t("common.confirm")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Button type="submit" disabled={!selected.enabled || busy} className="mt-4 w-full" loading={busy} leftIcon={<Lock className="h-4 w-4" />}>
        {t(isMoMo ? "wallet.continueMomo" : "wallet.continueVnpay")}
      </Button>
      <p className="mt-3 flex items-start gap-2 text-[13px] leading-5 text-muted-foreground">
        <IconSecurity size={18} className="mt-0.5 h-[18px] w-[18px] shrink-0 text-success" aria-hidden="true" />
        <span>{t("wallet.gatewayNote").replace("{gateway}", selected.name)}</span>
      </p>
    </form>
  );
}

                function Ledger({rows}: {rows: Transaction[] }) {
  const {t} = useLanguage();
                const [filter, setFilter] = useState(NO_FILTER);
                const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
                const [exportError, setExportError] = useState(false);

                const shown = filterLedger(rows, filter);
                const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
                const current = Math.min(page, pages);

                const set = (change: Partial<typeof NO_FILTER>) => {
                  setFilter((previous) => ({ ...previous, ...change }));
                  setPage(1);
  };

  const typeLabel = (activity: string) =>
                  activity === DEPOSIT ? t("status.DEPOSIT") : activity === WITHDRAW ? t("status.WITHDRAW") : activity;
  const statusLabel = (status: string) =>
                  status === "SUCCESS"
                  ? t("wallet.statusSuccess")
                  : status === "PENDING"
                  ? t("wallet.statusPending")
                  : t("wallet.statusFailed");

  const exportRows = async () => {
                    setExportError(false);
                  try {
      // Thư viện Excel nặng, chỉ tải khi người dùng bấm xuất
      const [{ default: ExcelJS }, {saveAs}] = await Promise.all([import("exceljs"), import("file-saver")]);
                  const book = new ExcelJS.Workbook();
                  const sheet = book.addWorksheet(t("wallet.sheetName"));
                  sheet.columns = [
                  {header: "ID", key: "id", width: 10 },
                  {header: t("wallet.colTime"), key: "time", width: 22 },
                  {header: t("wallet.colType"), key: "type", width: 18 },
                  {header: t("wallet.colDescription"), key: "description", width: 40 },
                  {header: t("wallet.colAmount"), key: "money", width: 18 },
                  {header: t("wallet.colStatus"), key: "status", width: 18 },
                  ];
      shown.forEach((row) =>
                  sheet.addRow({
                    id: row.id,
                  time: formatDateTime(row.createdAt),
                  type: typeLabel(row.activity),
                  description: row.description,
                  money: row.money,
                  status: statusLabel(row.status),
        }),
                  );
                  sheet.getRow(1).font = {bold: true };
                  saveAs(new Blob([await book.xlsx.writeBuffer()]), "WorkNest_giao_dich.xlsx");
    } catch (cause) {
                    console.error("Export failed:", cause);
                  setExportError(true);
    }
  };

                  return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-[22px] font-bold leading-8">{t("wallet.log")}</h2>
                      {shown.length > 0 && (
                        <Button variant="outline" onClick={exportRows}>
                          <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                          {t("wallet.exportExcel")}
                        </Button>
                      )}
                    </div>
                    {exportError && (
                      <p role="alert" className="mt-2 text-sm text-destructive">
                        {t("wallet.exportError")}
                      </p>
                    )}

                    {rows.length === 0 ? (
                      <EmptyState photo="finance" className="mt-4" icon={<ReceiptText className="h-6 w-6" />} title={t("wallet.noActivity")} />
                    ) : (
                      <>
                        <div className="mt-4 grid grid-cols-1 items-end gap-x-3 gap-y-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 min-[1152px]:grid-cols-3">
                          <label className={FILTER_LABEL}>
                            {t("wallet.colDescription")}
                            <input type="search" className={FIELD} value={filter.term} onChange={(e) => set({ term: e.target.value })} />
                          </label>
                          <label className={FILTER_LABEL}>
                            {t("wallet.colType")}
                            <select className={FIELD} value={filter.type} onChange={(e) => set({ type: e.target.value })}>
                              <option value="">{t("wallet.allTypes")}</option>
                              <option value={DEPOSIT}>{t("status.DEPOSIT")}</option>
                              <option value={WITHDRAW}>{t("status.WITHDRAW")}</option>
                            </select>
                          </label>
                          <label className={FILTER_LABEL}>
                            {t("wallet.method")}
                            <select className={FIELD} value={filter.method} onChange={e => set({ method: e.target.value })}>
                              <option value="">{t("wallet.allMethods")}</option>
                              <option value="MOMO">MoMo</option>
                              <option value="VNPAY">VNPay</option>
                            </select>
                          </label>
                          <label className={FILTER_LABEL}>
                            {t("wallet.colStatus")}
                            <select className={FIELD} value={filter.status} onChange={(e) => set({ status: e.target.value })}>
                              <option value="">{t("wallet.allStatuses")}</option>
                              {["SUCCESS", "PENDING", "FAILED"].map((status) => (
                                <option key={status} value={status}>
                                  {statusLabel(status)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className={FILTER_LABEL}>
                            {t("wallet.from")}
                            <input type="date" className={FIELD} value={filter.from} max={filter.to || undefined} onChange={(e) => set({ from: e.target.value })} />
                          </label>
                          <label className={FILTER_LABEL}>
                            {t("wallet.to")}
                            <input type="date" className={FIELD} value={filter.to} min={filter.from || undefined} onChange={(e) => set({ to: e.target.value })} />
                          </label>
                        </div>

                        {shown.length === 0 ? (
                          <EmptyState photo="finance"
                            className="mt-4"
                            icon={<ReceiptText className="h-6 w-6" />}
                            title={t("wallet.noMatch")}
                            action={
                              <Button variant="outline" onClick={() => set(NO_FILTER)}>
                                {t("wallet.clearFilters")}
                              </Button>
                            }
                          />
                        ) : (
                          <>
                          <div className="mt-5 hidden rounded-xl [overflow-wrap:anywhere] xl:block">
                            <table className="w-full text-left text-sm">
                              <thead className="bg-primary-50 text-[13px] font-semibold text-foreground dark:bg-primary/15">
                                <tr>
                                  <th scope="col" className="px-3 py-3 font-semibold">{t("wallet.colTime")}</th>
                                  <th scope="col" className="px-3 py-3 font-semibold">{t("wallet.colDescription")}</th>
                                  <th scope="col" className="px-3 py-3 text-right font-semibold">{t("wallet.colMoney")}</th>
                                  <th scope="col" className="px-3 py-3 text-right font-semibold">{t("wallet.colStatus")}</th>
                                  <th scope="col" className="w-12 px-3 py-3 text-right font-semibold">
                                    <span className="sr-only">{t("jobCard.viewDetail")}</span>
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((row) => {
                                  const settled = row.status === "SUCCESS";
                                  const incoming = row.activity === DEPOSIT;
                                  const sign = !settled ? "" : incoming ? "+" : "−";
                                  const Direction = incoming ? ArrowDownLeft : ArrowUpRight;
                                  return (
                                    <tr
                                      key={row.id}
                                      onClick={() => setSelectedTx(row)}
                                      className="cursor-pointer transition-colors hover:bg-primary-50/40"
                                    >
                                      <td className="whitespace-nowrap px-3 py-3.5 tabular-nums text-muted-foreground">{formatDateTime(row.createdAt)}</td>
                                      <td className="px-3 py-3.5">
                                        <span className="flex items-center gap-3">
                                          <span
                                            aria-hidden="true"
                                            className={cn(
                                              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                                              incoming ? "bg-success/10 text-success" : "bg-primary/10 text-primary-text",
                                            )}
                                          >
                                            <Direction className="h-4 w-4" />
                                          </span>
                                          <span className="min-w-0 break-words font-medium">
                                            {row.description || typeLabel(row.activity)}
                                            {row.paymentMethod && (
                                              <span className="ml-2 rounded bg-muted px-1.5 py-0.5 align-middle text-[11px] font-semibold text-muted-foreground">
                                                {row.paymentMethod === "MOMO" ? "MoMo" : "VNPay"}
                                              </span>
                                            )}
                                            <span className="block text-[13px] font-normal text-muted-foreground">{typeLabel(row.activity)}</span>
                                          </span>
                                        </span>
                                      </td>
                                      <td
                                        className={cn(
                                          "whitespace-nowrap px-3 py-3.5 text-right font-bold tabular-nums",
                                          !settled ? "text-muted-foreground" : incoming ? "text-success" : "text-foreground",
                                        )}
                                      >
                                        {sign}
                                        {formatVndExact(row.money)}
                                      </td>
                                      <td className="px-3 py-3.5 text-right">
                                        <span
                                          className={cn(
                                            "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold",
                                            row.status === "SUCCESS"
                                              ? "bg-success/10 text-success"
                                              : row.status === "PENDING"
                                              ? "bg-warning/15 text-warning-foreground dark:text-warning"
                                              : "bg-destructive/10 text-destructive",
                                          )}
                                        >
                                          {statusLabel(row.status)}
                                        </span>
                                      </td>
                                      <td className="px-3 py-3.5 text-right">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedTx(row);
                                          }}
                                          aria-label={t("jobCard.viewDetail")}
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary-50 hover:text-primary-text"
                                        >
                                          <IconEye size={16} className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                          <ul className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border xl:hidden">
                            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((row, index) => {
                              // Chỉ SUCCESS làm đổi số dư: trạng thái khác không có dấu +/- và không tô màu
                              const settled = row.status === "SUCCESS";
                              const incoming = row.activity === DEPOSIT;
                              const sign = !settled ? "" : incoming ? "+" : "−";
                              const Direction = incoming ? ArrowDownLeft : ArrowUpRight;
                              return (
                                <li
                                  key={row.id}
                                  onClick={() => setSelectedTx(row)}
                                  style={{ "--i": Math.min(index, 8) } as CSSProperties}
                                  className="stagger-item flex cursor-pointer items-center gap-3 px-4 py-4 transition-colors hover:bg-primary-50/40 sm:gap-4 sm:px-5"
                                >
                                  <span
                                    aria-hidden="true"
                                    className={cn(
                                      "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                                      incoming ? "bg-success/10 text-success" : "bg-primary/10 text-primary-text",
                                    )}
                                  >
                                    <Direction className="h-[18px] w-[18px]" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="break-words font-medium">{row.description || typeLabel(row.activity)}{row.paymentMethod && <span className="ml-2 rounded bg-muted px-1.5 py-0.5 align-middle text-[11px] font-semibold text-muted-foreground">{row.paymentMethod === "MOMO" ? "MoMo" : "VNPay"}</span>}</p>
                                    <p className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-muted-foreground">
                                      <span className="tabular-nums">{formatDateTime(row.createdAt)}</span>
                                      <span>{typeLabel(row.activity)}</span>
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 flex-col items-end gap-1.5 text-right">
                                    <p
                                      className={cn(
                                        "font-bold tabular-nums",
                                        !settled ? "text-muted-foreground" : incoming ? "text-success" : "text-foreground",
                                      )}
                                    >
                                      {sign}
                                      {formatVndExact(row.money)}
                                    </p>
                                    <span
                                      className={cn(
                                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                                        row.status === "SUCCESS"
                                          ? "bg-success/10 text-success"
                                          : row.status === "PENDING"
                                          ? "bg-warning/15 text-warning-foreground dark:text-warning"
                                          : "bg-destructive/10 text-destructive",
                                      )}
                                    >
                                      {statusLabel(row.status)}
                                    </span>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                          </>
                        )}
                        <Pagination className="mt-5" currentPage={current} totalPages={pages} onPageChange={setPage} />
                      </>
                    )}
                    <Dialog open={Boolean(selectedTx)} onOpenChange={(open) => !open && setSelectedTx(null)}>
                      <DialogContent className="max-w-lg">
                        <DialogHeader>
                          <DialogTitle>{t("wallet.txDetail")}</DialogTitle>
                          <DialogDescription>
                            {selectedTx ? `${t("wallet.txCode")} #${selectedTx.id} · ${formatDateTime(selectedTx.createdAt)}` : ""}
                          </DialogDescription>
                        </DialogHeader>
                        {selectedTx && (() => {
                          const settled = selectedTx.status === "SUCCESS";
                          const incoming = selectedTx.activity === DEPOSIT;
                          const sign = !settled ? "" : incoming ? "+" : "−";
                          return (
                            <div className="space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-4">
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground">{t("wallet.colAmount")}</p>
                                  <p
                                    className={cn(
                                      "mt-1 text-2xl font-bold tabular-nums",
                                      !settled ? "text-muted-foreground" : incoming ? "text-success" : "text-foreground",
                                    )}
                                  >
                                    {sign}
                                    {formatVndExact(selectedTx.money)}
                                  </p>
                                </div>
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
                                    selectedTx.status === "SUCCESS"
                                      ? "bg-success/10 text-success"
                                      : selectedTx.status === "PENDING"
                                      ? "bg-warning/15 text-warning-foreground dark:text-warning"
                                      : "bg-destructive/10 text-destructive",
                                  )}
                                >
                                  {statusLabel(selectedTx.status)}
                                </span>
                              </div>
                              <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border text-sm">
                                <div className="flex items-center justify-between gap-4 px-4 py-3">
                                  <dt className="text-muted-foreground">{t("wallet.txCode")}</dt>
                                  <dd className="font-semibold tabular-nums text-foreground">#{selectedTx.id}</dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 px-4 py-3">
                                  <dt className="text-muted-foreground">{t("wallet.colTime")}</dt>
                                  <dd className="font-medium tabular-nums text-foreground">{formatDateTime(selectedTx.createdAt)}</dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 px-4 py-3">
                                  <dt className="text-muted-foreground">{t("wallet.colType")}</dt>
                                  <dd className="font-medium text-foreground">{typeLabel(selectedTx.activity)}</dd>
                                </div>
                                {selectedTx.paymentMethod && (
                                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                                    <dt className="text-muted-foreground">{t("wallet.txMethod")}</dt>
                                    <dd className="font-semibold text-foreground">
                                      {selectedTx.paymentMethod === "MOMO" ? "MoMo" : "VNPay"}
                                    </dd>
                                  </div>
                                )}
                                <div className="flex items-start justify-between gap-4 px-4 py-3">
                                  <dt className="shrink-0 text-muted-foreground">{t("wallet.colDescription")}</dt>
                                  <dd className="text-right font-medium text-foreground">
                                    {selectedTx.description || typeLabel(selectedTx.activity)}
                                  </dd>
                                </div>
                              </dl>
                            </div>
                          );
                        })()}
                        <DialogFooter className="gap-2 sm:justify-between">
                          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                            <Printer className="h-4 w-4" aria-hidden="true" />
                            {t("wallet.printReceipt")}
                          </Button>
                          <Button type="button" size="sm" onClick={() => setSelectedTx(null)}>
                            {t("common.close")}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </>
                  );
}

export default Wallet;
