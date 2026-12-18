import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";

/** Chỉ là màn hình thông báo. Quyền thật vẫn do backend và điều kiện route hiện có quyết định. */
const Unauthorized = ({ reason = "admin" }: { reason?: "admin" | "role" }) => {
  const { t } = useLanguage();

  return (
    <section className="bg-ink text-white">
      <div className="container py-14 lg:py-20">
        <div
          aria-hidden="true"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-white"
        >
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-title mt-6">{t("denied.title")}</h1>
        <p className="mt-2 max-w-[56ch] text-ink-soft">{t(reason === "role" ? "denied.roleDesc" : "denied.desc")}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button asChild variant="accent">
            <Link to="/login">{t("login")}</Link>
          </Button>
          <Link to="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
            {t("notfound.backHome")}
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Unauthorized;
