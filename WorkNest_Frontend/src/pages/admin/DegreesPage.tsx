import { GraduationCap as HeaderIcon } from "lucide-react";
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

interface DegreeRecord {
  id: string | number;
  degreeTitle: string;
  quantityEducation: number;
}

const schoolColumns = [
  {
    accessorKey: "id",
    header: "ID",
  },
  {
    accessorKey: "degreeTitle",
    header: () => tr("adm.col.degreeName"),
  },
  {
    accessorKey: "quantityEducation",
    header: () => tr("adm.col.users"),
  },
];

export function DegreesPage() {
  const { t } = useLanguage();
  const item = t("adm.item.degree");
  const L = (key: Parameters<typeof t>[0]) => t(key).replace("{item}", item);
  const { data, setData, state, retry } = useAdminCatalog<DegreeRecord>("/v1/degrees");
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [formData, setFormData] = useState({ degreeTitle: "" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDegree, setEditingDegree] = useState<DegreeRecord | null>(null);
  const [filterValue, setFilterValue] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.degreeTitle.trim()) {
      setInvalid(true);
      return;
    }

    setSaving(true);
    const payload = { degreeTitle: formData.degreeTitle.trim() };
    try {
      let response;
      if (editingDegree) {
        response = await api.put(`/v1/degrees/${editingDegree.id}`, payload);
        notification.success({ message: t("adm.crud.updatedTitle"), description: L("adm.crud.updated") });
      } else {
        response = await api.post("/v1/degrees", payload);
        notification.success({ message: t("adm.crud.addedTitle"), description: L("adm.crud.added") });
      }

      setData((prevData) => {
        if (editingDegree) {
          return prevData.map((degree) =>
            degree.id === editingDegree.id ? response.data : degree
          );
        } else {
          return [response.data, ...prevData];
        }
      });

      setDialogOpen(false);
      setEditingDegree(null);
      setFormData({ degreeTitle: "" });
    } catch {
      notification.error({
        message: L("adm.crud.saveErrorTitle"),
        description: t("adm.crud.saveError"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (degree: DegreeRecord) => {
    setEditingDegree(degree);
    setFormData({ degreeTitle: degree.degreeTitle });
    setInvalid(false);
    setDialogOpen(true);
  };

  const handleDelete = (degreeId: string, quantityEducation: number) => {
    if (quantityEducation > 0) {
      Modal.confirm({
        title: L("adm.crud.deleteTitle"),
        content: t("adm.crud.deleteInUse"),
        onOk: async () => {
          try {
            await api.delete(`/v1/degrees/${degreeId}`);
            setData((prevData) => prevData.filter((degree) => String(degree.id) !== degreeId));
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
            await api.delete(`/v1/degrees/${degreeId}`);
            setData((prevData) => prevData.filter((degree) => String(degree.id) !== degreeId));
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
      <AdminPageHeader title={t("adm.title.degrees")} lead="admin.lead.degrees" icon={HeaderIcon}>
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (saving) return;
            setInvalid(false);
            setDialogOpen(open);
            if (!open) {
              setEditingDegree(null);
              setFormData({ degreeTitle: "" });
            }
          }}
        >
          <DialogTrigger asChild>
            <Button disabled={state !== "ready"} className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4" />
              {editingDegree ? L("adm.crud.editItem") : L("adm.crud.addItem")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingDegree ? L("adm.crud.editItem") : L("adm.crud.addNewItem")}
              </DialogTitle>
            </DialogHeader>
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="degreeTitle">{L("adm.crud.nameLabel")}</Label>
                <Input
                  id="degreeTitle"
                  placeholder={L("adm.crud.namePlaceholder")}
                  disabled={saving}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? "name-error" : undefined}
                  value={formData.degreeTitle}
                  onChange={(e) => { setInvalid(false); setFormData({ degreeTitle: e.target.value }); }}
                />
                {invalid && <p role="alert" id="name-error" className="text-sm text-destructive">{L("adm.crud.nameRequired")}</p>}
              </div>

              <div className="flex justify-end gap-4">
                <Button disabled={saving} type="button" variant="outline" onClick={() => { setInvalid(false); setEditingDegree(null); setFormData({ degreeTitle: "" }); setDialogOpen(false); }}>
                  {t("common.cancel")}
                </Button>
                <Button loading={saving} type="submit">
                  {editingDegree ? t("adm.saveChanges") : t("adm.save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </AdminPageHeader>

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

      {state === "error" ? <ErrorState onRetry={retry} /> : (
      <DataTable
        loading={state === "loading"}
        columns={[
          ...schoolColumns,
          {
            id: "actions",
            header: t("common.actions"),
            cell: ({ row }) => {
              const id = row.getValue("id");
              const quantityEducation = row.getValue("quantityEducation");
              return (
                <div className="flex space-x-2">
                  <Button onClick={() => handleEdit(row.original)} variant="outline" className="text-primary-text border-primary-300">
                    {t("adm.edit")}
                  </Button>
                  <Button
                    onClick={() => handleDelete(String(id), Number(quantityEducation))}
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
        data={data.filter((degree) => degree.degreeTitle.toLowerCase().includes(filterValue.toLowerCase()))}
      />
      )}
    </div>
  );
}

export default DegreesPage;
