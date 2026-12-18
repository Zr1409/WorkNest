import { Button } from "@/components/ui/button";
import { DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { tr } from "@/lib/i18n";
import type { FormEventHandler } from "react";

interface PackageFormData {
  id?: number;
  name: string;
  price: number;
  duration: number;
  numberPost?: number;
  status: boolean;
  description?: string;
  typePackage: "NORMAL" | "SILVER" | "GOLD" | "DIAMOND";
}

interface PackageFormProps {
  data: PackageFormData;
  onChange: (data: PackageFormData) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
  title: string;
  description: string;
  isSubmitting: boolean;
}

const PackageForm = ({ data, onChange, onSubmit, onCancel, title, description, isSubmitting }: PackageFormProps) => (
  <form onSubmit={onSubmit}>
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>
    </DialogHeader>

    <div className="grid gap-4 py-4">
      <div className="space-y-2">
        <label className="text-sm font-medium">{tr("pkg.name")}</label>
        <input
          aria-label={tr("pkg.name")}
          type="text"   
          disabled={true} 
          className="h-11 w-full rounded-sm border border-input bg-card px-3 text-[15px]"
          value={data.name || ""}
          onChange={(e) => onChange({ ...data, name: e.target.value })}
          required
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">{tr("pkg.priceVnd")}</label>
        <input
          aria-label={tr("pkg.priceVnd")}
          type="number"
          className="h-11 w-full rounded-sm border border-input bg-card px-3 text-[15px]"
          value={data.price || 0}
          onChange={(e) => onChange({ ...data, price: parseInt(e.target.value, 10) })}
          required
          min="0"
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium">{tr("pkg.postCount")}</label>
        <input
          aria-label={tr("pkg.postCount")}
          type="number"
          className="h-11 w-full rounded-sm border border-input bg-card px-3 text-[15px]"
          value={data.numberPost || 0}
          onChange={(e) => onChange({ ...data, numberPost: parseInt(e.target.value, 10) })}
          required
          min="0"
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">{tr("pkg.durationDays")}</label>
        <input
          aria-label={tr("pkg.durationDays")}
          type="number"
          className="h-11 w-full rounded-sm border border-input bg-card px-3 text-[15px]"
          value={data.duration || 0}
          onChange={(e) => onChange({ ...data, duration: parseInt(e.target.value, 10) })}
          required
          min="1"
        />
      </div>

      {/* <div className="space-y-2">
        <label className="text-sm font-medium">{tr("common.status")}</label>
        <select
          className="w-full p-2 border rounded-md"
          value={data.status ? "true" : "false"}
          onChange={(e) => onChange({ ...data, status: e.target.value === "true" })}
        >
          <option value="true">{tr("adm.active")}</option>
          <option value="false">{tr("pkg.paused")}</option>
        </select>
      </div> */}
    </div>

    <DialogFooter>
      <Button className="border-primary-300" type="button" variant="outline" onClick={onCancel}>
        {tr("common.cancel")}
      </Button>
      <Button className="hover:bg-primary-700" type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {data.id ? tr("adm.saveChanges") : tr("pkg.addNew")}
      </Button>
    </DialogFooter>
  </form>
);

export default PackageForm;
