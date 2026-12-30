import { useState } from "react";
import { PHOTOS } from "@/config/assets";
import { cn } from "@/lib/utils";

interface ProfileCoverProps {
  src?: string | null;
  preview?: boolean;
  className?: string;
  onError?: () => void;
}

export function ProfileCover({ src, preview, className, onError }: ProfileCoverProps) {
  const [failed, setFailed] = useState<string>();
  if (!src || src === failed) return null;

  const sample = src.startsWith("/assets/worknest/")
    ? Object.values(PHOTOS).find(({ path }) => src.startsWith(`/assets/worknest/${path}-`))
    : undefined;

  return (
    <img
      src={src}
      alt=""
      className={cn(
        "block w-full object-cover shadow-md",
        preview ? "mb-3 aspect-[5/1] min-h-24 rounded-xl" : "peer h-36 rounded-2xl sm:h-48 lg:h-56",
        className,
      )}
      style={{ objectPosition: sample?.position }}
      onError={() => {
        setFailed(src);
        onError?.();
      }}
    />
  );
}
