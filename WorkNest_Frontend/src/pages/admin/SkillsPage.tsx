import { Award as HeaderIcon } from "lucide-react";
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

interface SkillRecord {
  id: string | number;
  skillName: string;
  quantityFreelancerSkill: number;
  quantityJobSkill: number;
}

const skillColumns = [
  {
    accessorKey: "id",
    header: "ID",
  },
  {
    accessorKey: "skillName",
    header: () => tr("adm.col.skillName"),
  },
  {
    accessorKey: "quantityFreelancerSkill",
    header: () => tr("adm.col.freelancers"),
  },
  {
    accessorKey: "quantityJobSkill",
    header: () => tr("adm.col.jobs"),
  },
];

export function SkillsPage() {
  const { t } = useLanguage();
  const item = t("adm.item.skill");
  const L = (key: Parameters<typeof t>[0]) => t(key).replace("{item}", item);
  const { data, setData, state, retry } = useAdminCatalog<SkillRecord>("/v1/jobs/skills");
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [formData, setFormData] = useState({ skillName: "" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<SkillRecord | null>(null);
  const [filterValue, setFilterValue] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.skillName.trim()) {
      setInvalid(true);
      return;
    }

    setSaving(true);
    const payload = { skillName: formData.skillName.trim() };
    try {
      let response;
      if (editingSkill) {
        response = await api.put(`/v1/jobs/skills/${editingSkill.id}`, payload);
        notification.success({ message: t("adm.crud.updatedTitle"), description: L("adm.crud.updated") });
      } else {
        response = await api.post("/v1/jobs/skills", payload);
        notification.success({ message: t("adm.crud.addedTitle"), description: L("adm.crud.added") });
      }

      setData((prevData) => {
        if (editingSkill) {
          return prevData.map((skill) =>
            skill.id === editingSkill.id ? response.data : skill
          );
        } else {
          return [response.data, ...prevData];
        }
      });

      setDialogOpen(false);
      setEditingSkill(null);
      setFormData({ skillName: "" });
    } catch {
      notification.error({
        message: L("adm.crud.saveErrorTitle"),
        description: t("adm.crud.saveError"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (skill: SkillRecord) => {
    setEditingSkill(skill);
    setFormData({ skillName: skill.skillName });
    setInvalid(false);
    setDialogOpen(true);
  };

  const handleDelete = (skillId: string, quantityFreelancerSkill: number, quantityJobSkill: number) => {
    if (quantityFreelancerSkill > 0 || quantityJobSkill > 0) {
      Modal.confirm({
        title: L("adm.crud.deleteTitle"),
        content: t("adm.crud.deleteInUse"),
        onOk: async () => {
          try {
            await api.delete(`/v1/jobs/skills/${skillId}`);
            setData((prevData) => prevData.filter((skill) => String(skill.id) !== skillId));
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
            await api.delete(`/v1/jobs/skills/${skillId}`);
            setData((prevData) => prevData.filter((skill) => String(skill.id) !== skillId));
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
      <AdminPageHeader title={t("adm.title.skills")} lead="admin.lead.skills" icon={HeaderIcon}>
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (saving) return;
            setInvalid(false);
            setDialogOpen(open);
            if (!open) {
              setEditingSkill(null);
              setFormData({ skillName: "" });
            }
          }}
        >
          <DialogTrigger asChild>
            <Button disabled={state !== "ready"} className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4" />
              {editingSkill ? L("adm.crud.editItem") : L("adm.crud.addItem")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingSkill ? L("adm.crud.editItem") : L("adm.crud.addNewItem")}
              </DialogTitle>
            </DialogHeader>
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="skillName">{L("adm.crud.nameLabel")}</Label>
                <Input
                  id="skillName"
                  placeholder={L("adm.crud.namePlaceholder")}
                  disabled={saving}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? "name-error" : undefined}
                  value={formData.skillName}
                  onChange={(e) => { setInvalid(false); setFormData({ skillName: e.target.value }); }}
                />
                {invalid && <p role="alert" id="name-error" className="text-sm text-destructive">{L("adm.crud.nameRequired")}</p>}
              </div>

              <div className="flex justify-end gap-4">
                <Button disabled={saving} type="button" variant="outline" onClick={() => { setInvalid(false); setEditingSkill(null); setFormData({ skillName: "" }); setDialogOpen(false); }}>
                  {t("common.cancel")}
                </Button>
                <Button loading={saving} type="submit">
                  {editingSkill ? t("adm.saveChanges") : t("adm.save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </AdminPageHeader>

      {/* Filter Input */}
      <div className="flex items-center py-4">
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
          ...skillColumns,
          {
            id: "actions",
            header: t("common.actions"),
            cell: ({ row }) => {
              const id = row.getValue("id");
              const quantityFreelancerSkill = row.getValue("quantityFreelancerSkill");
              const quantityJobSkill = row.getValue("quantityJobSkill");
              return (
                <div className="flex space-x-2">
                  <Button onClick={() => handleEdit(row.original)} variant="outline" className="text-primary-text border-primary-300">
                    {t("adm.edit")}
                  </Button>
                  <Button
                    onClick={() => handleDelete(String(id), Number(quantityFreelancerSkill), Number(quantityJobSkill))}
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
        data={data.filter((skill) => skill.skillName.toLowerCase().includes(filterValue.toLowerCase()))}
      />
      )}
    </div>
  );
}

export default SkillsPage;
