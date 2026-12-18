import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";

const NotFound = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");

  const search = (event: FormEvent) => {
    event.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/jobs?keyword=${encodeURIComponent(q)}` : "/jobs");
  };

  return (
    <section className="bg-ink text-white">
      <div className="container py-14 lg:py-20">
        <p
          aria-hidden="true"
          className="font-display text-[72px] font-bold leading-none text-roof"
        >
          404
        </p>
        <h1 className="mt-4 text-title">{t("notfound.title")}</h1>
        <p className="mt-2 max-w-[56ch] text-ink-soft">{t("notfound.description")}</p>
        <form role="search" onSubmit={search} className="mt-6 flex max-w-xl flex-wrap gap-2">
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            aria-label={t("notfound.searchPlaceholder")}
            placeholder={t("notfound.searchPlaceholder")}
            className="h-12 min-w-0 flex-[1_1_220px] rounded-sm border-0 bg-white px-3 text-[15px] text-ink placeholder:text-secondary-500"
          />
          <Button type="submit" className="h-12">
            {t("Search")}
          </Button>
        </form>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <button type="button" onClick={() => navigate(-1)} className="underline underline-offset-4">
            {t("notfound.goBack")}
          </button>
          <Link to="/" className="underline underline-offset-4">
            {t("notfound.backHome")}
          </Link>
        </p>
      </div>
    </section>
  );
};

export default NotFound;
