import AuthShell from "@/components/auth/AuthShell";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { notification } from "antd";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import api from "@/api/axiosConfig";
import { useLanguage } from "@/contexts/LanguageContext";
import { getApiErrorMessage } from "@/lib/apiError";

type Step = "email" | "code" | "password";

const ForgotPassword = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      notification.warning({
        message: t("common.missingInfo"),
        description: t("forgot.enterEmail"),
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post(`/v1/account/send-otp?email=${encodeURIComponent(email)}`);
      if (response.status !== 200) {
        notification.error({
          message: t("common.error"),
          description: (response as { message?: string }).message || t("forgot.sendFailed"),
        });
        setIsLoading(false);
        return;
      }
      setIsLoading(false);
      setCurrentStep("code");
      notification.info({
        message: t("forgot.codeSentTitle"),
        description: t("forgot.checkInbox"),
      });
    } catch (error: unknown) {
      console.error(error);
      setIsLoading(false);
      notification.error({
        message: t("common.error"),
        description: getApiErrorMessage(error) || t("forgot.sendEmailError"),
      });
    }
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) {
      notification.warning({
        message: t("forgot.missingCode"),
        description: t("forgot.enterOtp"),
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post("/v1/account/verify-code", {
        email,
        code,
      });

      if (!response.data.success) {
        notification.warning({
          message: t("forgot.invalidCode"),
          description: t("forgot.recheckCode"),
        });
        setIsLoading(false);
        return;
      }
      setIsLoading(false);
      notification.success({
        message: t("forgot.verifiedTitle"),
        description: t("forgot.setNewPassword"),
      });
      setCurrentStep("password");
    } catch {
      setIsLoading(false);
      notification.warning({
        message: t("forgot.invalidCode"),
        description: t("forgot.codeWrongOrExpired"),
      });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!password || !confirmPassword) {
      notification.warning({
        message: t("common.missingInfo"),
        description: t("forgot.enterBothPasswords"),
      });
      return;
    }

    if (password !== confirmPassword) {
      notification.warning({
        message: t("forgot.passwordMismatchTitle"),
        description: t("forgot.recheckConfirm"),
      });
      return;
    }

    if (password.length < 6) {
      notification.warning({
        message: t("forgot.passwordShortTitle"),
        description: t("forgot.passwordShortDesc"),
      });
      return;
    }

    setIsLoading(true);

    try {
      const result = await api.post("/v1/account/reset-password", {
        email,
        newPassword: password,
        code,
      });
      // Chỉ báo thành công khi server nói đã đổi
      if (!result.data?.success) {
        setIsLoading(false);
        notification.error({ message: t("common.error"), description: t("forgot.resetError") });
        return;
      }

      setIsLoading(false);
      notification.success({
        message: t("forgot.resetSuccessTitle"),
        description: t("forgot.signInWithNew"),
      });
      navigate("/login");
    } catch (error: unknown) {
      console.error(error);
      setIsLoading(false);
      notification.error({
        message: t("common.error"),
        description: getApiErrorMessage(error) || t("forgot.resetError"),
      });
    }
  };

  const steps = [
    { id: "email", label: "Email" },
    { id: "code", label: t("forgot.stepCode") },
    { id: "password", label: t("forgot.stepPassword") },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep);

  return (
    <AuthShell panelTitle={t("forgot.panelTitle")} panelText={t("forgot.panelText")} formMaxWidth="sm">

            {/* Step Indicators */}
            <ol className="mb-6 grid grid-cols-3 gap-2">
              {steps.map((step, idx) => (
                <li
                  key={step.id}
                  aria-current={currentStep === step.id ? "step" : undefined}
                  className={`border-b-2 pb-2 text-[13px] font-semibold ${
                    idx <= currentStepIndex ? "border-primary text-primary-text" : "border-border text-muted-foreground"
                  }`}
                >
                  {idx + 1}. {step.label}
                </li>
              ))}
            </ol>

            {/* STEP 1: EMAIL */}
            {currentStep === "email" && (
              <div>
                <div className="mb-6">
                  <h1 className="mb-1 text-title">{t("forgot.title")}</h1>
                  <p className="text-xs text-muted-foreground">
                    {t("forgot.subtitle")}
                  </p>
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-email" className="text-sm font-medium text-foreground">
                      {t("auth.emailLabel")}
                    </label>
                    <div className="relative group">
                      <Input
                        type="email"
                        placeholder="ten@congty.com"
                        className="h-11 rounded-sm text-sm border-border/80"
                        id="forgot-email" autoComplete="email" value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    className="w-full h-11 text-sm font-semibold"
                    disabled={isLoading}
                  >
                    {isLoading ? t("forgot.sending") : t("forgot.sendCode")}
                  </Button>

                  <div className="text-center pt-2">
                    <Link
                      to="/login"
                      className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground font-medium transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                      {t("forgot.backToLogin")}
                    </Link>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 2: VERIFY CODE */}
            {currentStep === "code" && (
              <div>
                <div className="mb-6">
                  <h1 className="mb-1 text-title">{t("forgot.enterCodeTitle")}</h1>
                  <p className="text-xs text-muted-foreground">
                    {t("forgot.codeSentTo")} <strong className="text-foreground">{email}</strong>
                  </p>
                </div>

                <form onSubmit={handleCodeSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-code" className="text-sm font-medium text-foreground block">
                      {t("forgot.otpLabel")}
                    </label>
                    <Input
                      type="text"
                      placeholder="000 000"
                      className="h-12 text-center text-xl font-bold tracking-widest rounded-sm"
                      id="forgot-code" inputMode="numeric" autoComplete="one-time-code" value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      maxLength={6}
                      autoFocus
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    className="w-full h-11 text-sm font-semibold"
                    disabled={isLoading}
                  >
                    {isLoading ? t("login.verifying") : t("forgot.confirmOtp")}
                  </Button>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setCurrentStep("email")}
                      className="text-xs text-muted-foreground hover:text-foreground font-medium flex items-center"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                      {t("forgot.changeEmail")}
                    </button>
                    <button
                      type="button"
                      onClick={handleEmailSubmit}
                      disabled={isLoading}
                      className="text-xs text-primary hover:underline font-semibold"
                    >
                      {t("forgot.resend")}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 3: NEW PASSWORD */}
            {currentStep === "password" && (
              <div>
                <div className="mb-6">
                  <h1 className="mb-1 text-title">{t("forgot.newPasswordTitle")}</h1>
                  <p className="text-xs text-muted-foreground">
                    {t("forgot.newPasswordSubtitle")}
                  </p>
                </div>

                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-password" className="text-sm font-medium text-foreground">
                      {t("forgot.stepPassword")}
                    </label>
                    <div className="relative group">
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder={t("register.passwordPlaceholder")}
                        className="pr-10 h-11 rounded-sm text-sm border-border/80"
                        id="forgot-password" autoComplete="new-password" value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoFocus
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

                  <div className="space-y-1.5">
                    <label htmlFor="forgot-confirm" className="text-sm font-medium text-foreground">
                      {t("forgot.confirmNewPassword")}
                    </label>
                    <div className="relative group">
                      <Input
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder={t("register.confirmPlaceholder")}
                        className="pr-10 h-11 rounded-sm text-sm border-border/80"
                        id="forgot-confirm" autoComplete="new-password" value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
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

                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    className="w-full h-11 text-sm font-semibold"
                    disabled={isLoading}
                  >
                    {isLoading ? t("forgot.updating") : t("forgot.submit")}
                  </Button>
                </form>
              </div>
            )}
    </AuthShell>
  );
};

export default ForgotPassword;
