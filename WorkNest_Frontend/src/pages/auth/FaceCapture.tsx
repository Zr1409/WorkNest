import { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";
import Webcam from "react-webcam";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress, notification } from "antd";
import { useNavigate } from "react-router-dom";
import config from "@/config";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import {
  ScanFace,
  CheckCircle2,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

const directions = ["front", "left", "right"] as const;
type Direction = (typeof directions)[number];

const videoConstraints = {
  width: 400,
  height: 400,
  facingMode: "user",
};

const directionMessages = {
  front: "faceCapture.dirFront",
  left: "faceCapture.dirLeft",
  right: "faceCapture.dirRight",
} as const;

const FaceCapture = () => {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;
  const webcamRef = useRef<Webcam>(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [capturedImages, setCapturedImages] = useState<
    Record<Direction, string[]>
  >({
    front: [],
    left: [],
    right: [],
  });
  const [currentDirection, setCurrentDirection] = useState<Direction>("front");
  const [isCapturing, setIsCapturing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentDirectionRef = useRef<Direction>("front");
  const navigate = useNavigate();

  // Load models khi component mount
  useEffect(() => {
    const loadModels = async () => {
      try {
        await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
        await faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models");
        setModelsLoaded(true);
      } catch (error) {
        console.error("Không thể tải models:", error);
        notification.error({
          message: tRef.current("faceCapture.initError"),
          description:
            tRef.current("faceCapture.modelError"),
        });
      }
    };
    loadModels();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Cập nhật progress bar
  useEffect(() => {
    const total = directions.reduce(
      (sum, dir) => sum + capturedImages[dir].length,
      0
    );
    setProgress(Math.min((total / 9) * 100, 100));
  }, [capturedImages]);

  // Cập nhật ref khi currentDirection thay đổi
  useEffect(() => {
    currentDirectionRef.current = currentDirection;
    setMessage(t(directionMessages[currentDirection]));
  }, [currentDirection, t]);

  // Xác định hướng khuôn mặt
  const getFaceDirection = async (
    video: HTMLVideoElement
  ): Promise<Direction | null> => {
    const detection = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks(true);

    if (!detection) return null;

    const landmarks = detection.landmarks;
    const nose = landmarks.getNose();
    const jaw = landmarks.getJawOutline();

    const noseX = nose[3].x;
    const leftJawX = jaw[0].x;
    const rightJawX = jaw[16].x;

    const center = (leftJawX + rightJawX) / 2;
    const offset = noseX - center;

    if (Math.abs(offset) < 10) return "front";
    if (offset < -10) return "left";
    if (offset > 10) return "right";

    return null;
  };

  const handleStartCapture = () => {
    if (!modelsLoaded || !webcamRef.current) {
      notification.warning({
        message: t("faceCapture.notReady"),
        description: t("faceCapture.notReadyDesc"),
      });
      return;
    }

    setCapturedImages({ front: [], left: [], right: [] });
    setCurrentDirection("front");
    setMessage(t(directionMessages.front));
    setIsCapturing(true);

    intervalRef.current = setInterval(async () => {
      if (!webcamRef.current?.video) return;

      const dir = await getFaceDirection(webcamRef.current.video);
      const currentDir = currentDirectionRef.current;

      if (dir !== currentDir) return;

      setCapturedImages((prev) => {
        const currentImages = prev[currentDir];
        if (currentImages.length >= 3) return prev;

        const image = webcamRef.current!.getScreenshot();
        if (!image) return prev;

        const updated = {
          ...prev,
          [currentDir]: [...currentImages, image],
        };

        if (updated[currentDir].length === 3) {
          const nextIndex = directions.indexOf(currentDir) + 1;
          if (nextIndex < directions.length) {
            const nextDir = directions[nextIndex];
            setCurrentDirection(nextDir);
          } else {
            if (intervalRef.current) clearInterval(intervalRef.current);
            sendImagesToServer(updated);
          }
        }

        return updated;
      });
    }, 500);
  };

  const sendImagesToServer = async (images: Record<Direction, string[]>) => {
    setIsCapturing(false);
    setProcessing(true);
    setMessage(t("faceCapture.saving"));

    try {
      const userInfoStr = localStorage.getItem("userInfo");
      if (!userInfoStr) throw new Error("User info not found");
      const userInfo = JSON.parse(userInfoStr);
      const email = userInfo.email;

      const response = await fetch(
        `${config.current.PY_URL}/api/register-face`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "ngrok-skip-browser-warning": "true",
          },
          body: JSON.stringify({
            userId: email,
            images,
          }),
        }
      );

      const data = await response.json();

      if (data.success) {
        setMessage(t("faceCapture.done"));

        notification.success({
          message: t("faceCapture.doneTitle"),
          description: t("chooseRole.welcome"),
        });

        if (userInfo.freelancerId) {
          navigate("/settingsfreelancer");
        } else if (userInfo.clientId) {
          navigate("/client/profile");
        } else {
          navigate("/");
        }
      } else {
        setMessage(
          data.message ||
          t("faceCapture.noMatch")
        );
        notification.warning({
          message: t("faceCapture.verifyError"),
          description:
            data.message ||
            t("faceCapture.noMatch"),
        });
      }
    } catch (err) {
      console.error(err);
      setMessage(t("faceCapture.verifyFailed"));
      notification.error({
        message: t("api.networkTitle"),
        description: t("faceCapture.serverDown"),
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelCapture = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    setIsCapturing(false);
    setMessage("");
    setCapturedImages({ front: [], left: [], right: [] });
  };

  return (
    <div className="min-h-screen py-10 md:py-16 bg-background dark:bg-background flex items-center justify-center relative overflow-hidden">
      <div className="container mx-auto px-4 max-w-2xl relative z-10">
        <FadeInWhenVisible>
          <Card className="p-6 md:p-8 shadow-premium border-border/80 backdrop-blur-xl bg-card rounded-lg">
            {/* Header */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t("faceCapture.badge")}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {t("faceCapture.title")}
              </h1>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                {t("faceCapture.subtitle")}
              </p>
            </div>

            {/* Webcam Viewport */}
            <div className="relative max-w-[360px] mx-auto aspect-square rounded-lg overflow-hidden border-2 border-primary/20 shadow-premium bg-ink flex items-center justify-center">
              <Webcam
                ref={webcamRef}
                width={360}
                height={360}
                mirrored={true}
                screenshotFormat="image/jpeg"
                videoConstraints={videoConstraints}
                className="w-full h-full object-cover"
              />

              {/* Face scanning target HUD */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-56 h-72 rounded-[40px] border-2 border-dashed border-primary/60 relative">
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-primary -mt-0.5 -ml-0.5" />
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-primary -mt-0.5 -mr-0.5" />
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-primary -mb-0.5 -ml-0.5" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-primary -mb-0.5 -mr-0.5" />
                </div>
              </div>

              {!modelsLoaded && (
                <div className="absolute inset-0 bg-ink/80 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-white">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
                  <span className="text-xs">{t("faceCapture.loadingModel")}</span>
                </div>
              )}
            </div>

            {/* Instruction feedback */}
            <div className="mt-5 text-center">
              <div className="min-h-[28px]">
                <p className="text-sm font-semibold text-primary transition-colors">
                  {message || (modelsLoaded ? t("faceCapture.ready") : t("faceCapture.preparing"))}
                </p>
              </div>

              {/* Progress bar */}
              <div className="max-w-md mx-auto my-3">
                <Progress
                  percent={Math.round(progress)}
                  status={isCapturing || processing ? "active" : "normal"}
                  strokeColor={{ "0%": "#2563eb", "100%": "#10b981" }}
                  showInfo={false}
                />
              </div>

              {/* Step Badges */}
              <div className="flex items-center justify-center gap-2 mb-6">
                {directions.map((dir) => {
                  const count = capturedImages[dir].length;
                  const isDone = count >= 3;
                  const isCurrent = currentDirection === dir && isCapturing;

                  return (
                    <Badge
                      key={dir}
                      variant={isDone ? "success" : isCurrent ? "default" : "outline"}
                      className="text-xs gap-1 px-2.5 py-1"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      )}
                      <span>
                        {dir === "front" ? t("faceCapture.front") : dir === "left" ? t("faceCapture.turnRight") : t("faceCapture.turnLeft")} ({count}/3)
                      </span>
                    </Badge>
                  );
                })}
              </div>

              {/* Actions */}
              <div className="flex justify-center gap-3">
                {!isCapturing && !processing ? (
                  <Button
                    onClick={handleStartCapture}
                    disabled={!modelsLoaded}
                    variant="gradient"
                    size="lg"
                    className="px-8 text-sm font-semibold shadow-sm"
                  >
                    <ScanFace className="w-4 h-4 mr-2" />
                    {t("faceCapture.start")}
                  </Button>
                ) : (
                  <>
                    {isCapturing && (
                      <Button
                        onClick={handleCancelCapture}
                        variant="outline"
                        className="px-6 text-sm"
                      >
                        <RotateCcw className="w-4 h-4 mr-1.5" />
                        {t("faceCapture.cancel")}
                      </Button>
                    )}
                    <Button disabled variant="gradient" className="px-8 text-sm font-semibold">
                      <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                      {isCapturing ? t("faceCapture.tracking") : t("faceCapture.processing")}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        </FadeInWhenVisible>
      </div>
    </div>
  );
};

export default FaceCapture;
