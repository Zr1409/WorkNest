import { useEffect, useState } from "react";
import clientsService from "@/api/clientsService";
import { ProfileCover } from "./ProfileCover";

export function WorkCover({ clientId, companyName }: { clientId: number; companyName?: string }) {
  const [cover, setCover] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    clientsService.getClientDetail(clientId)
      .then(({ data }) => {
        if (!active) return;
        // Tin chỉ có clientId. Nếu có nhiều công ty, chọn đúng tên trên tin.
        const companies = data?.companies ?? [];
        const company = companies.length === 1
          ? companies[0]
          : companies.find((item) => item.companyName === companyName);
        setCover(company?.coverImage || null);
      })
      .catch(() => {
        if (active) setCover(null);
      });
    return () => {
      active = false;
    };
  }, [clientId, companyName]);

  if (!cover) return null;
  return (
    <div
      aria-hidden="true"
      className="absolute right-4 top-5 h-16 w-[calc(100%-8rem)] overflow-hidden rounded-xl sm:inset-y-3 sm:right-3 sm:h-auto sm:w-[29%] lg:w-[37%]"
    >
      <ProfileCover src={cover} className="h-full rounded-none shadow-none sm:h-full lg:h-full" />
    </div>
  );
}
