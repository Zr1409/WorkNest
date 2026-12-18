import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { useAuth } from "@/contexts/AuthContext";
import LoadingEffect from "@/components/ui/LoadingEffect";
import { useLanguage } from "@/contexts/LanguageContext";
import { getApiErrorMessage } from "@/lib/apiError";

/**
 * Nhận kết quả đăng nhập Google/GitHub. Backend chỉ gửi một mã dùng một lần (`?code=`, sống 60 giây),
 * không gửi token trên URL. Trang này đổi mã qua POST /v1/auth/oauth2/exchange:
 * - tài khoản bật 2FA → chuyển sang /login để nhập mã 6 số;
 * - còn lại → đăng nhập như bình thường.
 */
export const OAuth2Callback = () => {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();
  const started = useRef(false); // mã chỉ dùng được một lần: tránh StrictMode gọi hai lần

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const code = new URLSearchParams(window.location.search).get("code");
    // Không để mã nằm lại trên thanh địa chỉ / lịch sử trình duyệt
    window.history.replaceState(null, "", window.location.pathname);

    const run = async () => {
      if (!code) {
        setError(t("oauth.errorDesc"));
        return;
      }
      try {
        const res = await api.post("/v1/auth/oauth2/exchange", { code });
        const data = res?.data;
        if (data?.requiresMfa) {
          navigate("/login", { replace: true, state: { oauthMfa: { email: data.email, tempToken: data.tempToken } } });
          return;
        }
        await login(data);
        navigate("/face-recognize", { replace: true });
      } catch (err: unknown) {
        const reason = getApiErrorMessage(err) || t("common.unknownError");
        setError(t("oauth.failed").replace("{reason}", reason));
        notification.error({ message: t("login.errorTitle"), description: reason });
      }
    };
    run();
  }, [login, navigate, t]);

  if (error) {
    return (
      <div className="container py-16 text-center">
        <p className="text-destructive">{error}</p>
        <button type="button" className="mt-4 text-primary underline" onClick={() => navigate("/login")}>
          {t("wp.login")}
        </button>
      </div>
    );
  }
  return <LoadingEffect />;
};

export default OAuth2Callback;
