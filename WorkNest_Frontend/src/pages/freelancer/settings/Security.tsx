import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Lock,
  Key,
  ShieldCheck,
  Copy,
  Smartphone,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { notification } from "antd";
import userService from "@/api/userService";
import api from "@/api/axiosConfig";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import { useLanguage } from "@/contexts/LanguageContext";

const PASSWORD_PATTERN = /^.{6,}$/; // khớp @Size(min = 6) của ChangePasswordDTORequest
interface SecurityProps {
  onMfaStatusChange?: (enabled: boolean) => void;
}
const Security = ({ onMfaStatusChange }: SecurityProps) => {
  const { t } = useLanguage();
  // Password states
  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({
    current: "",
    new: "",
    confirm: "",
  });

  // MFA states
  const [isLoadingMfa, setIsLoadingMfa] = useState(false);
  const [isMfaEnabled, setIsMfaEnabled] = useState(false);
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [qrCodeImage, setQrCodeImage] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [setupStep, setSetupStep] = useState(1); // 1: initial, 2: scan QR, 3: verify code
  const [hasPassword, setHasPassword] = useState(true);
  const [isSettingInitialPassword, setIsSettingInitialPassword] =
    useState(false);
  const [initialPassword, setInitialPassword] = useState({
    new: "",
    confirm: "",
  });
  const [initialPasswordErrors, setInitialPasswordErrors] = useState({
    new: "",
    confirm: "",
  });
  // Dialog state for MFA disable confirmation
  const [disableDialogOpen, setDisableDialogOpen] = useState(false);

  // Get user info
  const user = JSON.parse(localStorage.getItem("userInfo") || "{}");

  // Load current MFA status
  useEffect(() => {
    if (!user?.email) return;

    const checkMfaStatus = async () => {
      try {
        const response = await api.get(
          `/v1/auth/mfa/status?email=${user.email}`
        );
        const isEnabled = response.data || false;

        setIsMfaEnabled(isEnabled);
        // Đồng bộ state với component cha ngay khi load
        if (onMfaStatusChange) {
          onMfaStatusChange(isEnabled);
        }
      } catch (err) {
        console.error("Error checking MFA status:", err);
        notification.error({
          message: t("common.error"),
          description: t("sec.mfaCheckError"),
        });
      }
    };

    checkMfaStatus();
  }, [user?.email, onMfaStatusChange, t]); // Thêm onMfaStatusChange vào dependencies

  useEffect(() => {
    if (!user?.email) return;

    const checkPasswordStatus = async () => {
      try {
        const response = await api.get(
          `/v1/account/is-password-set?email=${user.email}`
        );
        setHasPassword(response.data || false);
      } catch (err) {
        console.error("Error checking password status:", err);
        setHasPassword(true);
      }
    };

    checkPasswordStatus();
  }, [user?.email]);
  // Password change functions
  const handlePasswordChange = async (e) => {
    e.preventDefault();

    setErrors({
      current: "",
      new: "",
      confirm: "",
    });

    const userEmail = user.email;
    let hasError = false;

    if (!userEmail) {
      notification.error({
        message: t("common.error"),
        description:
          t("sec.noEmail"),
      });
      return;
    }

    if (!passwords.current) {
      setErrors((prev) => ({
        ...prev,
        current: t("sec.needCurrent"),
      }));
      hasError = true;
    }

    if (!passwords.new) {
      setErrors((prev) => ({ ...prev, new: t("sec.needNew") }));
      hasError = true;
    } else if (!PASSWORD_PATTERN.test(passwords.new)) {
      setErrors((prev) => ({
        ...prev,
        new: t("sec.minLength"),
      }));
      hasError = true;
    }

    if (!passwords.confirm) {
      setErrors((prev) => ({ ...prev, confirm: t("sec.needConfirm") }));
      hasError = true;
    } else if (passwords.new !== passwords.confirm) {
      setErrors((prev) => ({
        ...prev,
        confirm: t("sec.mismatch"),
      }));
      hasError = true;
    }

    if (hasError) return;

    // Submit password change
    try {
      setLoading(true);

      const response = await userService.changePassword({
        email: userEmail,
        currentPassword: passwords.current,
        newPassword: passwords.new,
      });

      if (response.status === 200) {
        notification.success({
          message: t("common.success"),
          description: t("sec.passwordUpdated"),
        });

        // Reset form
        setPasswords({
          current: "",
          new: "",
          confirm: "",
        });
      }
    } catch (error) {
      console.error("Error changing password:", error);

        if ((error as { response?: { status?: number } })?.response?.status === 400) {
          notification.error({
            message: t("common.error"),
            description: t("sec.wrongCurrent"),
          });
        } else {
          notification.error({
            message: t("common.error"),
            description: t("sec.updateError"),
          });
        }
      } finally {
        setLoading(false);
      }
    };
    const handleSetInitialPassword = async (e) => {
      e.preventDefault();

      setInitialPasswordErrors({
        new: "",
        confirm: "",
      });

      const userEmail = user.email;
      let hasError = false;

      if (!userEmail) {
        notification.error({
          message: t("common.error"),
          description:
            t("sec.noEmail"),
        });
        return;
      }

      if (!initialPassword.new) {
        setInitialPasswordErrors((prev) => ({
          ...prev,
          new: t("sec.needNew"),
        }));
        hasError = true;
      } else if (!PASSWORD_PATTERN.test(initialPassword.new)) {
        setInitialPasswordErrors((prev) => ({
          ...prev,
          new: t("sec.minLength"),
        }));
        hasError = true;
      }

      if (!initialPassword.confirm) {
        setInitialPasswordErrors((prev) => ({
          ...prev,
          confirm: t("sec.needConfirm"),
        }));
        hasError = true;
      } else if (initialPassword.new !== initialPassword.confirm) {
        setInitialPasswordErrors((prev) => ({
          ...prev,
          confirm: t("sec.mismatch"),
        }));
        hasError = true;
      }

      if (hasError) return;

      try {
        setLoading(true);

        // We can use the same changePassword API but with empty currentPassword
        const response = await userService.changePassword({
          email: userEmail,
          currentPassword: "", // Empty string as this is a new password setup
          newPassword: initialPassword.new,
        });

        if (response.status === 200) {
          notification.success({
            message: t("common.success"),
            description: t("sec.passwordSet"),
          });

          // Set hasPassword to true so the UI updates
          setHasPassword(true);
          setIsSettingInitialPassword(false);

          // Reset form
          setInitialPassword({
            new: "",
            confirm: "",
          });
        }
      } catch (error) {
        console.error("Error setting initial password:", error);
        notification.error({
          message: t("common.error"),
          description: t("sec.setError"),
        });
      } finally {
        setLoading(false);
      }
    };
    // MFA functions
    const handleStartSetup = async () => {
      if (!user?.email) {
        notification.error({
          message: t("common.error"),
          description: t("sec.needLogin2fa"),
        });
        return;
      }

      setIsLoadingMfa(true);

      try {
        const response = await api.post("/v1/auth/mfa/setup", {
          email: user.email,
        });
        const data = response.data;

        setQrCodeImage(data.qrCodeImage);
        setSecretKey(data.secretKey);
        setIsSetupMode(true);
        setSetupStep(2);
      } catch (err) {
        console.error("Error starting MFA setup:", err);
        notification.error({
          message: t("sec.setupError"),
          description: t("sec.setupStartError"),
        });
      } finally {
        setIsLoadingMfa(false);
      }
    };

    const copySecretKey = () => {
      navigator.clipboard.writeText(secretKey);
      notification.success({
        message: t("sec.copied"),
        description: t("sec.secretCopied"),
      });
    };

    const verifyAndEnableMfa = async () => {
      if (!verificationCode || verificationCode.length !== 6) {
        notification.warning({
          message: t("sec.invalidCode"),
          description: t("sec.enterCode"),
        });
        return;
      }

      setIsLoadingMfa(true);

      try {
        const response = await api.post("/v1/auth/mfa/verify", {
          email: user.email,
          code: verificationCode,
        });

        const isVerified = response.data.verified;

        if (isVerified) {
          notification.success({
            message: t("sec.setupOk"),
            description: t("sec.enabledDesc"),
          });

          setIsMfaEnabled(true);
          if (onMfaStatusChange) {
            onMfaStatusChange(true);
          }
          setIsSetupMode(false);
          setSetupStep(1);
          setVerificationCode("");
        } else {
          notification.error({
            message: t("sec.verifyFailed"),
            description: t("sec.wrongCode"),
          });
        }
      } catch (err) {
        console.error("Error verifying MFA code:", err);
        notification.error({
          message: t("sec.verifyError"),
          description: (err as { response?: { data?: { message?: string } } })?.response?.data?.message || t("sec.cannotVerify"),
        });
      } finally {
        setIsLoadingMfa(false);
      }
    };

    // Show disable MFA dialog
    const showDisableDialog = () => {
      setDisableDialogOpen(true);
    };

    // Hide disable MFA dialog
    const hideDisableDialog = () => {
      setDisableDialogOpen(false);
    };

    // Disable MFA function, now triggered from Dialog
    const handleDisableMfa = async () => {
      setIsLoadingMfa(true);
      hideDisableDialog();

      try {
        await api.post(`/v1/auth/mfa/disable?email=${user.email}`);

        notification.success({
          message: t("sec.disabledTitle"),
          description: t("sec.disabledDesc"),
        });

        setIsMfaEnabled(false);
        if (onMfaStatusChange) {
          onMfaStatusChange(false);
        }
      } catch (err) {
        console.error("Error disabling MFA:", err);
        notification.error({
          message: t("common.error"),
          description: t("sec.disableError"),
        });
      } finally {
        setIsLoadingMfa(false);
      }
    };

    const handleCancelSetup = () => {
      setIsSetupMode(false);
      setSetupStep(1);
      setVerificationCode("");
      setQrCodeImage("");
      setSecretKey("");
    };

    const handleNextStep = () => {
      setSetupStep(3);
    };

    const handlePreviousStep = () => {
      setSetupStep(2);
    };
    const renderInitialPasswordSetup = () => {
      return (
        <FadeInWhenVisible>
          <Card className="shadow-none">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <Key className="w-5 h-5 text-primary" />
                <CardTitle>{t("sec.setPasswordTitle")}</CardTitle>
              </div>
              <CardDescription>
                {t("sec.noPasswordDesc")}
              </CardDescription>
            </CardHeader>

            <CardContent>
              {!isSettingInitialPassword ? (
                <div className="flex flex-col items-center space-y-6 py-4">
                  <div className="rounded-full bg-primary/10 p-6">
                    <Lock size={48} className="text-muted-foreground" />
                  </div>

                  <div className="text-center">
                    <h3 className="text-xl font-medium mb-2">
                      {t("sec.protectTitle")}
                    </h3>
                    <p className="text-muted-foreground">
                      {t("sec.protectDesc")}
                    </p>
                  </div>

                  <Button onClick={() => setIsSettingInitialPassword(true)}>
                    {t("sec.setPasswordTitle")}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSetInitialPassword} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t("sec.newPassword")}</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input aria-label={t("sec.newPassword")}
                        type="password"
                        className="pl-10"
                        value={initialPassword.new}
                        onChange={(e) =>
                          setInitialPassword({
                            ...initialPassword,
                            new: e.target.value,
                          })
                        }
                      />
                    </div>
                    {initialPasswordErrors.new && (
                      <p className="text-sm text-destructive mt-1">
                        {initialPasswordErrors.new}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      {t("sec.confirmNew")}
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input aria-label={t("sec.confirmNew")}
                        type="password"
                        className="pl-10"
                        value={initialPassword.confirm}
                        onChange={(e) =>
                          setInitialPassword({
                            ...initialPassword,
                            confirm: e.target.value,
                          })
                        }
                      />
                    </div>
                    {initialPasswordErrors.confirm && (
                      <p className="text-sm text-destructive mt-1">
                        {initialPasswordErrors.confirm}
                      </p>
                    )}
                  </div>

                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>{t("sec.important")}</AlertTitle>
                    <AlertDescription>
                      {t("sec.strongTip")}
                    </AlertDescription>
                  </Alert>

                  <div className="flex items-center justify-between pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsSettingInitialPassword(false)}
                    >
                      {t("common.cancel")}
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {t("postJob.processing")}
                        </>
                      ) : (
                        t("sec.setPasswordTitle")
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </FadeInWhenVisible>
      );
    };
    // MFA UI render functions
    const renderMfaStatus = () => {
      return (
        <div className="flex flex-col items-center space-y-6 py-4">
          <div className="rounded-full bg-primary/10 p-6">
            <ShieldCheck
              size={48}
              className={
                isMfaEnabled ? "text-success" : "text-muted-foreground"
              }
            />
          </div>

          <div className="text-center">
            <h3 className="text-xl font-medium mb-2">
              {isMfaEnabled
                ? t("sec.mfaOn")
                : t("sec.mfaOff")}
            </h3>
            <p className="text-muted-foreground">
              {isMfaEnabled
                ? t("sec.mfaOnDesc")
                : t("sec.mfaOffDesc")}
            </p>
          </div>

          {isMfaEnabled ? (
            <Button onClick={showDisableDialog} disabled={isLoadingMfa}>
              {isLoadingMfa ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("postJob.processing")}
                </>
              ) : (
                t("sec.disable2fa")
              )}
            </Button>
          ) : (
            <Button className="hover:bg-primary-700" onClick={handleStartSetup} disabled={isLoadingMfa}>
              {isLoadingMfa ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("postJob.processing")}
                </>
              ) : (
                t("sec.enable2fa")
              )}
            </Button>
          )}
        </div>
      );
    };

    const renderScanQrStep = () => {
      return (
        <div className="space-y-6">
          <Alert>
            <Smartphone className="h-4 w-4" />
            <AlertTitle>{t("sec.installApp")}</AlertTitle>
            <AlertDescription>
              {t("sec.installAppDesc")}
            </AlertDescription>
          </Alert>

          <div className="flex flex-col items-center space-y-4">
            <p className="text-center text-muted-foreground">
              {t("sec.scanQr")}
            </p>

            {qrCodeImage && (
              <div className="border p-4 rounded-lg bg-white">
                <img src={qrCodeImage} alt="QR Code" width={200} height={200} />
              </div>
            )}

            <div className="relative w-full my-4">
              <Separator />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-2 text-muted-foreground text-sm">
                {t("sec.or")}
              </span>
            </div>

            <p className="text-center text-muted-foreground">
              {t("sec.enterSecret")}
            </p>

            <div className="flex items-center space-x-2 w-full max-w-xs">
              <Input
                value={secretKey}
                readOnly
                className="font-mono text-center"
              />
              <Button size="icon" variant="outline" onClick={copySecretKey}>
                <Copy size={16} />
              </Button>
            </div>
          </div>

          <div className="flex justify-between pt-4">
            <Button className="border-primary-300" variant="outline" onClick={handleCancelSetup}>
              {t("common.cancel")}
            </Button>
            <Button className="hover:bg-primary-700" onClick={handleNextStep}>{t("sec.continue")}</Button>
          </div>
        </div>
      );
    };

    const renderVerifyCodeStep = () => {
      return (
        <div className="space-y-6">
          <div className="text-center">
            <h3 className="text-lg font-medium mb-2">{t("sec.confirmSetup")}</h3>
            <p className="text-muted-foreground">
              {t("sec.confirmSetupDesc")}
            </p>
          </div>

          <div className="flex flex-col items-center space-y-4">
            <Input
              type="text"
              placeholder={t("sec.codePh")}
              value={verificationCode}
              onChange={(e) =>
                setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="text-center text-lg tracking-widest max-w-xs"
              autoFocus
              maxLength={6}
              inputMode="numeric"
              pattern="[0-9]*"
            />
          </div>

          <div className="flex justify-between pt-4">
            <Button className="border-primary-300" variant="outline" onClick={handlePreviousStep}>
              {t("common.back")}
            </Button>
            <Button className="hover:bg-primary-700"
              onClick={verifyAndEnableMfa}
              disabled={isLoadingMfa || verificationCode.length !== 6}
            >
              {isLoadingMfa ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("sec.verifying")}
                </>
              ) : (
                t("common.confirm")
              )}
            </Button>
          </div>
        </div>
      );
    };

    // Main component render
    return (
      <div className="space-y-6 mb-8">
        {/* Disable MFA Confirmation Dialog */}
        <Dialog open={disableDialogOpen} onOpenChange={setDisableDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-warning" />
                {t("sec.disable2fa")}
              </DialogTitle>
              <DialogDescription>
                {t("sec.disableWarn")}
              </DialogDescription>
            </DialogHeader>

            <div className="py-4">
              <Alert
                variant="warning"
                className="bg-warning/10 text-warning-700 dark:text-warning border-warning/40"
              >
                <AlertTriangle className="h-4 w-4 text-warning-700 dark:text-warning" />
                <AlertTitle>{t("sec.securityWarning")}</AlertTitle>
                <AlertDescription>
                  {t("sec.securityWarningDesc")}
                </AlertDescription>
              </Alert>
            </div>

            <DialogFooter className="sm:justify-between">
              <Button
                variant="outline"
                onClick={hideDisableDialog}
                className="mt-2 sm:mt-0 border-primary-300"
              >
                {t("common.cancel")}
              </Button>
              <Button
                variant="outline"
                onClick={handleDisableMfa}
                disabled={isLoadingMfa}
                className="mt-2 sm:mt-0 border-primary-300"
              >
                {isLoadingMfa ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("postJob.processing")}
                  </>
                ) : (
                  t("sec.disable2fa")
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {!hasPassword && renderInitialPasswordSetup()}

        {hasPassword && (
          <>
            <FadeInWhenVisible>
              <Card className="shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-primary" />
                    <CardTitle>{t("sec.twoFaTitle")}</CardTitle>
                  </div>
                  <CardDescription>
                    {t("sec.twoFaDesc")}
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {!isSetupMode && renderMfaStatus()}
                  {isSetupMode && setupStep === 2 && renderScanQrStep()}
                  {isSetupMode && setupStep === 3 && renderVerifyCodeStep()}
                </CardContent>

                {!isSetupMode && (
                  <div className="px-6 pb-6">
                    <Separator className="mb-4" />
                    <div className="text-sm text-muted-foreground">
                      <p className="text-center">
                        {t("sec.twoFaExplain")}
                      </p>
                    </div>
                  </div>
                )}
              </Card>
            </FadeInWhenVisible>
            <FadeInWhenVisible>
              <Card className="shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Lock className="w-5 h-5 text-primary" />
                    <CardTitle>{t("sec.changeTitle")}</CardTitle>
                  </div>
                  <CardDescription>
                    {t("sec.changeDesc")}
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  <form onSubmit={handlePasswordChange} className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        {t("sec.currentPassword")}
                      </label>
                      <div className="relative">
                        <Key className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input aria-label={t("sec.currentPassword")}
                          type="password"
                          className="pl-10"
                          value={passwords.current}
                          onChange={(e) =>
                            setPasswords({
                              ...passwords,
                              current: e.target.value,
                            })
                          }
                        />
                      </div>
                      {errors.current && (
                        <p className="text-sm text-destructive mt-1">
                          {errors.current}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">{t("sec.newPassword")}</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input aria-label={t("sec.newPassword")}
                          type="password"
                          className="pl-10"
                          value={passwords.new}
                          onChange={(e) =>
                            setPasswords({ ...passwords, new: e.target.value })
                          }
                        />
                      </div>
                      {errors.new && (
                        <p className="text-sm text-destructive mt-1">{errors.new}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        {t("sec.confirmNew")}
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input aria-label={t("sec.confirmNew")}
                          type="password"
                          className="pl-10"
                          value={passwords.confirm}
                          onChange={(e) =>
                            setPasswords({
                              ...passwords,
                              confirm: e.target.value,
                            })
                          }
                        />
                      </div>
                      {errors.confirm && (
                        <p className="text-sm text-destructive mt-1">
                          {errors.confirm}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end">
                      <Button className="hover:bg-primary-700" type="submit" disabled={loading}>
                        {loading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {t("sec.updating")}
                          </>
                        ) : (
                          t("sec.updatePassword")
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </FadeInWhenVisible>
          </>
        )}
      </div>
    );
  };

  export default Security;
