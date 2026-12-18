import AuthShell from "@/components/auth/AuthShell";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import LocationSelector from "@/pages/freelancer/settings/LocationSelector";
import { Chrome, Github, ArrowLeft, ArrowRight, AlertCircle, Eye, EyeOff } from "lucide-react";
import api from "@/api/axiosConfig";
import { notification } from "antd";
import { useAuth } from "@/contexts/AuthContext";
import addressService, { Province, Ward } from "@/api/addressService";
import validatePhoneNumber from "@/utils/phoneValidator";
import config from "@/config";
import { useLanguage } from "@/contexts/LanguageContext";
import { getApiErrorMessage } from "@/lib/apiError";

const Register = () => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"basicInfo" | "personalInfo" | "professionalInfo">("basicInfo");
  const [phoneError, setPhoneError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    role: "FREELANCER",
    firstName: "",
    lastName: "",
    phoneNumber: "",
    title: "",
    introduction: "",
  });

  // Address data
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<Province | null>(null);
  const [selectedWard, setSelectedWard] = useState<Ward | null>(null);

  const [location, setLocation] = useState<{
    lat: number | null;
    lng: number | null;
  }>({ lat: null, lng: null });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();

  const googleAuthUrl = `${config.current.OAUTH_BASE_URL}/google`;
  const githubAuthUrl = `${config.current.OAUTH_BASE_URL}/github`;

  const handlePhoneNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setFormData({ ...formData, phoneNumber: value });
    const validation = validatePhoneNumber(value, {
      acceptInternational: false,
    });

    if (!validation.isValid && value.trim() !== "") {
      setPhoneError(validation.message);
    } else {
      setPhoneError("");
    }
  };

  useEffect(() => {
    const fetchProvinces = async () => {
      const data = await addressService.getProvinces();
      setProvinces(data);
    };
    fetchProvinces();
  }, []);

  useEffect(() => {
    const fetchWards = async () => {
      if (selectedProvince) {
        const provinceDetails = await addressService.getProvinceDetails(
          selectedProvince.code
        );
        if (provinceDetails && provinceDetails.wards) {
          setWards(provinceDetails.wards);
        }
      } else {
        setWards([]);
      }
    };
    fetchWards();
  }, [selectedProvince]);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {
        /* Vị trí là tùy chọn: người dùng từ chối thì bỏ qua. */
      }
    );
  }, []);

  const handleNextTab = () => {
    if (activeTab === "basicInfo") {
      if (!formData.email || !formData.password || !formData.confirmPassword || !formData.role) {
        setError(t("register.errBasicRequired"));
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        setError(t("auth.invalidEmail"));
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setError(t("register.errPasswordMismatch"));
        return;
      }
      if (formData.password.length < 6) {
        setError(t("register.errPasswordShort"));
        return;
      }
      setError("");
      setActiveTab("personalInfo");
    } else if (activeTab === "personalInfo") {
      if (!formData.firstName || !formData.lastName) {
        setError(t("register.errNameRequired"));
        return;
      }

      if (!formData.phoneNumber) {
        setError(t("register.errPhoneRequired"));
        return;
      }

      const phoneValidation = validatePhoneNumber(formData.phoneNumber, {
        onlyVietnam: true,
      });
      if (!phoneValidation.isValid) {
        setError(phoneValidation.message);
        return;
      }

      if (!selectedProvince || !selectedWard) {
        setError(t("register.errAddressRequired"));
        return;
      }

      setError("");
      setActiveTab("professionalInfo");
    }
  };

  const handlePrevTab = () => {
    if (activeTab === "personalInfo") {
      setActiveTab("basicInfo");
    } else if (activeTab === "professionalInfo") {
      setActiveTab("personalInfo");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!formData.email || !formData.password || !formData.role) {
      setError(t("register.errAllBasic"));
      setActiveTab("basicInfo");
      return;
    }

    if (!formData.firstName || !formData.lastName || !formData.phoneNumber) {
      setError(t("register.errAllPersonal"));
      setActiveTab("personalInfo");
      return;
    }

    if (!selectedProvince || !selectedWard) {
      setError(t("register.errAddressIncomplete"));
      setActiveTab("personalInfo");
      return;
    }

    setError("");
    setLoading(true);
    const status = "Hoạt động";

    try {
      const province = selectedProvince ? selectedProvince.name : "";
      const ward = selectedWard ? selectedWard.name : "";
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { confirmPassword, ...dataToSend } = formData;

      const response = await api.post("/v1/account/register", {
        ...dataToSend,
        email: formData.email.trim(),
        province,
        ward,
        lat: location.lat || 0,
        lng: location.lng || 0,
        status,
      });

      const data = response.data;
      login({
        accessToken: data?.accessToken,
        refreshToken: data?.refreshToken,
        userId: data?.userId,
        role: data?.role,
        freelancerId: data?.freelancerId,
        clientId: data?.clientId,
        email: data?.email,
        lat: data?.lat,
        lng: data?.lng,
      });

      navigate("/face-capture");
    } catch (err: unknown) {
      const errorMessage = getApiErrorMessage(err) || t("register.failed");
      notification.error({
        message: t("register.errorTitle"),
        description: errorMessage,
      });
      setError(getApiErrorMessage(err) || t("common.tryAgainLater"));
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { id: "basicInfo", label: t("register.stepAccount") },
    { id: "personalInfo", label: t("register.stepPersonal") },
    { id: "professionalInfo", label: t("register.stepProfessional") },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === activeTab);

  return (
    <AuthShell panelTitle={t("register.panelTitle")} panelText={t("register.panelText")} formMaxWidth="md">
            {/* Header */}
            <div className="mb-6">
              <h1 className="text-title">
                {t("register.title")}
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {t("register.lead")}
              </p>
            </div>

            {/* Social Registration */}
            <div className="mb-6">
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="outline" className="h-11 w-full text-sm"><a href={googleAuthUrl}><span className="inline-flex items-center"><Chrome className="mr-2 h-4 w-4" />
                    Google</span></a></Button>
                <Button asChild variant="outline" className="h-11 w-full text-sm"><a href={githubAuthUrl}><span className="inline-flex items-center"><Github className="mr-2 h-4 w-4" />
                    GitHub</span></a></Button>
              </div>
              <div className="relative my-5">
                <Separator className="bg-border/60" />
                <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-background px-3 text-[13px] text-muted-foreground">
                  {t("register.orManual")}
                </span>
              </div>
            </div>

            {/* Step Progress Tracker */}
            <ol className="mb-6 grid grid-cols-3 gap-2">
              {steps.map((step, idx) => (
                <li key={step.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={idx > currentStepIndex}
                    aria-current={idx === currentStepIndex ? "step" : undefined}
                    onClick={() => idx < currentStepIndex && setActiveTab(step.id as typeof activeTab)}
                    className={`h-full w-full border-b-2 pb-2 text-left text-[13px] font-semibold ${
                      idx <= currentStepIndex ? "border-primary text-primary-text" : "border-border text-muted-foreground"
                    }`}
                  >
                    {idx + 1}. {step.label}
                  </button>
                </li>
              ))}
            </ol>

            {/* Error Message */}
            {error && (
              <div role="alert" className="mb-5 p-3 rounded-sm bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* TAB 1: BASIC INFO */}
            {activeTab === "basicInfo" && (
              <form noValidate onSubmit={(e) => { e.preventDefault(); handleNextTab(); }} className="space-y-4">
                <fieldset>
                  <legend className="text-sm font-medium">{t("register.roleQuestion")}</legend>
                  <div className="mt-1.5 grid grid-cols-2 gap-3">
                    {([
                      ["FREELANCER", t("help.forFreelancer"), t("role.freelancerBody")],
                      ["CLIENT", t("help.forClient"), t("role.clientBody")],
                    ] as const).map(([role, label, body]) => (
                      <button
                        key={role}
                        type="button"
                        aria-pressed={formData.role === role}
                        onClick={() => setFormData({ ...formData, role })}
                        className={`rounded-sm border p-3 text-left ${
                          formData.role === role ? "border-primary bg-primary/5" : "border-input"
                        }`}
                      >
                        <span className="block text-sm font-semibold">{label}</span>
                        <span className="mt-0.5 block text-[13px] text-muted-foreground">{body}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                {/* Email */}
                <div className="space-y-1.5">
                  <label htmlFor="reg-email" className="text-sm font-medium text-foreground">
                    Email
                  </label>
                  <div className="relative group">
                    <Input
                      type="email"
                      placeholder="ten@example.com"
                      className="h-11 rounded-sm text-sm border-border/80"
                      id="reg-email" autoComplete="email" value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label htmlFor="reg-password" className="text-sm font-medium text-foreground">
                    {t("auth.passwordLabel")}
                  </label>
                  <div className="relative group">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder={t("register.passwordPlaceholder")}
                      className="pr-10 h-11 rounded-sm text-sm border-border/80"
                      id="reg-password" autoComplete="new-password" value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-1.5">
                  <label htmlFor="reg-confirm" className="text-sm font-medium text-foreground">
                    {t("register.confirmPassword")}
                  </label>
                  <div className="relative group">
                    <Input
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder={t("register.confirmPlaceholder")}
                      className="pr-10 h-11 rounded-sm text-sm border-border/80"
                      id="reg-confirm" autoComplete="new-password" value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-pressed={showConfirmPassword} aria-label={showConfirmPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    className="w-full h-11 text-sm font-semibold"
                  >
                    {t("register.nextPersonal")}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}

            {/* TAB 2: PERSONAL INFO */}
            {activeTab === "personalInfo" && (
              <form noValidate onSubmit={(e) => { e.preventDefault(); handleNextTab(); }} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="reg-last" className="text-sm font-medium text-foreground">
                      {t("register.lastName")}
                    </label>
                    <div className="relative group">
                      <Input
                        placeholder={t("register.lastNamePlaceholder")}
                        className="h-11 rounded-sm text-sm border-border/80"
                        id="reg-last" autoComplete="family-name" value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-first" className="text-sm font-medium text-foreground">
                      {t("register.firstName")}
                    </label>
                    <div className="relative group">
                      <Input
                        placeholder="An"
                        className="h-11 rounded-sm text-sm border-border/80"
                        id="reg-first" autoComplete="given-name" value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-phone" className="text-sm font-medium text-foreground">
                    {t("register.phone")}
                  </label>
                  <div className="relative group">
                    <Input
                      type="tel"
                      placeholder="0912 345 678"
                      className="h-11 rounded-sm text-sm border-border/80"
                      id="reg-phone" autoComplete="tel" value={formData.phoneNumber}
                      onChange={handlePhoneNumberChange}
                    />
                  </div>
                  {phoneError && <p className="text-xs text-destructive mt-1">{phoneError}</p>}
                </div>

                <div className="space-y-2 pt-1">
                  <label className="text-sm font-medium text-foreground">
                    {t("register.region")}
                  </label>
                  <LocationSelector
                    provinceId={selectedProvince?.name || ""}
                    wardId={selectedWard?.name || ""}
                    onProvinceChange={(provinceName) => {
                      const province = provinces.find((p) => p.name === provinceName);
                      setSelectedProvince(province || null);
                      setSelectedWard(null);
                    }}
                    onWardChange={(wardName) => {
                      const ward = wards.find((w) => w.name === wardName);
                      setSelectedWard(ward || null);
                    }}
                    disabled={loading}
                  />
                </div>

                <div className="flex gap-3 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrevTab}
                    className="h-11 px-4 text-xs font-medium"
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                    {t("common.back")}
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 h-11 text-xs font-semibold"
                  >
                    {t("register.nextProfessional")}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}

            {/* TAB 3: PROFESSIONAL INFO */}
            {activeTab === "professionalInfo" && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reg-title" className="text-sm font-medium text-foreground">
                    {t("register.jobTitle")}
                  </label>
                  <div className="relative group">
                    <Input
                      placeholder={
                        formData.role === "FREELANCER"
                          ? t("register.jobTitleFreelancer")
                          : t("register.jobTitleClient")
                      }
                      className="h-11 rounded-sm text-sm border-border/80"
                      id="reg-title" value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-bio" className="text-sm font-medium text-foreground">
                    {t("register.bio")}
                  </label>
                  <div className="relative group">
                    <Textarea
                      placeholder={
                        formData.role === "FREELANCER"
                          ? t("register.bioFreelancer")
                          : t("register.bioClient")
                      }
                      className="min-h-[110px] rounded-sm text-sm border-border/80"
                      id="reg-bio" value={formData.introduction}
                      onChange={(e) => setFormData({ ...formData, introduction: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrevTab}
                    className="h-11 px-4 text-xs font-medium"
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                    {t("common.back")}
                  </Button>
                  <Button
                    type="submit"
                    variant="default"
                    className="flex-1 h-11 text-xs font-semibold"
                    disabled={loading}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                        {t("register.creating")}
                      </span>
                    ) : (
                      t("register.submit")
                    )}
                  </Button>
                </div>
              </form>
            )}

            {/* Login Link */}
            <div className="mt-6 pt-4 border-t border-border/50 text-center">
              <p className="text-xs text-muted-foreground">
                {t("register.haveAccount")}{" "}
                <Link to="/login" className="text-primary font-semibold hover:underline">
                  {t("register.signIn")}
                </Link>
              </p>
            </div>
    </AuthShell>
  );
};

export default Register;
