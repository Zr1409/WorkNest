import { School as HeaderIcon } from "lucide-react";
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

interface SchoolRecord {
  id: string | number;
  schoolName: string;
  quantityEducation: number;
  status: string;
}

const schoolColumns = [
  {
    accessorKey: "id",
    header: "ID",
  },
  {
    accessorKey: "schoolName",
    header: () => tr("adm.col.schoolName"),
  },
  {
    accessorKey: "quantityEducation",
    header: () => tr("adm.col.users"),
  },
];

export function SchoolsPage() {
  const { t } = useLanguage();
  const item = t("adm.item.school");
  const L = (key: Parameters<typeof t>[0]) => t(key).replace("{item}", item);
  const { data, setData, state, retry } = useAdminCatalog<SchoolRecord>("/v1/schools");
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [formData, setFormData] = useState({ schoolName: "" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<SchoolRecord | null>(null);
  const [filterValue, setFilterValue] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.schoolName.trim()) {
      setInvalid(true);
      return;
    }

    setSaving(true);
    const payload = { schoolName: formData.schoolName.trim() };
    try {
      let response;
      if (editingSchool) {
        response = await api.put(`/v1/schools/${editingSchool.id}`, payload);
        notification.success({ message: t("adm.crud.updatedTitle"), description: L("adm.crud.updated") });
      } else {
        response = await api.post("/v1/schools", payload);
        notification.success({ message: t("adm.crud.addedTitle"), description: L("adm.crud.added") });
      }

      setData((prevData) => {
        if (editingSchool) {
          return prevData.map((school) =>
            school.id === editingSchool.id ? response.data : school
          );
        } else {
          return [response.data, ...prevData];
        }
      });

      setDialogOpen(false);
      setEditingSchool(null);
      setFormData({ schoolName: "" });
    } catch {
      notification.error({
        message: L("adm.crud.saveErrorTitle"),
        description: t("adm.crud.saveError"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (school: SchoolRecord) => {
    setEditingSchool(school);
    setFormData({ schoolName: school.schoolName });
    setInvalid(false);
    setDialogOpen(true);
  };

  const handleDelete = (schoolId: string, quantityEducation: number) => {
    if (quantityEducation > 0) {
      Modal.confirm({
        title: L("adm.crud.deleteTitle"),
        content: t("adm.crud.deleteInUse"),
        onOk: async () => {
          try {
            await api.delete(`/v1/schools/${schoolId}`);
            setData((prevData) => prevData.filter((school) => String(school.id) !== schoolId));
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
            await api.delete(`/v1/schools/${schoolId}`);
            setData((prevData) => prevData.filter((school) => String(school.id) !== schoolId));
            notification.success({ message: t("adm.crud.deletedTitle"), description: L("adm.crud.deleted") });
          } catch {
            notification.error({ message: t("adm.crud.deleteErrorTitle"), description: L("adm.crud.deleteError") });
          }
        },
      });
    }
  };

  const filteredData = data.filter((school) =>
    school.schoolName.toLowerCase().includes(filterValue.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.schools")} lead="admin.lead.schools" icon={HeaderIcon}>
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (saving) return;
            setInvalid(false);
            setDialogOpen(open);
            if (!open) {
              setEditingSchool(null);
              setFormData({ schoolName: "" });
            }
          }}
        >
          <DialogTrigger asChild>
            <Button disabled={state !== "ready"} className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4" />
              {editingSchool ? L("adm.crud.editItem") : L("adm.crud.addItem")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingSchool ? L("adm.crud.editItem") : L("adm.crud.addNewItem")}
              </DialogTitle>
            </DialogHeader>
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="schoolName">{L("adm.crud.nameLabel")}</Label>
                <Input
                  id="schoolName"
                  placeholder={L("adm.crud.namePlaceholder")}
                  disabled={saving}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? "name-error" : undefined}
                  value={formData.schoolName}
                  onChange={(e) => { setInvalid(false); setFormData({ schoolName: e.target.value }); }}
                />
                {invalid && <p role="alert" id="name-error" className="text-sm text-destructive">{L("adm.crud.nameRequired")}</p>}
              </div>

              <div className="flex justify-end gap-4">
                <Button disabled={saving} type="button" variant="outline" onClick={() => { setInvalid(false); setEditingSchool(null); setFormData({ schoolName: "" }); setDialogOpen(false); }}>
                  {t("common.cancel")}
                </Button>
                <Button loading={saving} type="submit">
                  {editingSchool ? t("adm.saveChanges") : t("adm.save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </AdminPageHeader>

      {/* Filter Input */}
      <div className="flex items-center mb-4">
        <Label htmlFor="filter" className="mr-2">{t("adm.search")}:</Label>
        <Input
          id="filter" type="search"
          placeholder={L("adm.crud.namePlaceholder")}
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
              const quantity = row.getValue("quantityEducation");
              return (
                <div className="flex space-x-2">
                  <Button onClick={() => handleEdit(row.original)} variant="outline" className="text-primary-text border-primary-300">
                    {t("adm.edit")}
                  </Button>
                  <Button
                    onClick={() => handleDelete(String(id), Number(quantity))}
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
        data={filteredData}
      />
      )}
    </div>
  );
}

export default SchoolsPage;
