import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { takeReturnTo } from "@/lib/returnTo";
import { checkFaceRegistered } from "@/lib/faceService";
import { useNavigate } from "react-router-dom";
import Webcam from "react-webcam";
import { notification } from "antd";
import { Card } from "@/components/ui/card";
import config from "@/config";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import {
  ShieldCheck,
  AlertCircle,
  Camera,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

const videoConstraints = {
  width: 400,
  height: 400,
  facingMode: "user",
};

const FaceVerification = () => {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;
  const webcamRef = useRef<Webcam>(null);
  const [hasCamera, setHasCamera] = useState(false);
  // Khóa bằng ref: không gửi lần quét mới khi lần trước chưa xong (server cần ~2 giây/lần)
  const busyRef = useRef(false);
  const navigate = useNavigate();
  const { userInfo, logout } = useAuth();
  const email = userInfo?.email;
  const [attempt, setAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    async function checkRegistration() {
      if (!email) {
        setErrorMessage(tRef.current("face.userNotFound"));
        return;
      }
      try {
        const registered = await checkFaceRegistered(email, controller.signal);
        if (!active) return;
        if (registered === null) {
          // Dịch vụ nhận diện không chạy: không giữ người dùng ở đây, cho vào thẳng ứng dụng.
          notification.info({
            message: tRef.current("face.skippedTitle"),
            description: tRef.current("face.skippedDesc"),
            key: "face-skipped",
          });
          navigate(takeReturnTo(), { replace: true });
          return;
        }
        if (!registered) {
          navigate("/face-capture", { replace: true });
          return;
        }
        setHasCamera(true);
      } catch {
        if (active) setErrorMessage(tRef.current("face.checkErrorDesc"));
      } finally {
        clearTimeout(timeout);
      }
    }
    void checkRegistration();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [attempt, email, navigate]);

  useEffect(() => {
    if (!hasCamera || !email || errorMessage) return;
    let active = true;
    let request: AbortController | undefined;
    const verifyLoop = async () => {
      if (document.hidden || !webcamRef.current || busyRef.current) return;
      const imageSrc = webcamRef.current.getScreenshot();
      if (!imageSrc) return;
      busyRef.current = true;
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        const res = await fetch(`${config.current.PY_URL}/api/verify-face`, {
          signal: controller.signal,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "ngrok-skip-browser-warning": "true",
          },
          body: JSON.stringify({ image: imageSrc, userId: email }),
        });

        if (res.status >= 500 || res.status === 429) throw new Error();
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          notification.error({
            message: tRef.current("face.notFoundTitle"),
            description: tRef.current("face.adjustCamera"),
            key: "face-verification-warning",
          });
          return;
        }
        if (data.success === true) {
          clearInterval(interval);
          notification.success({ message: tRef.current("face.success") });
          navigate(takeReturnTo(), { replace: true });
        } else {
          notification.warning({
            message: tRef.current("face.noMatchTitle"),
            description: tRef.current("face.lookStraight"),
            key: "face-verification-warning",
          });
        }
      } catch {
        if (active) setErrorMessage(tRef.current(controller.signal.aborted ? "face.serverSlow" : "face.serverDown"));
      } finally {
        clearTimeout(timeout);
        busyRef.current = false;
      }
    };
    const interval = setInterval(verifyLoop, 1500);
    return () => {
      active = false;
      request?.abort();
      clearInterval(interval);
    };
  }, [hasCamera, email, errorMessage, navigate]);

  return (
    <div className="min-h-screen py-10 md:py-16 bg-background dark:bg-background flex items-center justify-center relative overflow-hidden">
      <div className="container mx-auto px-4 max-w-xl relative z-10">
        <FadeInWhenVisible>
          <Card className="p-6 md:p-8 shadow-premium border-border/80 backdrop-blur-xl bg-card rounded-lg text-center">
            {/* Header */}
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t("face.badge")}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {t("face.verifying")}
              </h1>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                {t("face.instruction")}
              </p>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div role="alert" className="mb-4 p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center justify-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Camera Viewport with scanning animation */}
            {!errorMessage && <div className="relative max-w-[340px] mx-auto aspect-square rounded-lg overflow-hidden border-2 border-primary shadow-premium bg-ink flex items-center justify-center">
              {hasCamera ? (
                <>
                  <Webcam
                    ref={webcamRef}
                    onUserMediaError={() => setErrorMessage(t("face.cameraErrorDesc"))}
                    audio={false}
                    screenshotFormat="image/jpeg"
                    videoConstraints={videoConstraints}
                    width={340}
                    height={340}
                    className="w-full h-full object-cover"
                  />

                  {/* Scanning beam line */}
                  <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-primary/80 animate-pulse" />

                  {/* Target frame */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-52 h-64 rounded-[36px] border border-primary/50 relative">
                      <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-primary -mt-0.5 -ml-0.5" />
                      <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-primary -mt-0.5 -mr-0.5" />
                      <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-primary -mb-0.5 -ml-0.5" />
                      <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-primary -mb-0.5 -mr-0.5" />
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 p-6 text-ink-soft">
                  <Camera className="w-10 h-10 stroke-1" />
                  <p className="text-xs">{t("common.loading")}</p>
                </div>
              )}
            </div>}

            {errorMessage ? (
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <Button variant="outline" onClick={() => { logout(); navigate("/login", { replace: true }); }}>
                  {t("logout")}
                </Button>
                <Button onClick={() => {
                  setHasCamera(false);
                  setErrorMessage("");
                  setAttempt(n => n + 1);
                }}>{t("common.retry")}</Button>
              </div>
            ) : hasCamera && <div className="mt-6 flex flex-col items-center gap-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                <span>{t("face.scanning")}</span>
              </div>
              <p className="text-xs text-muted-foreground max-w-xs">
                {t("face.autoLogin")}
              </p>
            </div>}
          </Card>
        </FadeInWhenVisible>
      </div>
    </div>
  );
};

export default FaceVerification;
