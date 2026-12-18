import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import { formatDate, formatVndExact } from "@/lib/currency";
import { cn } from "@/lib/utils";

interface Order {
  id: number;
  startDate: string;
  endDate?: string;
  price: number;
  numberPost: number;
  numberPosted: number;
  packageTypeName: string;
  active: boolean;
}

function readClientId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.clientId;
  } catch {
    return undefined;
  }
}

/** Lịch sử gói đã mua. Trạng thái đọc từ máy chủ, trang này không xác nhận thanh toán. */
const ClientOrders = () => {
  const navigate = useNavigate();
  const [clientId] = useState(readClientId);

  useEffect(() => {
    if (!clientId) navigate("/login", { replace: true });
  }, [clientId, navigate]);

  return clientId ? <Orders clientId={clientId} /> : null;
};

function Orders({ clientId }: { clientId: number }) {
  const { t } = useLanguage();
  const [orders, retry] = useBlock(
    useCallback(() => getRows<Order>(`/v1/clients/soldpackages/history/${clientId}`), [clientId]),
  );

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="data"
        title={t("orders.title")}
        lead={t("ws.lead.orders")}
        actions={
          <Button asChild variant="outline">
            <Link to="/pricing">{t("pricing")}</Link>
          </Button>
        }
      />

      <div className="mt-5">
        {orders.state === "loading" ? (
          <div aria-busy="true" className="space-y-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-20 rounded-2xl" />
            ))}
          </div>
        ) : orders.state === "error" ? (
          <ErrorState onRetry={retry} />
        ) : !orders.data?.length ? (
          <EmptyState photo="data" icon={<ReceiptText className="h-6 w-6" />} title={t("orders.empty")} />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {orders.data.map((order) => (
              <li key={order.id} className="flex flex-col gap-2 px-4 py-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5">
                <div>
                  <h2 className="text-base font-semibold tracking-normal">{order.packageTypeName}</h2>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
                    <span>
                      {formatDate(order.startDate)}
                      {order.endDate && ` – ${formatDate(order.endDate)}`}
                    </span>
                    <span>
                      {t("orders.used")
                        .replace("{n}", String(order.numberPosted))
                        .replace("{total}", String(order.numberPost))}
                    </span>
                  </p>
                </div>
                <p className="text-sm tabular-nums sm:text-right">
                  <span className="block font-semibold">{formatVndExact(order.price)}</span>
                  <span className={cn("mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", order.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")}>
                    {order.active ? t("orders.active") : t("orders.ended")}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default ClientOrders;
