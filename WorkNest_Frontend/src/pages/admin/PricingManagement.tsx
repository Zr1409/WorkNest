import { Package as HeaderIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import React, { useState, useEffect } from "react";
import { Pencil } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import api from "@/api/axiosConfig";
import { useLanguage } from "@/contexts/LanguageContext";
import PackageForm from "./PackageForm";
import { notification } from "antd";
import LoadingEffect from "@/components/ui/LoadingEffect";

interface VoucherPackage {
  id: number;
  name: string;
  price: number;
  duration: number;
  subscribers?: number;
  revenue?: number;
  numberPost?: number;
  status: boolean;
  purchaseCount?: number;
  description?: string;
  typePackage: "NORMAL" | "SILVER" | "GOLD" | "DIAMOND";
}

const defaultPackage: Omit<VoucherPackage, "id"> = {
  name: "",
  price: 0,
  duration: 30,
  status: true,
  numberPost: 0,
  description: "",
  typePackage: "NORMAL",
};

export default function PricingManagement() {
  const { t } = useLanguage();
  const [voucherPackages, setVoucherPackages] = useState<VoucherPackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editPackage, setEditPackage] = useState<VoucherPackage | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchVoucherPackages();
  }, []);

  const fetchVoucherPackages = async () => {
    try {
      // Loại gói lấy từ API, không đoán theo tên. Tên đọc bản gốc tiếng Việt vì form sửa sẽ lưu lại đúng tên này.
      const response = await api.get("/v1/voucher-packages/all-voucher", { headers: { "X-Lang": "vi" } });
      setVoucherPackages(response.data);
    } catch (error) {
      console.error("Error fetching voucher packages:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPackage) return;

    setIsSubmitting(true);
    try {
      const userInfo = JSON.parse(localStorage.getItem("userInfo") || "{}");
      const userId = userInfo.userId;

      const requestData = {
        name: editPackage.name,
        description: editPackage.description,
        price: editPackage.price,
        duration: editPackage.duration,
        status: editPackage.status,
        accountId: userId,
        typePackage: editPackage.typePackage,
        numberPost: editPackage.numberPost,
      };

      await api.put(`/v1/voucher-packages`, requestData);

      await fetchVoucherPackages();
      setIsEditing(false);
      setEditPackage(null);
      notification.success({
        message: t("common.success"),
        description: t("pkg.updated"),
      });
    } catch (error) {
      console.error("Error updating package:", error);
      notification.error({
        message: t("common.error"),
        description: t("pkg.updateError"),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingEffect />
      </div>
    );
  }

  const renderListView = () => (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="text-muted-foreground border border-border">
            <tr>
              <th className="px-4 py-3 text-left font-medium">{t("pkg.name")}</th>
              <th className="px-4 py-3 text-left font-medium">{t("adm.col.price")}</th>
              <th className="px-4 py-3 text-left font-medium">{t("pkg.duration")}</th>
              <th className="px-4 py-3 text-left font-medium">{t("pkg.posts")}</th>
              <th className="px-4 py-3 text-left font-medium">{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {voucherPackages.map((pkg) => (
              <tr key={pkg.id} className=" transition-colors">
                <td className="px-4 py-3">
                  <span className="font-medium">{pkg.name}</span>
                </td>
                <td className="px-4 py-3 text-primary font-medium">
                  {formatCurrency(pkg.price)}
                </td>
                <td className="px-4 py-3">{t("pkg.days").replace("{n}", String(pkg.duration))}</td>
                <td className="px-4 py-3">{t("pkg.postsN").replace("{n}", String(pkg.numberPost || 0))}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      className="border-primary-300"
                      size="sm"
                      onClick={() => {
                        setEditPackage(pkg);
                        setIsEditing(true);
                      }}
                    >
                      <Pencil className="w-4 h-4 mr-1" />
                      {t("pkg.edit")}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t("adm.title.pricing")} lead="admin.lead.pricing" icon={HeaderIcon} />

      {renderListView()}

      <Dialog open={isEditing} onOpenChange={setIsEditing}>
        <DialogContent>
          <PackageForm
            data={editPackage || defaultPackage}
            onChange={(nextPackage) => {
              setEditPackage((current) => current ? { ...current, ...nextPackage } : current);
            }}
            onSubmit={handleUpdate}
            onCancel={() => {
              setIsEditing(false);
              setEditPackage(null);
            }}
            title={t("pkg.editTitle")}
            description={t("pkg.editDesc")}
            isSubmitting={isSubmitting}
          />
        </DialogContent>
      </Dialog>

    </div>
  );
}
