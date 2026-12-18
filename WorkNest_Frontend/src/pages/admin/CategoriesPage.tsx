import { Shapes as HeaderIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { useAdminCatalog } from "@/hooks/useAdminCatalog";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { PlusCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { notification, Modal } from "antd";
import api from "@/api/axiosConfig";
import { useLanguage } from "@/contexts/LanguageContext";
import { tr } from "@/lib/i18n";

interface CategoryRecord {
  id: string | number;
  categoryTitle: string;
  quantityFreelancer: number;
  quantityJob: number;
}

const categoryColumns = [
  {
    accessorKey: "id",
    header: "ID",
  },
  {
    accessorKey: "categoryTitle",
    header: () => tr("adm.col.categoryName"),
  },
  {
    accessorKey: "quantityFreelancer",
    header: () => tr("adm.col.freelancers"),
  },
  {
    accessorKey: "quantityJob",
    header: () => tr("adm.col.jobs"),
  },
];

export function CategoriesPage() {
  const { t } = useLanguage();
  const item = t("adm.item.category");
  const L = (key: Parameters<typeof t>[0]) => t(key).replace("{item}", item);
  const { data, setData, state, retry } = useAdminCatalog<CategoryRecord>("/v1/categories");
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [formData, setFormData] = useState({ categoryTitle: "" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryRecord | null>(null);
  const [filterValue, setFilterValue] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.categoryTitle.trim()) {
      setInvalid(true);
      return;
    }

    setSaving(true);
    const payload = { categoryTitle: formData.categoryTitle.trim() };
    try {
      let response;
      if (editingCategory) {
        response = await api.put(`/v1/categories/${editingCategory.id}`, payload);
        notification.success({ message: t("adm.crud.updatedTitle"), description: L("adm.crud.updated") });
      } else {
        response = await api.post("/v1/categories", payload);
        notification.success({ message: t("adm.crud.addedTitle"), description: L("adm.crud.added") });
      }

      setData((prevData) => {
        if (editingCategory) {
          return prevData.map((category) =>
            category.id === editingCategory.id ? response.data : category
          );
        } else {
          return [response.data, ...prevData];
        }
      });

      setDialogOpen(false);
      setEditingCategory(null);
      setFormData({ categoryTitle: "" });
    } catch {
      notification.error({
        message: L("adm.crud.saveErrorTitle"),
        description: t("adm.crud.saveError"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (category: CategoryRecord) => {
    setEditingCategory(category);
    setFormData({ categoryTitle: category.categoryTitle });
    setInvalid(false);
    setDialogOpen(true);
  };

  const handleDelete = (categoryId: string, quantityFreelancer: number, quantityJob: number) => {
    if (quantityFreelancer > 0 || quantityJob > 0) {
      Modal.confirm({
        title: L("adm.crud.deleteTitle"),
        content: t("adm.crud.deleteInUse"),
        onOk: async () => {
          try {
            await api.delete(`/v1/categories/${categoryId}`);
            setData((prevData) => prevData.filter((category) => String(category.id) !== categoryId));
            notification.success({ message: t("adm.crud.deletedTitle"), description: L("adm.crud.deleted") });
          } catch {
            notification.error({ message: t("adm.crud.deleteErrorTitle"), description: L("adm.crud.deleteError") });
          }
        },
      });
    } else {
      Modal.confirm({
        title: L("adm.crud.deleteTitle"),
        content: t("adm.crud.deleteConfirm"),
        onOk: async () => {
          try {
            await api.delete(`/v1/categories/${categoryId}`);
            setData((prevData) => prevData.filter((category) => String(category.id) !== categoryId));
            notification.success({ message: t("adm.crud.deletedTitle"), description: L("adm.crud.deleted") });
          } catch {
            notification.error({ message: t("adm.crud.deleteErrorTitle"), description: L("adm.crud.deleteError") });
          }
        },
      });
    }
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.categories")} lead="admin.lead.categories" icon={HeaderIcon}>
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (saving) return;
            setInvalid(false);
            setDialogOpen(open);
            if (!open) {
              setEditingCategory(null);
              setFormData({ categoryTitle: "" });
            }
          }}
        >
          <DialogTrigger asChild>
            <Button disabled={state !== "ready"} className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4" />
              {editingCategory ? L("adm.crud.editItem") : L("adm.crud.addItem")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingCategory ? L("adm.crud.editItem") : L("adm.crud.addNewItem")}
              </DialogTitle>
            </DialogHeader>
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="categoryTitle">{L("adm.crud.nameLabel")}</Label>
                <Input
                  id="categoryTitle"
                  placeholder={L("adm.crud.namePlaceholder")}
                  disabled={saving}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? "name-error" : undefined}
                  value={formData.categoryTitle}
                  onChange={(e) => { setInvalid(false); setFormData({ categoryTitle: e.target.value }); }}
                />
                {invalid && <p role="alert" id="name-error" className="text-sm text-destructive">{L("adm.crud.nameRequired")}</p>}
              </div>

              <div className="flex justify-end gap-4">
                <Button disabled={saving} type="button" variant="outline" onClick={() => { setInvalid(false); setEditingCategory(null); setFormData({ categoryTitle: "" }); setDialogOpen(false); }}>
                  {t("common.cancel")}
                </Button>
                <Button loading={saving} type="submit">
                  {editingCategory ? t("adm.saveChanges") : t("adm.save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </AdminPageHeader>

      {/* Filter Input */}
      <div className="flex items-center py-4">
        <Label htmlFor="filter" className="mr-2">{t("adm.search")}:</Label>
        <Input
          type="search"
          aria-label={t("common.searchPlaceholder")}
          placeholder={t("common.searchPlaceholder")}
          className="max-w-sm"
          value={filterValue}
          onChange={(e) => setFilterValue(e.target.value)}
        />
      </div>

      {/* DataTable */}
      {state === "error" ? <ErrorState onRetry={retry} /> : (
      <DataTable
        loading={state === "loading"}
        columns={[
          ...categoryColumns,
          {
            id: "actions",
            header: t("common.actions"),
            cell: ({ row }) => {
              const id = row.getValue("id");
              const quantityFreelancer = row.getValue("quantityFreelancer");
              const quantityJob = row.getValue("quantityJob");
              return (
                <div className="flex space-x-2">
                  <Button onClick={() => handleEdit(row.original)} variant="outline" className="text-primary-text border-primary-300">
                    {t("adm.edit")}
                  </Button>
                  <Button
                    onClick={() => handleDelete(String(id), Number(quantityFreelancer), Number(quantityJob))}
                    variant="outline"
                    className="text-destructive border-destructive/40"
                  >
                    {t("adm.delete")}
                  </Button>
                </div>
              );
            },
          },
        ]}
        data={data.filter((category) => category.categoryTitle.toLowerCase().includes(filterValue.toLowerCase()))}
      />
      )}
    </div>
  );
}

export default CategoriesPage;
