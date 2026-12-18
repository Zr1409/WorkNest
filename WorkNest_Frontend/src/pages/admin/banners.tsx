import { Images as HeaderIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { PlusCircle, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Modal, notification } from "antd";
import api from "@/api/axiosConfig";
import { bannerColumns } from "@/components/admin/data-table/columns";
import { useLanguage } from "@/contexts/LanguageContext";
import { tr } from "@/lib/i18n";

interface BannerRecord {
  id: string | number;
  title: string;
  vendor: string;
  price: number;
  status: boolean | string;
  image: string;
  logo: string;
  startTime: string;
  endTime: string;
}

export function BannersPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<BannerRecord[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    vendor: "",
    price: "",
    status: "true",
    image: null as File | null,
    logo: null as File | null,
    startTime: "",
    endTime: "",
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerRecord | null>(null);

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const response = await api.get("/v1/banners");
        setData(response.data);
      } catch {
        notification.error({
          message: tr("bn.loadError"),
          description: tr("adm.crud.serverError"),
        });
      }
    };
    fetchBanners();
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        setFormData((prevData) => ({ ...prevData, image: file }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
        setFormData((prevData) => ({ ...prevData, logo: file }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { title, vendor, price, status, image, logo, startTime, endTime } = formData;

    if (!title || !vendor || !price || !startTime || !endTime) {
      notification.error({
        message: t("common.error"),
        description: t("bn.missingFields"),
      });
      return;
    }

    if (new Date(startTime) >= new Date(endTime)) {
      notification.error({
        message: t("common.error"),
        description: t("bn.endAfterStart"),
      });
      return;
    }

    if (parseFloat(price) <= 0) {
      notification.error({
        message: t("common.error"),
        description: t("bn.pricePositive"),
      });
      return;
    }

    try {
      const formDataToSend = new FormData();
      formDataToSend.append("title", title);
      formDataToSend.append("vendor", vendor);
      formDataToSend.append("price", price);
      formDataToSend.append("status", status);
      if (image) formDataToSend.append("image", image);
      if (logo) formDataToSend.append("logo", logo);
      formDataToSend.append("startTime", startTime);
      formDataToSend.append("endTime", endTime);

      let response;
      if (editingBanner) {
        response = await api.put(
          `/v1/banners/${editingBanner.id}`,
          formDataToSend,
          {
            headers: { "Content-Type": "multipart/form-data" },
          }
        );
        notification.success({
          message: t("adm.crud.updatedTitle"),
          description: t("bn.updated"),
        });
      } else {
        response = await api.post("/v1/banners", formDataToSend, {
          headers: { "Content-Type": "multipart/form-data" },
          });
        notification.success({
          message: t("adm.crud.addedTitle"),
          description: t("bn.added"),
        });
      }

      setData((prevData) => {
        if (editingBanner) {
          return prevData.map((banner) =>
            banner.id === editingBanner.id ? response.data : banner
          );
        } else {
          return [response.data, ...prevData];
        }
      });

      setDialogOpen(false);
      setEditingBanner(null);
      clearFormData();
    } catch {
      notification.error({
        message: t("common.error"),
        description: t("bn.saveError"),
      });
    }
  };

  const handleEdit = (banner: BannerRecord) => {
    const formatDate = (dateString: string) => {
      return dateString.split("T")[0];
    };

    setEditingBanner(banner);
    setFormData({
      title: banner.title,
      vendor: banner.vendor,
      price: banner.price.toString(),
      status: String(banner.status),
      image: null,
      logo: null,
      startTime: formatDate(banner.startTime),
      endTime: formatDate(banner.endTime),
    });
    setImagePreview(banner.image);
    setLogoPreview(banner.logo);
    setDialogOpen(true);
  };

  const handleDelete = async (bannerId: string) => {
    try {
      await api.delete(`/v1/banners/${bannerId}`);
      setData((prevData) =>
        prevData.filter((banner) => banner.id !== bannerId)
      );
      notification.success({
        message: t("adm.crud.deletedTitle"),
        description: t("bn.deleted"),
      });
    } catch {
      notification.error({
        message: t("adm.crud.deleteErrorTitle"),
        description: t("bn.deleteError"),
      });
    }
  };

  const clearFormData = () => {
    setFormData({
      title: "",
      vendor: "",
      price: "",
      status: "true",
      image: null,
      logo: null,
      startTime: "",
      endTime: "",
    });
    setImagePreview(null);
    setLogoPreview(null);
    setEditingBanner(null);
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("adm.title.banners")} lead="admin.lead.banners" icon={HeaderIcon}>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) clearFormData();
        }}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4" />
              {editingBanner ? t("bn.edit") : t("bn.add")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader className="py-2">
              <DialogTitle>
                {editingBanner ? t("bn.edit") : t("bn.addNew")}
              </DialogTitle>
            </DialogHeader>
            <form className="space-y-6 py-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="title">{t("adm.col.title")}</Label>
                <Input
                  id="title"
                  placeholder={t("bn.titlePlaceholder")}
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="vendor">{t("adm.col.vendor")}</Label>
                <Input
                  id="vendor"
                  placeholder={t("bn.vendorPlaceholder")}
                  value={formData.vendor}
                  onChange={(e) =>
                    setFormData({ ...formData, vendor: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="price">{t("adm.col.price")}</Label>
                <Input
                  id="price"
                  type="number"
                  placeholder={t("bn.pricePlaceholder")}
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({ ...formData, price: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="startTime">{t("bn.startTime")}</Label>
                <Input
                  id="startTime"
                  type="date"
                  value={formData.startTime}
                  onChange={(e) =>
                    setFormData({ ...formData, startTime: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="endTime">{t("bn.endTime")}</Label>
                <Input
                  id="endTime"
                  type="date"
                  value={formData.endTime}
                  onChange={(e) =>
                    setFormData({ ...formData, endTime: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="image">{t("adm.col.image")}</Label>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <Input
                      id="image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => document.getElementById("image")?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {t("bn.uploadImage")}
                    </Button>
                  </div>
                  {imagePreview && (
                    <div className="relative aspect-video w-full overflow-hidden rounded-lg border">
                      <img
                        src={imagePreview}
                        alt={t("adm.imagePreview")}
                        className="object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="logo">Logo</Label>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <Input
                      id="logo"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => document.getElementById("logo")?.click()}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {t("bn.uploadLogo")}
                    </Button>
                  </div>
                  {logoPreview && (
                    <div className="relative aspect-square w-24 overflow-hidden rounded-lg border">
                      <img
                        src={logoPreview}
                        alt={t("adm.logoPreview")}
                        className="object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">{t("common.status")}</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) =>
                    setFormData({ ...formData, status: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("adm.report.chooseStatus")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">{t("adm.banner.visible")}</SelectItem>
                    <SelectItem value="false">{t("adm.banner.hidden")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-4 sticky bottom-0 py-4">
                <Button
                  className="border-primary-300"
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button className="hover:bg-primary-700" type="submit">
                  {editingBanner ? t("adm.saveChanges") : t("adm.save")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </AdminPageHeader>
      <DataTable
        columns={[
          ...bannerColumns,
          {
            id: "actions",
            header: t("common.actions"),
            cell: ({ row }) => {
              const id = row.getValue("id");
              return (
                <div className="flex space-x-2">
                  <Button
                    onClick={() => handleEdit(row.original)}
                    variant="outline"
                    className="text-primary-text border-primary-300"
                  >
                    {t("adm.edit")}
                  </Button>
                  <Button
                    onClick={() =>
                      Modal.confirm({
                        title: t("bn.deleteConfirm"),
                        content: t("bn.cannotUndo"),
                        okText: t("adm.delete"),
                        okButtonProps: { danger: true },
                        cancelText: t("common.cancel"),
                        onOk: () => handleDelete(id as string),
                      })
                    }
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
        data={data}
      />
    </div>
  );
}

export default BannersPage;
