import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import AuthShell from "@/components/auth/AuthShell";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { useAuth } from "@/contexts/AuthContext";
import { checkFaceRegistered } from "@/lib/faceService";
import { useLanguage } from "@/contexts/LanguageContext";

const ticketKey = "worknest.chooseRole";
const ticketTtl = 30 * 60 * 1000;

// The server still validates and consumes the ticket. Only this tab's current
// history entry may restore it after refresh, never a bare email link.
function readTicket() {
  const query = new URLSearchParams(window.location.search);
  if (query.has("ticket")) return query.get("ticket") || "";
  try {
    const saved = JSON.parse(sessionStorage.getItem(ticketKey) || "null");
    if (saved?.flow && saved.flow === window.history.state?.roleFlow && saved.expires > Date.now()) {
      return saved.ticket as string;
    }
  } catch { /* Storage may be disabled. */ }
  return "";
}

function forgetTicket() {
  try { sessionStorage.removeItem(ticketKey); } catch { /* In-memory use only. */ }
}

const ChooseRole = () => {
  const { t } = useLanguage();
  const [role, setRole] = useState<"FREELANCER" | "CLIENT">("FREELANCER");
  const [ticket, setTicket] = useState(readTicket);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();
  const coords = useRef<GeolocationCoordinates | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("ticket")) {
      const flow = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
      window.history.replaceState({ ...window.history.state, roleFlow: flow }, "", window.location.pathname);
      try {
        sessionStorage.setItem(ticketKey, JSON.stringify({ flow, ticket, expires: Date.now() + ticketTtl }));
      } catch { /* Keep the ticket in memory if storage is blocked. */ }
    }
    if (!ticket || !navigator.geolocation) return;
    let active = true;
    const locate = () => {
      if (active) navigator.geolocation.getCurrentPosition(
        position => { if (active) coords.current = position.coords; },
        () => { /* Location is optional. */ },
        { timeout: 5000 },
      );
    };
    if (navigator.permissions) {
      void navigator.permissions.query({ name: "geolocation" })
        .then(result => { if (result.state !== "denied") locate(); })
        .catch(() => { /* Permission API unavailable. */ });
    } else locate();
    return () => { active = false; };
  }, [ticket]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current) return;
    if (!ticket) {
      forgetTicket();
      navigate("/login", { replace: true });
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ ticket, role });
      if (coords.current) {
        params.set("lat", String(coords.current.latitude));
        params.set("lng", String(coords.current.longitude));
      }
      const { data } = await api.post(`/v1/account/choose-role?${params}`);
      if (!data?.accessToken || !data.userId || data.role !== role) throw new Error();
      // Publishing a new session remounts the layout. Finish the async lookup
      // before login so the consumed ticket cannot be submitted a second time.
      forgetTicket();
      let registered: boolean | null | undefined;
      try {
        registered = await checkFaceRegistered(data.email, AbortSignal.timeout(8000));
      } catch {
        registered = undefined;
      }
      login(data);
      if (registered === undefined) {
        navigate("/face-recognize", { replace: true });
        return;
      }
      if (registered === false) {
        notification.info({ message: t("face.notRegisteredTitle"), description: t("face.registerPrompt") });
        navigate("/face-capture", { replace: true });
        return;
      }
      if (registered === null) {
        notification.info({ message: t("face.skippedTitle"), description: t("face.skippedDesc"), key: "face-skipped" });
      }
      if (role === "CLIENT") {
        notification.info({ message: t("common.notice"), description: t("chooseRole.verifyEmail") });
      }
      notification.success({ message: t("chooseRole.successTitle"), description: t("chooseRole.welcome") });
      navigate(role === "FREELANCER" ? "/settingsfreelancer" : "/client/profile", { replace: true });
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(t(status === 417 || status === 401 ? "chooseRole.restart" : "chooseRole.unconfirmed"));
      setTicket("");
    } finally {
      forgetTicket();
      submitting.current = false;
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
        {roles.map(([value, label, body]) => (
          <button
            key={value}
            disabled={loading || !ticket}
            type="button"
            aria-pressed={role === value}
            onClick={() => setRole(value)}
            className={`block w-full rounded-sm border p-4 text-left ${
              role === value ? "border-primary bg-primary/5" : "border-input"
            }`}
          >
            <span className="block font-semibold">{label}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
          </button>
        ))}
        {(!ticket || error) && (
          <p role="alert" className="text-sm text-destructive">
            {error || t("chooseRole.restart")}
          </p>
        )}
        <Button type="submit" className="h-11 w-full" loading={loading}>
          {t(ticket ? "chooseRole.confirm" : "wp.login")}
        </Button>
      </form>
    </AuthShell>
  );
};

export default ChooseRole;
