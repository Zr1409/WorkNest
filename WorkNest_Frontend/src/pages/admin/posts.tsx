import { Briefcase as HeaderIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DataTable } from "@/components/admin/data-table/data-table";
import { postColumns } from "@/components/admin/data-table/columns";
import { useEffect, useState } from "react";
import api from "@/api/axiosConfig";
import { useLanguage } from "@/contexts/LanguageContext";
import { statusLabel } from "@/lib/status";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

interface AdminJobRecord {
  id: number;
  title: string;
  status: string;
  categoryName: string;
  clientEmail: string;
  appliedQuantity?: number;
  cancelledQuantity?: number;
  viewedQuantity?: number;
}

export default function PostsPage() {
  const { t } = useLanguage();
  const [jobs, setJobs] = useState<AdminJobRecord[]>([]);
  const [filteredJobs, setFilteredJobs] = useState<AdminJobRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [emailFilter, setEmailFilter] = useState<string>("");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [selectedAction, setSelectedAction] = useState<{
    type: "ban" | "unban";
    jobId: number;
  } | null>(null);

  async function fetchJobs() {
    const response = await api.get("/v1/jobs/admin");
    if (response.status === 200) {
      setJobs(response.data);
      setFilteredJobs(response.data);
    }
  }

  useEffect(() => {
    fetchJobs();
  }, []);

  useEffect(() => {
    let filtered = [...jobs];

    if (statusFilter !== "all") {
      filtered = filtered.filter(job => job.status === statusFilter);
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter(job => job.categoryName === categoryFilter);
    }

    if (emailFilter) {
      filtered = filtered.filter(job =>
        job.clientEmail.toLowerCase().includes(emailFilter.toLowerCase())
      );
    }

    setFilteredJobs(filtered);
  }, [statusFilter, categoryFilter, emailFilter, jobs]);

  const handleBan = async (jobId: number) => {
    try {
      await api.post(`/v1/jobs/admin/ban?jobId=${jobId}`);
      fetchJobs();
    } catch (error) {
      console.error("Error banning job:", error);
    }
  };

  const handleUnban = async (jobId: number) => {
    try {
      await api.post(`/v1/jobs/admin/unban?jobId=${jobId}`);
      fetchJobs();
    } catch (error) {
      console.error("Error unbanning job:", error);
    }
  };

  const handleConfirm = async () => {
    if (!selectedAction) return;

    if (selectedAction.type === "ban") {
      await handleBan(selectedAction.jobId);
    } else {
      await handleUnban(selectedAction.jobId);
    }
    setShowConfirmDialog(false);
    setSelectedAction(null);
  };

  const uniqueStatuses = ['all'].concat(
    jobs.map(job => job.status)
      .filter((status, index, self) => self.indexOf(status) === index)
  );

  const uniqueCategories = ['all'].concat(
    jobs.map(job => job.categoryName)
      .filter((category, index, self) => self.indexOf(category) === index)
  );
  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.posts")} lead="admin.lead.posts" icon={HeaderIcon} />

      {/* Bộ lọc */}
      <div className="flex flex-col md:flex-row gap-4 mb-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t("adm.filterStatus")} />
          </SelectTrigger>
          <SelectContent>
            {uniqueStatuses.map(status => (
              <SelectItem key={status} value={status}>
                {status === "all" ? t("common.allStatuses") : statusLabel(status)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[250px]">
            <SelectValue placeholder={t("adm.filterCategory")} />
          </SelectTrigger>
          <SelectContent>
            {uniqueCategories.map(category => (
              <SelectItem key={category} value={category}>
                {category === "all" ? t("adm.allCategories") : category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          placeholder={t("adm.post.searchClient")}
          value={emailFilter}
          onChange={(e) => setEmailFilter(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.confirm")}</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedAction?.type === "ban"
                ? t("adm.post.confirmLock")
                : t("adm.post.confirmUnlock")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-primary-300">{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction className=" hover:bg-primary-700" onClick={handleConfirm}>
              {selectedAction?.type === "ban" ? t("adm.lock") : t("adm.unlock")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DataTable
        columns={[
          ...postColumns,
          {
            id: "actions",
            header: t("common.actions"),
            cell: ({ row }) => {
              const id = row.getValue("id");
              const status = row.getValue("status");
              const isBanned = (status === "Bị cấm");

              if (status === "Đóng") {
                return null;
              }

              return (
                <div className="flex space-x-2">
                  {isBanned ? (
                    <Button
                      onClick={() => {
                        setSelectedAction({ type: "unban", jobId: Number(id) });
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
                        setSelectedAction({ type: "ban", jobId: Number(id) });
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
        data={filteredJobs}
      />
    </div>
  );
}
