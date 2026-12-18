import { useEffect, useState, type ComponentProps } from "react";
import { Link, useNavigate } from "react-router-dom";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { Button } from "@/components/ui/button";
import { AppointmentAgenda, type AppointmentItem } from "@/components/common/AppointmentAgenda";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import EditAppointmentDialog from "./EditAppointmentDialog";

type Editable = ComponentProps<typeof EditAppointmentDialog>["appointment"];

function readClientId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.clientId;
  } catch {
    return undefined;
  }
}

const AppointmentList = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [clientId] = useState(readClientId);
  const [items, setItems] = useState<AppointmentItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<Editable | null>(null);
  const [completing, setCompleting] = useState<AppointmentItem | null>(null);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    if (!clientId) {
      navigate("/login");
      return;
    }
    let active = true;
    setState("loading");
    api
      .get(`/v1/appointments/clients/${clientId}`)
      .then((res: { data?: unknown }) => {
        if (!active) return;
        if (!Array.isArray(res.data)) throw new Error("Unexpected appointments response");
        setItems(res.data as AppointmentItem[]);
        setState("ready");
      })
      .catch((error: unknown) => {
        console.error("Error fetching appointments:", error);
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [clientId, navigate, reloadKey, language]);

  const edit = (item: AppointmentItem) => {
    const valid = !Number.isNaN(new Date(item.startTime).getTime());
    // sv-SE cho chuỗi giờ địa phương dạng ISO, đúng định dạng hộp sửa cần
    const startTime = valid ? item.startTime : new Date().toLocaleString("sv-SE").replace(" ", "T");
    setEditing({ ...item, startTime } as unknown as Editable);
  };

  const complete = async () => {
    if (!completing) return;
    try {
      await api.post(`/v1/appointments/${completing.id}/complete`);
      notification.success({ message: t("agenda.completed") });
      reload();
    } catch (error) {
      console.error("Error completing appointment:", error);
      notification.error({ message: t("agenda.completeFailed") });
    }
  };

  return (
    <>
      <AppointmentAgenda
        title={t("agenda.clientTitle")}
        items={items}
        state={state}
        onRetry={reload}
        emptyAction={
          <Button asChild>
            <Link to="/client/posted-jobs">{t("nav.managePosts")}</Link>
          </Button>
        }
        actions={(item) =>
          !item.isCompleted && (
            <>
              <Button variant="outline" size="sm" onClick={() => edit(item)}>
                {t("appt.editTitle")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setCompleting(item)}>
                {t("agenda.markDone")}
              </Button>
            </>
          )
        }
      />

      {editing && (
        <EditAppointmentDialog
          appointment={editing}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          onSuccess={() => {
            setEditing(null);
            reload();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(completing)}
        onOpenChange={(open) => !open && setCompleting(null)}
        title={t("agenda.confirmDone")}
        description={completing?.topic}
        confirmLabel={t("agenda.markDone")}
        onConfirm={complete}
      />
    </>
  );
};

export default AppointmentList;
