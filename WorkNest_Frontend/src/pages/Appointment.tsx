import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import api from "@/api/axiosConfig";

const FIELD = "mt-1.5 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";
// Cột appointments.description là varchar(255) và API chưa có cột địa điểm, nên địa điểm nằm đầu phần mô tả
const DESCRIPTION_MAX = 255;

const pad = (n: number) => String(n).padStart(2, "0");
const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function readClientId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.clientId;
  } catch {
    return undefined;
  }
}

/** Đặt lịch với ứng viên. Địa điểm do bên thuê nhập, WorkNest không có văn phòng tiếp khách mặc định. */
const Appointment = () => {
  const { t } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const [online, setOnline] = useState(true);
  const [form, setForm] = useState(() => ({
    day: toDay(new Date()),
    time: "09:00",
    duration: "30",
    topic: "",
    link: "",
    place: "",
    note: "",
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const placeLine = online ? "" : t("booking.placeLine").replace("{place}", form.place.trim());
  const noteRoom = Math.max(0, DESCRIPTION_MAX - (placeLine ? placeLine.length + 1 : 0));

  const change = (patch: Partial<typeof form>) => setForm((previous) => ({ ...previous, ...patch }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clientId = readClientId();
    if (!clientId) {
      navigate("/login");
      return;
    }
    const startTime = `${form.day}T${form.time}:00`;
    if (new Date(startTime).getTime() <= Date.now()) return setError(t("booking.past"));
    if (online && !/^https?:\/\/\S+$/i.test(form.link.trim())) return setError(t("booking.linkInvalid"));
    if (!online && !form.place.trim()) return setError(t("booking.placeRequired"));
    if (form.note.length > noteRoom) return setError(t("booking.noteLong"));

    setError("");
    setBusy(true);
    try {
      await api.post("/v1/appointments/client", {
        startTime,
        duration: Number(form.duration),
        topic: form.topic.trim(),
        type: online ? "ONLINE" : "OFFLINE",
        description: [placeLine, form.note.trim()].filter(Boolean).join("\n"),
        link: online ? form.link.trim() : "",
        clientId,
        freelancerJobId: id,
      });
      navigate("/client/appointment");
    } catch (cause) {
      console.error("Create appointment failed:", cause);
      setError(t("booking.failed"));
      setBusy(false);
    }
  };

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="together" title={t("booking.title")} lead={t("booking.lead")} />
      <div className="mt-6 max-w-3xl rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-7">
        <form onSubmit={submit} className="space-y-4">
          <div role="group" aria-label={t("booking.kind")} className="inline-flex rounded-xl border border-border bg-muted/50 p-1">
            {[true, false].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={online === value}
                onClick={() => {
                  setOnline(value);
                  setError("");
                }}
                className={`h-9 rounded-lg px-4 text-sm font-semibold transition-all ${
                  online === value ? "bg-card text-primary-text shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {value ? t("booking.online") : t("booking.offline")}
              </button>
            ))}
          </div>

          <label className="block text-sm font-medium">
            {t("booking.topic")}
            <input required maxLength={255} value={form.topic} onChange={(e) => change({ topic: e.target.value })} className={`${FIELD} h-11`} />
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block min-w-0 text-sm font-medium">
              {t("booking.day")}
              <input required type="date" min={toDay(new Date())} value={form.day} onChange={(e) => change({ day: e.target.value })} className={`${FIELD} h-11`} />
            </label>
            <label className="block min-w-0 text-sm font-medium">
              {t("booking.time")}
              <input required type="time" value={form.time} onChange={(e) => change({ time: e.target.value })} className={`${FIELD} h-11`} />
            </label>
            <label className="block min-w-0 text-sm font-medium">
              {t("booking.duration")}
              <input required type="number" min={5} max={480} value={form.duration} onChange={(e) => change({ duration: e.target.value })} className={`${FIELD} h-11`} />
            </label>
          </div>

          {online ? (
            <label className="block text-sm font-medium">
              {t("booking.link")}
              <input required type="url" maxLength={255} placeholder="https://" value={form.link} onChange={(e) => change({ link: e.target.value })} className={`${FIELD} h-11`} />
            </label>
          ) : (
            <label className="block text-sm font-medium">
              {t("booking.place")}
              <input required maxLength={120} value={form.place} onChange={(e) => change({ place: e.target.value })} className={`${FIELD} h-11`} />
            </label>
          )}

          <label className="block text-sm font-medium">
            {t("booking.note")}
            <textarea rows={4} maxLength={noteRoom} value={form.note} onChange={(e) => change({ note: e.target.value })} className={`${FIELD} py-2.5`} />
          </label>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" loading={busy}>
            {t("booking.submit")}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default Appointment;
