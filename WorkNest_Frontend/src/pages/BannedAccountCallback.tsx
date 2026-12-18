import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { notification } from "antd";
import LoadingEffect from "@/components/ui/LoadingEffect";
import { tr } from "@/lib/i18n";

export const BannedAccountCallback = () => {
  const loading = true;
  const error = "";
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/login");
    notification.error({
      message: tr("banned.title"),
      description: tr("banned.desc"),
    });
  }, [navigate]);

  if (loading) {
    return <LoadingEffect />;
  }

  if (error) {
    return <div>{error}</div>;
  }

  return <div>Processing OAuth2 Callback...</div>;
};

export default BannedAccountCallback;
