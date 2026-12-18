import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/api/axiosConfig";
import { AppointmentAgenda, type AppointmentItem } from "@/components/common/AppointmentAgenda";
import { useLanguage } from "@/contexts/LanguageContext";

function readFreelancerId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.freelancerId;
  } catch {
    return undefined;
  }
}

const AppointmentList = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [freelancerId] = useState(readFreelancerId);
  const [items, setItems] = useState<AppointmentItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!freelancerId) {
      navigate("/login");
      return;
    }
    let active = true;
    setState("loading");
    api
      .get(`/v1/appointments/freelancers/${freelancerId}`)
      .then((res: { data?: unknown }) => {
        if (!active) return;
        setItems(Array.isArray(res.data) ? (res.data as AppointmentItem[]) : []);
        setState("ready");
      })
      .catch((error: unknown) => {
        console.error("Error fetching appointments:", error);
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [freelancerId, navigate, reloadKey, language]);

  return (
    <AppointmentAgenda
      title={t("fAppt.title")}
      items={items}
      state={state}
      onRetry={() => setReloadKey((key) => key + 1)}
    />
  );
};

export default AppointmentList;
