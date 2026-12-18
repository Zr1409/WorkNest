import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useBlock } from "@/hooks/useBlock";
import api from "@/api/axiosConfig";
import { formatVndExact } from "@/lib/currency";

interface Confirmation {
  transactionStatus?: string;
  amount?: number;
}

/**
 * Trang quay về từ VNPay hoặc MoMo. Chỉ kết luận theo câu trả lời của máy chủ: URL không đủ để báo thành công,
 * và lỗi mạng không được báo thành thất bại (IPN có thể đã cộng ví).
 */
export default function PaymentResult() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const query = searchParams.toString();

  const [check, retry] = useBlock(
    useCallback(async () => {
      const params = Object.fromEntries(new URLSearchParams(query).entries());
      // Gửi nguyên tham số cổng trả về để máy chủ kiểm tra chữ ký; gọi lại không cộng ví lần hai
      let endpoint: string;
      if (params.vnp_ResponseCode) endpoint = "/v1/payments/vnpay-callback";
      else if (params.partnerCode && params.resultCode !== undefined) endpoint = "/v1/payments/momo-callback";
      else return null;
      const res = (await api.post(endpoint, params)) as { data?: Confirmation };
      if (!res.data?.transactionStatus) throw new Error("No transaction status");
      return res.data;
    }, [query]),
  );

  const [latest, setLatest] = useState<{ query: string; transactionStatus: string; balance?: number }>();
  const current = latest?.query === query ? latest : undefined;
  const status = current?.transactionStatus ?? check.data?.transactionStatus;
  const isMoMo = !searchParams.get("vnp_ResponseCode") && Boolean(searchParams.get("partnerCode"));
  const code = isMoMo ? searchParams.get("resultCode") : searchParams.get("vnp_ResponseCode");
  const reference = isMoMo ? searchParams.get("orderId") : searchParams.get("vnp_TxnRef");
  // Mã "người dùng hủy": VNPay 24, MoMo 1006
  const cancelled = isMoMo ? code === "1006" : code === "24";

  useEffect(() => {
    if (!isMoMo || !reference || check.state !== "ready" || !status) return;
    const pending = status === "PENDING";
    if (!pending && (status !== "SUCCESS" || current)) return;
    const controller = new AbortController();
    const deadline = Date.now() + 120000;
    let timer: number;
    const poll = async () => {
      if (Date.now() > deadline || controller.signal.aborted) return;
      try {
        const result = await api.get("/v1/payments/momo/status", {
          params: { orderId: reference }, signal: controller.signal, timeout: 4800,
        }) as { data?: { transactionStatus: string; balance?: number } };
        const data = result.data;
        if (controller.signal.aborted) return;
        if (data && ["FAILED", "SUCCESS"].includes(data.transactionStatus)) {
          setLatest({ ...data, query });
          return;
        }
      } catch { /* A network error is not a declined payment. */ }
      if (pending && !controller.signal.aborted) timer = window.setTimeout(poll, 5000);
    };
    timer = window.setTimeout(poll, pending ? 5000 : 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, isMoMo, reference, status, check.state, current]);

  let title = t("paymentResult.noneTitle");
  let body = t("paymentResult.noneBody");
  if (check.state === "loading") {
    title = t("paymentResult.processingTitle");
    body = t("paymentResult.processingMessage");
  } else if (check.state === "error") {
    title = t("paymentResult.unknownTitle");
    body = t("paymentResult.unknownBody");
  } else if (status === "SUCCESS") {
    title = t("paymentResult.creditedTitle");
    body = t("paymentResult.creditedBody");
  } else if (status === "PENDING") {
    title = t("paymentResult.pendingTitle");
    body = t("paymentResult.pendingBody");
  } else if (status && cancelled) {
    title = t("paymentResult.cancelledTitle");
    body = t("paymentResult.cancelledMessage");
  } else if (status) {
    title = t("paymentResult.failedTitle");
    body = t("paymentResult.failedMessage");
  }

  return (
    <div className="container max-w-2xl py-10 lg:py-16">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div role="status" aria-busy={check.state === "loading"} className="bg-ink px-6 py-8 text-white sm:px-8">
          <h1 className="text-title">{title}</h1>
          <p className="mt-2 max-w-[56ch] text-ink-soft">{body}</p>
        </div>

        {check.state !== "loading" && (
          <div className="px-6 py-6 sm:px-8">
            {(status === "SUCCESS" || reference) && (
              <dl className="mb-6 divide-y divide-border rounded-xl border border-border bg-background px-4 text-sm">
                {status === "SUCCESS" && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">{t("paymentResult.amount")}</dt>
                    <dd className="font-display text-base font-bold tabular-nums text-foreground">{formatVndExact(check.data?.amount)}</dd>
                  </div>
                )}
                {status === "SUCCESS" && current?.balance != null && (
                  <div className="flex flex-wrap justify-between gap-4 py-3">
                    <dt>{t("wallet.available")}</dt>
                    <dd className="font-semibold tabular-nums">{formatVndExact(current.balance)}</dd>
                  </div>
                )}
                {reference && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">{t("paymentResult.reference")}</dt>
                    <dd className="min-w-0 break-all text-right font-mono text-xs font-medium text-foreground">{reference}</dd>
                  </div>
                )}
              </dl>
            )}
            <div className="flex flex-wrap gap-3">
              {check.state === "error" && <Button onClick={retry}>{t("paymentResult.checkAgain")}</Button>}
              <Button asChild variant={check.state === "error" ? "outline" : "default"}>
                <Link to="/wallet">{t(status === "FAILED" ? "common.retry" : "paymentResult.openWallet")}</Link>
              </Button>
              {status === "SUCCESS" && (
                <Button asChild variant="outline">
                  <Link to="/pricing">{t("pricing")}</Link>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
