import AuthShell from "@/components/auth/AuthShell";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Chrome, Github, ArrowLeft, Eye, EyeOff, AlertCircle } from "lucide-react";
import api from "@/api/axiosConfig";
import config from "@/config";
import { useAuth } from "@/contexts/AuthContext";
import { notification } from "antd";
import { useLanguage } from "@/contexts/LanguageContext";
import { getApiErrorMessage } from "@/lib/apiError";

const Login = () => {
  const { t } = useLanguage();
  // Form data for initial login
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);

  // 2FA related states
  const [showMfaForm, setShowMfaForm] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [tempToken, setTempToken] = useState("");

  // UI states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // User location
  const [location, setLocation] = useState<{
    lat: number | null;
    lng: number | null;
  }>({
    lat: null,
    lng: null,
  });

  const { login } = useAuth();
  const navigate = useNavigate();
  const routerLocation = useLocation();

  // Đăng nhập Google/GitHub với tài khoản đã bật 2FA: Oauth2Callback chuyển sang đây để nhập mã 6 số
  useEffect(() => {
    const pending = (routerLocation.state as { oauthMfa?: { email: string; tempToken: string } } | null)?.oauthMfa;
    if (pending?.email && pending?.tempToken) {
      setFormData((prev) => ({ ...prev, email: pending.email }));
      setTempToken(pending.tempToken);
      setShowMfaForm(true);
      // xóa state để tải lại trang không mở lại form với phiên đã dùng
      navigate(routerLocation.pathname, { replace: true, state: null });
    }
  }, [routerLocation.state, routerLocation.pathname, navigate]);

  // Get user location on component mount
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

  // Handle initial login form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!formData.email || !formData.password) {
      setError(t("login.missingFields"));
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      setError(t("auth.invalidEmail"));
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.post("/v1/auth/login", {
        ...formData,
        email: formData.email.trim(),
        lat: location.lat || 0,
        lng: location.lng || 0,
      });

      const data = response.data;

      // Check if 2FA is required
      if (data.requiresMfa) {
        setTempToken(data.tempToken);
        setShowMfaForm(true);
        notification.info({
          message: t("login.mfaTitle"),
          description: t("login.mfaPrompt"),
        });
      } else {
        // Login successful without 2FA
        await login({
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

        navigate("/face-recognize");
      }
    } catch (err: unknown) {
      const errorMessage = getApiErrorMessage(err) || t("login.failed");
      setError(errorMessage);

      notification.error({
        message: t("login.errorTitle"),
        description: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle 2FA verification form submission
  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!mfaCode) {
      setError(t("login.enterCode"));
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.post("/v1/auth/verify-mfa", {
        email: formData.email.trim(),
        tempToken: tempToken,
        mfaCode: mfaCode,
        lat: location.lat || 0,
        lng: location.lng || 0,
      });

      const data = response.data;

      await login({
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

      setMfaCode("");
      setTempToken("");
      setShowMfaForm(false);

      navigate("/face-recognize");
    } catch (err: unknown) {
      const apiErrorMessage = getApiErrorMessage(err);
      const errorMessage = apiErrorMessage || t("login.wrongCode");
      setError(errorMessage);

      notification.error({
        message: t("login.errorTitle"),
        description: apiErrorMessage || t("login.failed"),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setShowMfaForm(false);
    setMfaCode("");
    setError("");
  };

  const googleAuthUrl = `${config.current.OAUTH_BASE_URL}/google`;
  const githubAuthUrl = `${config.current.OAUTH_BASE_URL}/github`;

  return (
    <AuthShell formMaxWidth="sm">
              {/* Header */}
              <div className="mb-7">

                <h1 className="mb-1.5 text-title">
                  {showMfaForm ? t("login.mfaHeading") : t("login.welcomeBack")}
                </h1>
                <p className="text-xs md:text-sm text-muted-foreground">
                  {showMfaForm
                    ? t("login.mfaSubtitle")
                    : t("login.subtitle")}
                </p>
              </div>

              {!showMfaForm ? (
                // Regular login form
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Email */}
                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="text-sm font-medium text-foreground">
                      {t("auth.emailLabel")}
                    </label>
                    <div className="relative group">
                      <Input
                        id="login-email"
                        type="email"
                        placeholder={t("auth.emailPlaceholder")}
                        className="h-11 rounded-sm text-sm border-border/80 focus-visible:ring-primary/25"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="text-sm font-medium text-foreground">
                        {t("auth.passwordLabel")}
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {t("login.forgotPassword")}
                      </Link>
                    </div>
                    <div className="relative group">
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        className="pr-10 h-11 rounded-sm text-sm border-border/80 focus-visible:ring-primary/25"
                        value={formData.password}
                        onChange={(e) =>
                          setFormData({ ...formData, password: e.target.value })
                        }
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                        aria-pressed={showPassword}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Error Notification */}
                  {error && (
                    <div role="alert" className="p-3 rounded-sm bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    className="w-full h-11 text-sm font-semibold"
                    disabled={loading}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                        {t("login.signingIn")}
                      </span>
                    ) : (
                      t("login.submit")
                    )}
                  </Button>
                </form>
              ) : (
                // 2FA Verification Form
                <form onSubmit={handleMfaSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <label htmlFor="login-mfa-code" className="text-sm font-medium text-foreground block">
                      {t("login.authenticatorCode")}
                    </label>
                    <div className="relative">
                      <Input
                        id="login-mfa-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000 000"
                        className="h-12 text-center text-xl font-bold tracking-widest rounded-sm"
                        value={mfaCode}
                        onChange={(e) =>
                          setMfaCode(
                            e.target.value.replace(/\D/g, "").slice(0, 6)
                          )
                        }
                        autoFocus
                        maxLength={6}
                        pattern="[0-9]*"
                        required
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-sm bg-primary/10 border border-primary/20 text-xs text-primary leading-relaxed">
                    {t("login.authenticatorHint")}
                  </div>

                  {error && (
                    <div role="alert" className="p-3 rounded-sm bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    className="w-full h-11 text-sm font-semibold"
                    disabled={loading}
                  >
                    {loading ? t("login.verifying") : t("login.confirmCode")}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full h-10 text-xs text-muted-foreground"
                    onClick={handleBackToLogin}
                    disabled={loading}
                  >
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                    {t("login.backToLogin")}
                  </Button>
                </form>
              )}

              {/* Social Login Options */}
              {!showMfaForm && (
                <>
                  <div className="relative my-6">
                    <Separator className="bg-border/60" />
                    <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-background px-3 text-[13px] text-muted-foreground">
                      {t("auth.orContinueWith")}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Button asChild variant="outline" className="h-11 w-full text-sm"><a href={googleAuthUrl}><span className="inline-flex items-center"><Chrome className="mr-2 h-4 w-4" />
                        Google</span></a></Button>
                    <Button asChild variant="outline" className="h-11 w-full text-sm"><a href={githubAuthUrl}><span className="inline-flex items-center"><Github className="mr-2 h-4 w-4" />
                        GitHub</span></a></Button>
                  </div>

                  <div className="mt-8 pt-4 border-t border-border/50 text-center">
                    <p className="text-xs text-muted-foreground">
                      {t("login.noAccount")}{" "}
                      <Link
                        to="/register"
                        className="text-primary font-semibold hover:underline"
                      >
                        {t("login.registerNow")}
                      </Link>
                    </p>
                  </div>
                </>
              )}
    </AuthShell>
  );
};

export default Login;
