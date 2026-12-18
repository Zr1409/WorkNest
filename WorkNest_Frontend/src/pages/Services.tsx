import { Link } from "react-router-dom";
import { ArrowRight, FolderKanban, Megaphone, Package, Search, UserSearch } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Photo } from "@/components/common/Photo";
import type { PhotoName } from "@/config/assets";
import { PageHero } from "@/components/common/PageHero";
import { useDirectories } from "@/hooks/useDirectories";
import { useLanguage } from "@/contexts/LanguageContext";

/** Dịch vụ: chỉ mô tả nghiệp vụ đang có trong hệ thống, không nêu giá (giá lấy ở bảng giá). */
const Services = () => {
  const { t } = useLanguage();
  const show = useDirectories();
  const forFreelancer = show.role === "FREELANCER";
  const pageTitle = forFreelancer ? t("SearchforFreelancejobs") : t("services.title");

  const services: { title: string; body: string; to: string; action: string; photo: PhotoName; icon: LucideIcon }[] = [
    show.role === "FREELANCER"
      ? { title: t("SearchforFreelancejobs"), body: t("jobs.subtitle"), to: "/jobs", action: t("home.cta.findJobs"), photo: "jobs", icon: Search }
      : { title: t("services.post"), body: t("services.postBody"), to: "/client/post-job", action: t("nav.postJob"), photo: "employer", icon: Megaphone },
    ...(show.freelancers
      ? [{ title: t("services.find"), body: t("services.findBody"), to: "/freelancers", action: t("home.suitable.viewAll"), photo: "freelancers" as PhotoName, icon: UserSearch }]
      : []),
    { title: t("services.project"), body: t("services.projectBody"), to: "/projects", action: t("nav.projects"), photo: "management", icon: FolderKanban },
    { title: t("services.plans"), body: t("services.plansBody"), to: "/pricing", action: t("pricing"), photo: "finance", icon: Package },
  ];

  return (
    <div className="bg-background">
      <PageHero
        crumb={pageTitle}
        title={pageTitle}
        lead={forFreelancer ? t("jobs.subtitle") : t("services.lead")}
      />

      <div className="container py-8 lg:py-10">
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {services.map(({ icon: Icon, ...service }, index) => (
            <li key={service.to} className="stagger-item min-w-0" style={{ "--i": index } as React.CSSProperties}>
              <Link
                to={service.to}
                className="card-lift group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
              >
                <span className="relative block">
                  <Photo name={service.photo} sizes="(min-width: 1280px) 300px, (min-width: 640px) 50vw, 100vw" className="aspect-[16/10]" imgClassName="transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span className="absolute -bottom-6 left-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md ring-4 ring-card">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </span>
                <span className="flex flex-1 flex-col p-5 pt-9">
                  <h2 className="text-lg font-bold leading-7 group-hover:text-primary-text">{service.title}</h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{service.body}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 border-t border-border pt-4 text-sm font-semibold text-primary-text">
                    {service.action}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-muted-foreground">
          {t("services.more")}{" "}
          <Link to="/help" className="text-primary-text underline underline-offset-4">
            {t("help.title")}
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Services;
