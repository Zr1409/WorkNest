import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import AuthShell from "@/components/auth/AuthShell";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { useAuth } from "@/contexts/AuthContext";
import { checkFaceRegistered } from "@/lib/faceService";
import { useLanguage } from "@/contexts/LanguageContext";

const ChooseRole = () => {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    email: "",
    role: "FREELANCER",
  });
  const [location, setLocation] = useState<{
    lat: number | null;
    lng: number | null;
  }>({ lat: null, lng: null });
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const locationHook = useLocation();
  const { login } = useAuth();

  useEffect(() => {
    const queryParams = new URLSearchParams(locationHook.search);
    const emailFromUrl = queryParams.get("email");
    // Vé chọn vai trò do backend cấp sau khi Google/GitHub xác thực email (dùng một lần, 30 phút)
    const ticketFromUrl = queryParams.get("ticket");
    if (ticketFromUrl) {
      setTicket(ticketFromUrl);
      window.history.replaceState(null, "", `${window.location.pathname}${emailFromUrl ? `?email=${encodeURIComponent(emailFromUrl)}` : ""}`);
    }

    if (emailFromUrl) {
      setFormData((prevData) => ({
        ...prevData,
        email: emailFromUrl,
      }));
    }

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
  }, [locationHook.search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.role) {
      setError(t("chooseRole.selectRequired"));
      return;
    }

    setError("");
    setLoading(true);

    try {
      const queryParams = new URLSearchParams({
        ticket,
        role: formData.role,
        lat: location.lat?.toString() || "",
        lng: location.lng?.toString() || "",
      });

      const response = await api.post(
        `/v1/account/choose-role?${queryParams.toString()}`
      );
      login(response.data);

      const userInfoStr = localStorage.getItem("userInfo");
      if (!userInfoStr) {
        notification.error({
          message: t("common.error"),
          description: t("face.userNotFound"),
        });
        return navigate("/login");
      }

      const userInfo = JSON.parse(userInfoStr);
      const email = userInfo.email;

      try {
        const registered = await checkFaceRegistered(email, AbortSignal.timeout(8000));
        if (registered === null) {
          // Dịch vụ nhận diện không chạy: bỏ qua bước đăng ký khuôn mặt, đi tiếp như đã đăng ký.
          notification.info({
            message: t("face.skippedTitle"),
            description: t("face.skippedDesc"),
            key: "face-skipped",
          });
        }

        if (registered === false) {
          notification.info({
            message: t("face.notRegisteredTitle"),
            description: t("face.registerPrompt"),
          });
          return navigate("/face-capture");
        } else {
          if (formData.role === "FREELANCER") {
            navigate("/settingsfreelancer");
          } else {
            navigate("/client/profile");

            notification.info({
              message: t("common.notice"),
              description: t("chooseRole.verifyEmail"),
            });
          }

          notification.success({
            message: t("chooseRole.successTitle"),
            description: t("chooseRole.welcome"),
          });
        }
      } catch (err) {
        console.error("Lỗi kiểm tra đăng ký:", err);
        notification.error({
          message: t("face.checkErrorTitle"),
          description: t("face.checkErrorDesc"),
        });
      }
    } catch {
      setError(t("common.tryAgainLater"));
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    ["FREELANCER", t("help.forFreelancer"), t("role.freelancerBody")],
    ["CLIENT", t("help.forClient"), t("role.clientBody")],
  ] as const;

  return (
    <AuthShell panelTitle={t("register.panelTitle")} panelText={t("register.panelText")} formMaxWidth="md">
      <h1 className="text-title">{t("chooseRole.title")}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t("chooseRole.lead")}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        {roles.map(([role, label, body]) => (
          <button
            key={role}
            type="button"
            aria-pressed={formData.role === role}
            onClick={() => setFormData({ ...formData, role })}
            className={`block w-full rounded-sm border p-4 text-left ${
              formData.role === role ? "border-primary bg-primary/5" : "border-input"
            }`}
          >
            <span className="block font-semibold">{label}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
          </button>
        ))}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="h-11 w-full" loading={loading}>
          {t("chooseRole.confirm")}
        </Button>
      </form>
    </AuthShell>
  );
};

export default ChooseRole;
