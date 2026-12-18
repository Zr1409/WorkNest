import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Flag, CheckCircle2, Upload } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "@/api/axiosConfig";
import { Input } from "../ui/input";
import { useLanguage } from "@/contexts/LanguageContext";

interface ReportDialogProps {
  itemId: string;
  itemType: "job" | "freelancer" | "client";
  itemTitle: string;
  children: React.ReactNode;
}

const ReportDialog = ({
  itemId,
  itemType,
  itemTitle,
  children,
}: ReportDialogProps) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [formData, setFormData] = useState({
    reason: "",
    details: "",
    image: null as File | null,
  });
  const [errors, setErrors] = useState({
    reason: "",
    details: "",
    image: "",
    general: "",
  });

  const { userInfo } = useAuth();
  const navigate = useNavigate();

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleRadioChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      reason: value,
    }));

    // Reset errors when changing reason
    setErrors((prev) => ({
      ...prev,
      reason: "",
    }));
  };

  const isOtherReason = () => {
    return (
      formData.reason === "Lý do khác" ||
      formData.reason === "other" ||
      formData.reason.toLowerCase().includes("khác")
    );
  };

  const validateForm = () => {
    let valid = true;
    const tempErrors = { reason: "", details: "", image: "" };

    if (!formData.reason) {
      tempErrors.reason = t("report.needReason");
      valid = false;
    }

    // Chi tiết bổ sung trở thành bắt buộc nếu chọn "Lý do khác"
    if (isOtherReason() && !formData.details.trim()) {
      tempErrors.details = t("report.needDetails");
      valid = false;
    }

    // Kiểm tra hình ảnh (bắt buộc)
    if (!formData.image) {
      tempErrors.image = t("report.needImage");
      valid = false;
    }

    setErrors({ ...tempErrors, general: "" });
    return valid;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);

    if (!userInfo?.freelancerId) {
      setIsSubmitting(false);
      // Điều hướng về trang đăng nhập
      navigate("/");
      return;
    }

    const form = new FormData();
    form.append("freelancerId", String(userInfo.freelancerId));
    form.append("jobId", itemId);
    form.append("reasonFreelancer", formData.reason);
    form.append("reasonAdmin", "");

    form.append("status", "REPORTED");
    form.append("description", formData.details || "");

    // Append the image file if it's selected
    if (formData.image) {
      form.append("image", formData.image);
    }

    try {
      await api.post("/v1/reported-jobs", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setIsSubmitting(false);
      setIsSuccess(true);

      setTimeout(() => {
        setIsSuccess(false);
        setOpen(false);
      }, 2000);
    } catch (error) {
      console.error("Error submitting report:", error);
      setIsSubmitting(false);

      // Thêm thông báo lỗi chung cho form
      setErrors((prev) => ({
        ...prev,
        general: t("report.sendError"),
      }));
    }
  };

  const reportReasons = {
    job: [
      { value: "Spam hoặc lừa đảo", label: t("report.r.spamScam") },
      { value: "Nội dung không phù hợp", label: t("report.r.inappropriateContent") },
      { value: "Thông tin sai lệch", label: t("report.r.misleading") },
      { value: "Bài đăng trùng lặp", label: t("report.r.duplicate") },
      { value: "Vấn đề về thanh toán", label: t("report.r.payment") },
      { value: "Lý do khác", label: t("report.r.other") },
    ],
    freelancer: [
      { value: "fake", label: t("report.r.fake") },
      { value: "inappropriate", label: t("report.r.behavior") },
      { value: "misleading", label: t("report.r.misleading") },
      { value: "spam", label: t("report.r.spamHarass") },
      { value: "other", label: t("report.r.other") },
    ],
    client: [
      { value: "fake", label: t("report.r.fake") },
      { value: "payment", label: t("report.r.nonPayment") },
      { value: "inappropriate", label: t("report.r.behavior") },
      { value: "misleading", label: t("report.r.misleading") },
      { value: "other", label: t("report.r.other") },
    ],
  };

  const reasons = reportReasons[itemType];

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        setFormData((prevData) => ({ ...prevData, image: file }));
        // Reset error message when file is selected
        setErrors((prev) => ({
          ...prev,
          image: "",
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setFormData({
        reason: "",
        details: "",
        image: null,
      });
      setErrors({
        reason: "",
        details: "",
        image: "",
        general: "",
      });
      setImagePreview(null);
      setIsSuccess(false);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px] overflow-y-auto max-h-[600px]">
        {!isSuccess ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-destructive" />
                {t("report.title")}
              </DialogTitle>
              <DialogDescription>
                {t("report.desc").replace("{title}", itemTitle)}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={onSubmit} className="space-y-6 pt-4">
              {errors.general && (
                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/40 text-destructive text-sm font-medium">
                  <span className="flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-2 text-destructive" />
                    {errors.general}
                  </span>
                </div>
              )}
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium mb-3">
                    {t("report.reason")} <span className="text-destructive">*</span>
                  </h4>
                  <div
                    className={`p-3 rounded-md ${errors.reason
                        ? "bg-destructive/10 border border-destructive/40"
                        : "bg-muted"
                      }`}
                  >
                    <RadioGroup
                      value={formData.reason}
                      onValueChange={handleRadioChange}
                      className="space-y-2"
                    >
                      {reasons.map((reason) => (
                        <div
                          key={reason.value}
                          className="flex items-center space-x-2"
                        >
                          <RadioGroupItem
                            value={reason.value}
                            id={reason.value}
                          />
                          <Label
                            htmlFor={reason.value}
                            className="cursor-pointer text-black"
                          >
                            {reason.label}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>
                  {errors.reason && (
                    <div className="text-sm text-destructive font-medium mt-2 p-1 flex items-center bg-destructive/10 rounded-md">
                      <AlertTriangle className="w-4 h-4 mr-2 text-destructive" />
                      {errors.reason}
                    </div>
                  )}
                </div>

                <div>
                  <Label htmlFor="details" className="text-sm font-medium">
                    {t("report.details")}{" "}
                    {isOtherReason() ? (
                      <span className="text-destructive">*</span>
                    ) : (
                      t("report.optional")
                    )}
                  </Label>
                  <Textarea
                    id="details"
                    name="details"
                    placeholder={
                      isOtherReason()
                        ? t("report.detailsOtherPh")
                        : t("report.detailsPh")
                    }
                    className={`mt-1 ${errors.details ? "border-destructive/40 ring-1 ring-destructive" : ""
                      }`}
                    rows={4}
                    value={formData.details}
                    onChange={handleInputChange}
                  />
                  {errors.details && (
                    <div className="text-sm text-destructive font-medium mt-1 p-2 bg-destructive/10 rounded border border-destructive/40">
                      <span className="flex items-center">
                        <AlertTriangle className="w-4 h-4 mr-2 text-destructive" />
                        {errors.details}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="image"
                    className={errors.image ? "text-destructive font-medium" : ""}
                  >
                    {t("report.image")} <span className="text-destructive">*</span>
                  </Label>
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
                        className={`w-full ${errors.image
                            ? "border-destructive text-destructive hover:bg-destructive/10"
                            : ""
                          }`}
                        onClick={() =>
                          document.getElementById("image")?.click()
                        }
                      >
                        <Upload className="mr-2 h-4 w-4" />
                        {formData.image ? t("report.changeImage") : t("pf.uploadImage")}
                      </Button>
                    </div>
                    {imagePreview ? (
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg border w-[100px]">
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="object-contain w-full h-full"
                        />
                      </div>
                    ) : (
                      <div
                        className={`rounded-md p-2 text-sm ${errors.image
                            ? "bg-destructive/10 text-destructive font-medium border border-destructive/40"
                            : "bg-muted text-muted-foreground"
                          }`}
                      >
                        {errors.image ? (
                          <span className="flex items-center">
                            <AlertTriangle className="w-4 h-4 mr-2 text-destructive" />
                            {errors.image}
                          </span>
                        ) : (
                          t("report.imageHint")
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-warning/10 p-3 rounded-md flex gap-2">
                  <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-warning-700 dark:text-warning dark:text-warning">
                    {t("report.warning")}
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={isSubmitting}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? t("report.sending") : t("report.send")}
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <div className="py-12 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-success" />
            </div>
            <h2 className="text-xl font-semibold mb-2">
              {t("report.thanks")}
            </h2>
            <p className="text-muted-foreground mb-6">
              {t("report.thanksDesc")}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ReportDialog;
