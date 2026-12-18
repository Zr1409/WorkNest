import { toast } from "sonner";
import { Users as HeaderIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DataTable } from "@/components/admin/data-table/data-table";
import { accountColumns, isLockedStatus } from "@/components/admin/data-table/columns";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";
import api from "@/api/axiosConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import LoadingEffect from "@/components/ui/LoadingEffect";

type StatusAccount = "Hoạt động" | "Khóa";

interface Account {
  id: number;
  email: string;
  role: string;
  status: StatusAccount;
  mfaEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AccountsPage() {
  const { t } = useLanguage();
  const [selected, select] = useState<string[]>([]);
  const [batch, setBatch] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, reload] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [selectedAction, setSelectedAction] = useState<{
    type: "ban" | "unban" | "verify";
    email: string;
  } | null>(null);
  const [filters, setFilters] = useState({
    email: "",
    role: "all",
    status: "all",
  });

  useEffect(() => {
    async function fetchAccounts() {
      setLoading(true);
      setFailed(false);
      try {
        const response = await api.get("/v1/account/admin");
        if (response.status === 200) {
          const statusOrder: StatusAccount[] = [
            "Hoạt động",
            "Khóa",
          ];

          const sortedAccounts = response.data.sort((a: Account, b: Account) => {
            return (
              statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status)
            );
          });

          setAccounts(sortedAccounts);
        }
      } catch (err) {
        setFailed(true);
        console.error("Error fetching accounts:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchAccounts();
  }, [retry]);

  const handleBan = async (email: string) => {
    try {
      const response = await api.post(`/v1/account/admin/ban?email=${encodeURIComponent(email)}`);
      if (response.status === 200) {
        setAccounts((prevAccounts) =>
          prevAccounts.map((account) =>
            account.email === email ? { ...account, status: "Khóa" } : account
          )
        );
      }
    } catch (err) {
      console.error("Error banning account:", err);
    }
  };

  const handleUnban = async (email: string) => {
    try {
      const response = await api.post(`/v1/account/admin/unban?email=${encodeURIComponent(email)}`);
      if (response.status === 200) {
        setAccounts((prevAccounts) =>
          prevAccounts.map((account) =>
            account.email === email
              ? { ...account, status: "Hoạt động" }
              : account
          )
        );
      }
    } catch (err) {
      console.error("Error unbanning account:", err);
    }
  };

  const handleVerify = async (email: string) => {
    try {
      const response = await api.post(
        `/v1/account/admin/verify?email=${encodeURIComponent(email)}`
      );
      if (response.status === 200) {
        setAccounts((prevAccounts) =>
          prevAccounts.map((account) =>
            account.email === email
              ? { ...account, status: "Hoạt động" }
              : account
          )
        );
      }
    } catch (err) {
      console.error("Error verifying account:", err);
    }
  };

  const handleConfirm = async () => {
    if (!selectedAction) return;

    if (selectedAction.type === "ban") {
      await handleBan(selectedAction.email);
    } else if (selectedAction.type === "unban") {
      await handleUnban(selectedAction.email);
    } else if (selectedAction.type === "verify") {
      await handleVerify(selectedAction.email);
    }
    setShowConfirmDialog(false);
    setSelectedAction(null);
  };

  const filteredAccounts = accounts.filter((account) => {
    const emailMatch = account.email
      .toLowerCase()
      .includes(filters.email.toLowerCase());
    const roleMatch = filters.role === "all" || account.role === filters.role;
    // Bộ lọc theo nhãn hiển thị ở cột Trạng thái (khóa / đã xác thực MFA / chưa xác thực)
    const shown = isLockedStatus(account.status) ? "locked" : account.mfaEnabled ? "verified" : "unverified";
    const statusMatch = filters.status === "all" || shown === filters.status;

    return emailMatch && roleMatch && statusMatch;
  });

  const targets = filteredAccounts.filter(a => isLockedStatus(a.status) && selected.includes(a.email)).map(a => a.email);
  const unlockBatch = async () => {
    if (busy) return;
    setBusy(true);
    const failures: string[] = [];
    try {
      for (const email of batch) {
        try {
          const result = await api.post("/v1/account/admin/unban", null, { params: { email } });
          if (result.status !== 200) failures.push(email);
        } catch { failures.push(email); }
      }
      select(failures);
      if (failures.length) toast.error(t("common.error") + " · " + failures.length);
      else toast.success(t("common.success"));
      reload(n => n + 1);
    } finally {
      setBatch([]);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.accounts")} lead="admin.lead.accounts" icon={HeaderIcon} />

      <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:items-center">
        <div className="flex-1">
          <Input
            placeholder={t("adm.acc.searchEmail")}
            value={filters.email}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, email: e.target.value }))
            }
            className="max-w-sm"
          />
        </div>
        <Select
          value={filters.role}
          onValueChange={(value) =>
            setFilters((prev) => ({ ...prev, role: value }))
          }
        >
          <SelectTrigger className="w-full lg:w-[180px]">
            <SelectValue placeholder={t("adm.filterRole")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all")}</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="FREELANCER">Freelancer</SelectItem>
            <SelectItem value="CLIENT">Client</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={filters.status}
          onValueChange={(value) =>
            setFilters((prev) => ({ ...prev, status: value }))
          }
        >
          <SelectTrigger className="w-full lg:w-[180px]">
            <SelectValue placeholder={t("adm.filterStatus")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all")}</SelectItem>
            <SelectItem value="verified">{t("adm.acc.verified")}</SelectItem>
            <SelectItem value="unverified">{t("adm.acc.unverified")}</SelectItem>
            <SelectItem value="locked">{t("adm.acc.locked")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.confirm")}</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedAction?.type === "ban"
                ? t("adm.acc.confirmLock")
                : selectedAction?.type === "unban"
                ? t("adm.acc.confirmUnlock")
                : t("adm.acc.confirmVerify")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-primary-300">{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction className=" hover:bg-primary-700" onClick={handleConfirm}>
              {selectedAction?.type === "ban"
                ? t("adm.lock")
                : selectedAction?.type === "unban"
                ? t("adm.unlock")
                : t("adm.verify")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {targets.length > 0 && !failed && !loading && (
        <Button disabled={busy} onClick={() => setBatch(targets)}>{t("adm.unlockMany")} ({targets.length})</Button>
      )}
      <AlertDialog open={batch.length > 0} onOpenChange={open => { if (!busy && !open) setBatch([]); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("adm.unlockMany")} ({batch.length})</AlertDialogTitle>
            <AlertDialogDescription className="max-h-56 overflow-auto whitespace-pre-line break-all">{batch.join("\n")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t("common.cancel")}</AlertDialogCancel>
            <Button loading={busy} onClick={unlockBatch}>{t("common.confirm")}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {failed ? <Button onClick={() => reload(n => n + 1)}>{t("common.retry")}</Button> : loading ? (
        <LoadingEffect />
      ) : (
        <DataTable
          columns={[
            ...(filteredAccounts.some(a => isLockedStatus(a.status)) ? [{
              id: "select",
              header: t("adm.unlock"),
              cell: ({ row }: { row: { original: Account } }) => isLockedStatus(row.original.status) ? (
                <input type="checkbox" className="size-5 cursor-pointer accent-primary max-md:size-11" aria-label={t("adm.unlock") + " " + row.original.email}
                  checked={selected.includes(row.original.email)}
                  onChange={e => select(e.target.checked ? [...selected, row.original.email] : selected.filter(x => x !== row.original.email))} />
              ) : "–",
            }] : []),
            ...accountColumns,
            {
              id: "actions",
              header: t("common.actions"),
              cell: ({ row }) => {
                const email = row.getValue("email");
                const status = row.getValue("status") as StatusAccount;
                const isLocked = isLockedStatus(status);

                return (
                  <div className="flex space-x-2">
                    {/* status === "Chưa xác thực" ? (
                      <Button
                        onClick={() => {
                          setSelectedAction({
                            type: "verify",
                            email: email as string,
                          });
                          setShowConfirmDialog(true);
                        }}
                        variant="outline"
                        className="text-primary-text"
                      >
                        Xác thực
                      </Button>
                    ) : */ isLocked ? (
                      <Button
                        onClick={() => {
                          setSelectedAction({
                            type: "unban",
                            email: email as string,
                          });
                          setShowConfirmDialog(true);
                        }}
                        variant="outline"
                        className="text-success border-success/40"
                      >
                        {t("adm.unlock")}
                      </Button>
                    ) : (
                      <Button
                        onClick={() => {
                          setSelectedAction({
                            type: "ban",
                            email: email as string,
                          });
                          setShowConfirmDialog(true);
                        }}
                        variant="outline"
                        className="text-destructive border-destructive/40"
                      >
                        {t("adm.lock")}
                      </Button>
                    )}
                  </div>
                );
              },
            },
          ]}
          data={filteredAccounts}
        />
      )}
    </div>
  );
}
