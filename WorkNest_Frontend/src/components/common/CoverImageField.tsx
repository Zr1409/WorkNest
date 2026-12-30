import { useEffect, useRef, useState } from "react";
import { ImagePlus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfileCover } from "./ProfileCover";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CoverDraft } from "@/lib/profileCover";

interface Props {
  saved?: string | null;
  draft: CoverDraft;
  onChange: (value: CoverDraft) => void;
  disabled?: boolean;
}

const formats = ["image/jpeg", "image/png", "image/webp"];

export function CoverImageField({ saved, draft, onChange, disabled }: Props) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const cover = draft === undefined ? saved : draft && preview;

  useEffect(() => {
    if (!draft) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(draft);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draft]);

  function select(file?: File) {
    if (!file) return;
    if (!formats.includes(file.type) || !file.size) {
      setError(t("clientProfile.invalidImage"));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(t("clientProfile.imageTooLarge"));
      return;
    }
    setError("");
    onChange(file);
  }

  return (
    <fieldset disabled={disabled} className="mb-6 min-w-0">
      <legend className="mb-2 text-sm font-semibold">{t("profile.cover")}</legend>
      <input
        type="file"
        ref={input}
        className="hidden"
        aria-label={t("profile.cover")}
        accept={formats.join(",")}
        onChange={(event) => {
          select(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <ProfileCover
        key={cover}
        src={cover}
        preview
        onError={() => {
          if (draft) {
            onChange(undefined);
            setError(t("clientProfile.invalidImage"));
          }
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <ImagePlus aria-hidden="true" />
          {cover ? t("profile.coverChange") : t("profile.coverUpload")}
        </Button>
        {cover && (
          <Button type="button" variant="secondary" size="sm" onClick={() => {
            setError("");
            onChange(saved ? "" : undefined);
          }}>
            <X aria-hidden="true" />
            {t("profile.coverRemove")}
          </Button>
        )}
        {draft !== undefined && saved && (
          <Button type="button" variant="ghost" size="sm" onClick={() => {
            setError("");
            onChange(undefined);
          }}>
            <RotateCcw aria-hidden="true" />
            {t("common.cancel")}
          </Button>
        )}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{t("profile.coverHint")}</p>
      {error && <p role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
    </fieldset>
  );
}
