import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import {
  Camera,
  Phone,
  MapPin,
  Loader2,
  Building,
  Trash2,
  Plus,
  User2,
  AlertCircle,
  Shield,
} from "lucide-react";
import { notification } from "antd";
import userService, { User } from "@/api/userService";
import clientService, { Company } from "@/api/clientService";
import LocationSelector from "../freelancer/settings/LocationSelector";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CircleCheck, CircleAlert, CheckCircle2, Lock } from "lucide-react";
import Security from "../freelancer/settings/Security";
import validatePhoneNumber from "@/utils/phoneValidator";
import LoadingEffect from "@/components/ui/LoadingEffect";
import { useLanguage } from "@/contexts/LanguageContext";
import { confirmDelete } from "@/lib/confirmDelete";

const ClientProfile = () => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("profile");
  const [profile, setProfile] = useState<
    User & {
      fromPrice: number;
      toPrice: number;
      typePrice: string;
    }
  >({
    id: 0,
    firstName: "",
    lastName: "",
    phoneNumber: "",
    province: null,
    ward: null,
    title: "",
    introduction: "",
    image: "",
    role: "CLIENT",
    fromPrice: 0,
    toPrice: 0,
    typePrice: "",
    status: "",
    mfaEnabled: false,
  });
  const [phoneError, setPhoneError] = useState<string>("");
  const [companyPhoneError, setCompanyPhoneError] = useState<string>("");

  const [company, setCompany] = useState<Company>({
    companyImage: "",
    companyName: "",
    address: "",
    phoneContact: "",
    industry: "",
  });
  const [completionPercentage, setCompletionPercentage] = useState<number>(0);
  const [incompleteFields, setIncompleteFields] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [companyLoading, setCompanyLoading] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [fetching, setFetching] = useState<boolean>(true);
  const [hasCompany, setHasCompany] = useState<boolean>(false);


  const userFileInputRef = useRef<HTMLInputElement>(null);
  const companyFileInputRef = useRef<HTMLInputElement>(null);

  const handleMfaStatusChange = useCallback((enabled: boolean) => {
    setProfile(prev => ({ ...prev, mfaEnabled: enabled }));
  }, []);

  const isCompanyFormValid = () => {
    return (
      company.companyName.trim() !== "" &&
      company.industry.trim() !== "" &&
      company.phoneContact.trim() !== "" &&
      company.address.trim() !== ""
    );
  };
  const userId = JSON.parse(localStorage.getItem("userInfo") || "{}").userId;
  const clientId = JSON.parse(
    localStorage.getItem("userInfo") || "{}"
  ).clientId;
  const fullName = `${profile.lastName || ""} ${profile.firstName || ""}`.trim();

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setFetching(true);
        const userResponse = await userService.getUserById(userId);
        const clientResponse = await clientService.getClientById(clientId);

        if (
          userResponse.status === 200 &&
          userResponse.data &&
          clientResponse.status === 200 &&
          clientResponse.data
        ) {
          setProfile({
            ...userResponse.data,
            fromPrice: clientResponse.data.fromPrice || 0,
            toPrice: clientResponse.data.toPrice || 0,
            typePrice: clientResponse.data.typePrice || "",
            mfaEnabled: clientResponse.data.mfaEnabled || false,
          });
        }

        // Fetch company data
        const companyResponse = await clientService.getClientCompanies(
          clientId
        );
        if (
          companyResponse.status === 200 &&
          companyResponse.data &&
          companyResponse.data.length > 0
        ) {
          setCompany(companyResponse.data[0]);
          setHasCompany(true);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
        notification.error({
          message: t("common.error"),
          description:
            t("clientProfile.loadError"),
        });
      } finally {
        setFetching(false);
      }
    };

    if (userId) {
      fetchUserData();
    }
  }, [userId, clientId, t]);
  useEffect(() => {
    // Calculate profile completion
    const calculateProfileCompletion = () => {
      const requiredFields = [
        { name: t("clientProfile.f.fullName"), value: fullName.trim() !== "" },
        { name: t("clientProfile.f.title"), value: profile.title?.trim() !== "" },
        { name: t("clientProfile.f.phone"), value: profile.phoneNumber?.trim() !== "" },
        {
          name: t("clientProfile.f.location"),
          value: profile.province !== null && profile.ward !== null,
        },
        { name: t("clientProfile.f.intro"), value: profile.introduction?.trim() !== "" },
        { name: t("clientProfile.f.avatar"), value: profile.image?.trim() !== "" },
        {
          name: t("clientProfile.f.budget"),
          value:
            profile.fromPrice > 0 &&
            profile.toPrice > 0 &&
            profile.typePrice?.trim() !== "",
        },
        { name: t("clientProfile.f.company"), value: hasCompany },
      ];

      const incomplete = requiredFields
        .filter((field) => !field.value)
        .map((field) => field.name);
      setIncompleteFields(incomplete);

      const completedCount = requiredFields.length - incomplete.length;
      const percentage = Math.round(
        (completedCount / requiredFields.length) * 100
      );
      setCompletionPercentage(percentage);
    };

    if (!fetching) {
      calculateProfileCompletion();
    }
  }, [profile, hasCompany, fullName, fetching, t]);
  const handlePhoneNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setProfile({ ...profile, phoneNumber: value });
    if (value.trim() !== "") {
      const validation = validatePhoneNumber(value, {
        onlyVietnam: true,
        acceptInternational: false,
      });

      if (!validation.isValid) {
        setPhoneError(validation.message);
      } else {
        setPhoneError("");
      }
    } else {
      setPhoneError("");
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setLoading(true);
      const userUpdateData = {
        firstName: profile.firstName,
        lastName: profile.lastName,
        phoneNumber: profile.phoneNumber,
        province: profile.province,
        ward: profile.ward,
        title: profile.title,
        introduction: profile.introduction,
        image: profile.image,
      };
      const userResponse = await userService.updateUser(userId, userUpdateData);

      const budgetUpdateData = {
        clientId: clientId,
        fromPrice: profile.fromPrice,
        toPrice: profile.toPrice,
        typePrice: profile.typePrice,
      };

      const budgetResponse = await clientService.updateClientPrice(
        budgetUpdateData
      );

      if (userResponse.status === 200 && budgetResponse.status === 200) {
        notification.success({
          message: t("common.success"),
          description: t("clientProfile.saved"),
        });
      }
    } catch (error) {
      console.error("Error updating user data or budget:", error);
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.saveError"),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCompanySubmit = async () => {
    try {
      setCompanyLoading(true);

      if (hasCompany && company.id) {
        // Update existing company
        const { companyImage, companyName, address, phoneContact, industry } = company;
        const updateResponse = await clientService.updateCompany(company.id, {
          companyImage,
          companyName,
          address,
          phoneContact,
          industry,
        });

        if (updateResponse.status === 200) {
          notification.success({
            message: t("common.success"),
            description: t("clientProfile.companyUpdated"),
          });
        }
      } else {
        // Create new company
        const createResponse = await clientService.createCompany({
          ...company,
          clientId,
        });

        if (createResponse.status === 201 && createResponse.data) {
          setCompany(createResponse.data);
          setHasCompany(true);
          notification.success({
            message: t("common.success"),
            description: t("clientProfile.companyAdded"),
          });
        }
      }
    } catch (error) {
      console.error("Error saving company data:", error);
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.companySaveError"),
      });
    } finally {
      setCompanyLoading(false);
    }
  };

  const handleDeleteCompany = async () => {
    if (!company.id) return;

    try {
      setCompanyLoading(true);
      const deleteResponse = await clientService.deleteCompany(company.id);

      if (deleteResponse.status === 204) {
        setCompany({
          companyImage: "",
          companyName: "",
          address: "",
          phoneContact: "",
          industry: "",
        });
        setHasCompany(false);
        notification.success({
          message: t("common.success"),
          description: t("clientProfile.companyDeleted"),
        });
      }
    } catch (error) {
      console.error("Error deleting company:", error);
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.companyDeleteError"),
      });
    } finally {
      setCompanyLoading(false);
    }
  };

  const handleAvatarButtonClick = (type: 'user' | 'company') => {
    if (type === 'user' && userFileInputRef.current) {
      userFileInputRef.current.click();
    }
    if (type === 'company' && companyFileInputRef.current) {
      companyFileInputRef.current.click();
    }
  };

  // Thêm hàm xử lý số điện thoại công ty
  const handleCompanyPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    setCompany({ ...company, phoneContact: value });

    if (value.trim() !== "") {
      const validation = validatePhoneNumber(value, {
        onlyVietnam: true,
        acceptInternational: false,
      });

      if (!validation.isValid) {
        setCompanyPhoneError(validation.message);
      } else {
        setCompanyPhoneError("");
      }
    } else {
      setCompanyPhoneError("");
    }
  };

  const handleUserFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];

    if (!file.type.startsWith("image/")) {
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.invalidImage"),
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.imageTooLarge"),
      });
      return;
    }

    try {
      setUploadingImage(true);
      const imageUrl = await userService.uploadImage(file, "worknest_users");
      const updateResponse = await userService.updateUserImage(userId, imageUrl);

      if (updateResponse.status === 200) {
        setProfile((prev) => ({ ...prev, image: imageUrl }));
        notification.success({
          message: t("common.success"),
          description: t("clientProfile.avatarUpdated"),
        });
      } else {
        throw new Error("Failed to update user profile with new image");
      }
    } catch (error) {
      console.error("Error uploading/updating image:", error);
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.avatarError"),
      });
    } finally {
      setUploadingImage(false);
      if (userFileInputRef.current) {
        userFileInputRef.current.value = "";
      }
    }
  };
  const handleCompanyFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];

    if (!file.type.startsWith("image/")) {
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.invalidImage"),
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.imageTooLarge"),
      });
      return;
    }

    try {
      setUploadingImage(true);

      // Upload ảnh lên storage (folder riêng cho company)
      const imageUrl = await userService.uploadImage(file, "worknest_companies");

      // Gọi API update logo công ty
      if (company.id) {
        const updateResponse = await clientService.updateImageCompany(company.id, imageUrl);

        if (updateResponse.status === 200) {
          setCompany((prev) => ({ ...prev, companyImage: imageUrl }));
          notification.success({
            message: t("common.success"),
            description: t("clientProfile.logoUpdated"),
          });
        } else {
          throw new Error("Failed to update company logo");
        }
      } else {
        // Nếu công ty chưa có, chỉ cập nhật state trước
        setCompany((prev) => ({ ...prev, companyImage: imageUrl }));
      }
    } catch (error) {
      console.error("Error uploading/updating company logo:", error);
      notification.error({
        message: t("common.error"),
        description: t("clientProfile.logoError"),
      });
    } finally {
      setUploadingImage(false);
      if (companyFileInputRef.current) {
        companyFileInputRef.current.value = "";
      }
    }
  };


  if (fetching) {
    return (
      <div className="flex justify-center items-center h-64 ">
        <LoadingEffect />
      </div>
    );
  }

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader className="mb-5" title={t("forms.clientProfileTitle")} lead={t("ws.lead.company")} />

      {/* Company Information Section */}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="min-w-0">
        <TabsList className="mb-6 flex h-auto w-full justify-start overflow-x-auto rounded-none border-0 border-b border-border bg-transparent p-0 shadow-none [scrollbar-width:none]">
          <TabsTrigger value="profile" className="flex min-h-11 shrink-0 items-center gap-2 rounded-none border-b-2 border-transparent bg-transparent px-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary-text data-[state=active]:shadow-none">
            <User2 className="w-4 h-4" />
            <span>{t("clientProfile.tabPersonal")}</span>
          </TabsTrigger>
          <TabsTrigger value="company" className="flex min-h-11 shrink-0 items-center gap-2 rounded-none border-b-2 border-transparent bg-transparent px-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary-text data-[state=active]:shadow-none">
            <Building className="w-4 h-4" />
            <span>{t("clientProfile.f.company")}</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="flex min-h-11 shrink-0 items-center gap-2 rounded-none border-b-2 border-transparent bg-transparent px-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary-text data-[state=active]:shadow-none">
            <Shield className="w-4 h-4" />
            <span>{t("clientProfile.tabSecurity")}</span>
          </TabsTrigger>
        </TabsList>

        {/* Hàng tab chạy hết chiều ngang; bên dưới, từ 1280 px: nội dung tab bên trái, thẻ hoàn thiện bên phải, cùng mốc trên */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
          {/* Profile Completion Section */}
          <Card className="h-fit rounded-2xl p-5 shadow-none xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1">
            <FadeInWhenVisible>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="text-base font-semibold">{t("clientProfile.completion")}</h2>
                <span className="text-base font-semibold tabular-nums">
                  {completionPercentage}%
                </span>
              </div>
              <Progress value={completionPercentage} aria-label={t("clientProfile.completion")} className="mb-4 h-2" />

              <div className="text-sm">
                {completionPercentage === 100 ? (
                  <div className="flex items-start gap-2 text-success-700 dark:text-success">
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p>{t("clientProfile.complete")}</p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center text-warning mb-2">
                      <CircleAlert className="h-5 w-5 mr-2 flex-shrink-0" />
                      <p>
                        {t("clientProfile.incomplete")}
                      </p>
                    </div>

                    <div className="mt-3">
                      <p className="font-medium mb-2">{t("clientProfile.missingFields")}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
                        {incompleteFields.map((field, index) => (
                          <div
                            key={index}
                            className="flex items-center rounded-lg bg-muted/60 px-3 py-2"
                          >
                            <div className="mr-2 h-2 w-2 shrink-0 rounded-full bg-warning"></div>
                            <span>{field}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </FadeInWhenVisible>
          </Card>
          <div className="min-w-0 xl:col-start-1 xl:row-start-1">

        <TabsContent value="profile" className="mt-0">
          <form onSubmit={handleSubmit}>
            <Card className="mb-6 rounded-2xl p-6">
              <FadeInWhenVisible>
                <div className="flex items-center gap-6 mb-8">
                  <div className="relative">
                    <Avatar className="w-24 h-24 border-2 border-input rounded-full">
                      {uploadingImage ? (
                        <div className="flex items-center justify-center w-full h-full bg-muted">
                          <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                      ) : (
                        <>
                          <AvatarImage
                            src={profile.image || "/placeholder-avatar.png"}
                            alt={fullName}
                          />
                          <AvatarFallback>
                            {profile.firstName?.charAt(0) || ""}
                            {profile.lastName?.charAt(0) || ""}
                          </AvatarFallback>
                        </>
                      )}
                    </Avatar>

                    <input
                      type="file"
                      ref={userFileInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handleUserFileChange}
                      disabled={uploadingImage}
                    />

                    <Button
                      size="icon"
                      aria-label={t("profile.changeAvatar")}
                      variant="secondary"
                      className="absolute bottom-0 right-0 rounded-full"
                      type="button"
                      onClick={() => handleAvatarButtonClick('user')}
                      disabled={uploadingImage}
                    >
                      {uploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">{fullName}</h2>
                    <p className="text-muted-foreground">{profile.title}</p>
                    <div
                      className={`text-sm mt-1 px-3 py-1 rounded-full inline-flex items-center gap-1.5 ${["Khóa", "Khoá", "BANNED"].includes(String(profile.status))
                        ? "bg-destructive/10 text-destructive"
                        : profile.mfaEnabled
                          ? "bg-success/10 text-success"
                          : "bg-warning/10 text-warning-700 dark:text-warning"
                        }`}
                    >
                      {["Khóa", "Khoá", "BANNED"].includes(String(profile.status)) ? (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>{t("clientProfile.locked")}</span>
                        </>
                      ) : profile.mfaEnabled ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t("clientDetail.twoFactor")}</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-4 h-4" />
                          <span>{t("clientProfile.no2fa")}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </FadeInWhenVisible>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FadeInWhenVisible delay={0.1}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t("clientProfile.lastName")}</label>
                    <Input aria-label={t("clientProfile.lastName")}
                      value={profile.lastName || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, lastName: e.target.value })
                      }
                    />
                  </div>
                </FadeInWhenVisible>

                <FadeInWhenVisible delay={0.2}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t("clientProfile.firstName")}</label>
                    <Input aria-label={t("clientProfile.firstName")}
                      value={profile.firstName || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, firstName: e.target.value })
                      }
                    />
                  </div>
                </FadeInWhenVisible>

                <FadeInWhenVisible delay={0.4}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t("clientProfile.f.phone")}</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input aria-label={t("clientProfile.f.phone")}
                        type="tel"
                        className={`pl-10 ${phoneError
                          ? "border-destructive focus-visible:ring-destructive"
                          : ""
                          }`}
                        value={profile.phoneNumber || ""}
                        onChange={handlePhoneNumberChange}
                        placeholder={t("clientProfile.phonePlaceholder")}
                      />
                    </div>
                    {phoneError && (
                      <div className="text-destructive text-xs mt-1">
                        {phoneError}
                      </div>
                    )}
                  </div>
                </FadeInWhenVisible>
                <FadeInWhenVisible delay={0.5}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t("clientProfile.f.location")}</label>
                    <LocationSelector
                      provinceId={profile.province}
                      wardId={profile.ward}
                      onProvinceChange={(provinceId) => {
                        setProfile((prev) => ({ ...prev, province: provinceId }));
                      }}
                      onWardChange={(wardId) => {
                        setProfile((prev) => ({
                          ...prev,
                          ward: wardId,
                        }));
                      }}
                      disabled={loading}
                    />
                  </div>
                </FadeInWhenVisible>
                <FadeInWhenVisible delay={0.3}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      {t("clientProfile.currentTitle")}
                    </label>
                    <Input aria-label={t("clientProfile.currentTitle")}
                      value={profile.title || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, title: e.target.value })
                      }
                    />
                  </div>
                </FadeInWhenVisible>
                <FadeInWhenVisible delay={0.9}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      {t("clientProfile.paymentType")}
                    </label>
                    <select aria-label={t("clientProfile.paymentType")}
                      className="w-full p-2 border rounded"
                      value={profile.typePrice || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, typePrice: e.target.value })
                      }
                    >
                      <option value="">{t("clientProfile.choosePayment")}</option>
                      <option value="HOURLY">{t("postJob.hourly")}</option>
                      <option value="FULL">{t("postJob.fixed")}</option>
                    </select>
                  </div>
                </FadeInWhenVisible>
                <FadeInWhenVisible delay={0.7}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      {t("clientProfile.budgetFrom")}
                    </label>
                    <Input aria-label={t("clientProfile.budgetFrom")}
                      type="number"
                      value={profile.fromPrice || ""}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          fromPrice: Number(e.target.value),
                        })
                      }
                      placeholder={t("clientProfile.budgetFromPh")}
                    />
                  </div>
                </FadeInWhenVisible>

                <FadeInWhenVisible delay={0.8}>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      {t("clientProfile.budgetTo")}
                    </label>
                    <Input aria-label={t("clientProfile.budgetTo")}
                      type="number"
                      value={profile.toPrice || ""}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          toPrice: Number(e.target.value),
                        })
                      }
                      placeholder={t("clientProfile.budgetToPh")}
                    />
                  </div>
                </FadeInWhenVisible>

                <FadeInWhenVisible delay={0.6}>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium">{t("clientProfile.f.intro")}</label>
                    <Textarea aria-label={t("clientProfile.f.intro")}
                      value={profile.introduction || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, introduction: e.target.value })
                      }
                      rows={4}
                    />
                  </div>
                </FadeInWhenVisible>
              </div>

              <div className="mt-6 flex justify-end">
                <Button className="hover:bg-primary-700" type="submit" disabled={loading || uploadingImage}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t("postJob.saving")}
                    </>
                  ) : (
                    t("clientProfile.saveChanges")
                  )}
                </Button>
              </div>
            </Card>
          </form>
        </TabsContent>

        <TabsContent value="company" className="mt-0">
          <Card className="p-6">
            <FadeInWhenVisible>
              {/* Company Logo + Title */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  {/* Logo công ty */}
                  <div className="relative">                  
                    <Avatar className="w-24 h-24 border-2 border-input rounded-full">
                      {company.companyImage ? (
                        <AvatarImage
                          src={company.companyImage}
                          alt={company.companyName || "Company logo"}
                          className="object-cover"
                        />
                      ) : (
                        <AvatarFallback>
                          <Building className="w-6 h-6 text-muted-foreground" />
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <input
                      type="file"
                      ref={companyFileInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handleCompanyFileChange}
                      disabled={uploadingImage}
                    />
                    <Button
                      size="icon"
                      aria-label={t("profile.changeAvatar")}
                      variant="secondary"
                      className="absolute bottom-0 right-0 rounded-full"
                      type="button"
                      onClick={() => handleAvatarButtonClick('company')}
                      disabled={uploadingImage}
                    >
                      {uploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                    </Button>

                  </div>

                  {/* Tiêu đề */}
                  <div className="flex items-center">                
                    <h3 className="text-xl font-bold">{t("clientProfile.f.company")}</h3>
                  </div>
                </div>

                {/* Nút Xoá */}
                {hasCompany && (
                  <Button
                    className="border-primary-300 hover:text-white hover:border-destructive/40 hover:bg-destructive/90"
                    variant="outline"
                    size="sm"
                    onClick={() => confirmDelete(handleDeleteCompany)}
                    disabled={companyLoading}
                  >
                    {companyLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4 mr-1" />
                        {t("clientProfile.delete")}
                      </>
                    )}
                  </Button>
                )}
              </div>

            </FadeInWhenVisible>


            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FadeInWhenVisible delay={0.1}>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("clientProfile.companyName")}</label>
                  <Input aria-label={t("clientProfile.companyName")}
                    value={company.companyName || ""}
                    onChange={(e) =>
                      setCompany({ ...company, companyName: e.target.value })
                    }
                    placeholder={t("clientProfile.companyNamePh")}
                  />
                </div>
              </FadeInWhenVisible>

              <FadeInWhenVisible delay={0.2}>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("clientProfile.industry")}</label>
                  <Input aria-label={t("clientProfile.industry")}
                    value={company.industry || ""}
                    onChange={(e) =>
                      setCompany({ ...company, industry: e.target.value })
                    }
                    placeholder={t("clientProfile.industryPh")}
                  />
                </div>
              </FadeInWhenVisible>

              <FadeInWhenVisible delay={0.3}>
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {t("clientProfile.contactPhone")}
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input aria-label={t("clientProfile.contactPhone")}
                      type="tel"
                      className={`pl-10 ${companyPhoneError
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                        }`}
                      value={company.phoneContact}
                      onChange={handleCompanyPhoneChange}
                      placeholder={t("clientProfile.contactPhonePh")}
                    />
                  </div>
                  {companyPhoneError && (
                    <div className="text-destructive text-xs mt-1">
                      {companyPhoneError}
                    </div>
                  )}
                </div>
              </FadeInWhenVisible>

              <FadeInWhenVisible delay={0.4}>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("clientProfile.address")}</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input aria-label={t("clientProfile.address")}
                      className="pl-10"
                      value={company.address || ""}
                      onChange={(e) =>
                        setCompany({ ...company, address: e.target.value })
                      }
                      placeholder={t("clientProfile.addressPh")}
                    />
                  </div>
                </div>
              </FadeInWhenVisible>
            </div>

            <div className="mt-6 flex justify-end">
              <Button
                className="hover:bg-primary-700"
                type="button"
                onClick={handleCompanySubmit}
                disabled={companyLoading || !isCompanyFormValid()}
              >
                {companyLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("postJob.saving")}
                  </>
                ) : hasCompany ? (
                  t("clientProfile.updateCompany")
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-1" />
                    {t("clientProfile.addCompany")}
                  </>
                )}
              </Button>
            </div>
          </Card>
        </TabsContent>
        <TabsContent value="security" className="mt-0">
          <Security onMfaStatusChange={handleMfaStatusChange} />
        </TabsContent>

          </div>
        </div>
      </Tabs>
    </div>
  );
};

export default ClientProfile;
