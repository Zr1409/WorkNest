import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2, ChevronDown, CircleHelp, Mail, MapPin, Navigation, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { Photo } from "@/components/common/Photo";

// Giống chân trang
const EMAIL = "contact@worknest.io.vn";
const PHONE = "0358 768 117";
// Địa chỉ ghim trên bản đồ (người dùng chọn 2026-12-12). Nhúng Google Maps không cần khóa API.
const ADDRESS = "1 Võ Văn Ngân, Linh Chiểu, Thủ Đức, TP. Hồ Chí Minh";
const MAP_QUERY = encodeURIComponent("Trường Đại học Sư phạm Kỹ thuật TP.HCM, 1 Võ Văn Ngân, Thủ Đức");
// Ghim theo tọa độ cổng trường (tìm theo tên có lúc không ra ghim).
const MAP_PIN = "10.850632,106.771857";
const MAP_EMBED = `https://maps.google.com/maps?q=${MAP_PIN}&z=17&hl=vi&output=embed`;
const MAP_LINK = `https://www.google.com/maps/search/?api=1&query=${MAP_QUERY}`;
const FIELD =
  "mt-1.5 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 text-[15px] text-foreground transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";

/**
 * Chưa có API nhận liên hệ: soạn sẵn thư trong ứng dụng email, không báo là đã gửi và giữ nguyên nội dung.
 * Bản đồ chỉ ghim địa chỉ văn phòng cố định, không dùng vị trí của người dùng.
 */
const Contact = () => {
  const { t } = useLanguage();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [error, setError] = useState("");
  const [drafted, setDrafted] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    const subject = form.subject.trim();
    const message = form.message.trim();

    if (!name || !subject || !message) {
      setError(t("contact.errRequired"));
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(t("contact.errEmail"));
      return;
    }

    setError("");
    const senderLine = email ? `${name} (${email})` : name;
    const body = `${message}\n\n---\n${senderLine}`;
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setDrafted(true);
  };

  const change = (patch: Partial<typeof form>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setDrafted(false);
    if (error) setError("");
  };

  const channels = [
    { icon: Mail, label: t("Email"), value: EMAIL, href: `mailto:${EMAIL}` },
    { icon: Phone, label: t("Phone"), value: PHONE, href: `tel:${PHONE.replace(/\s/g, "")}` },
    { icon: MapPin, label: t("Address"), value: ADDRESS, href: MAP_LINK, external: true },
  ];

  const quickFaqs = [
    { q: t("help.password.q"), a: t("help.password.a") },
    { q: t("help.apply.q"), a: t("help.apply.a") },
    { q: t("help.pay.q"), a: t("help.pay.a") },
  ];

  return (
    <div className="bg-background">
      <nav aria-label={t("jobs.breadcrumb")} className="container pt-5 text-[13px] text-muted-foreground">
        <ol className="flex items-center gap-2">
          <li>
            <Link to="/" className="transition-colors hover:text-primary-text">
              {t("home")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-foreground">
            {t("contact")}
          </li>
        </ol>
      </nav>

      {/* Dải màu Navy kiểu Freeio contact; form bên phải đè lên mép dưới của dải từ 1024 px */}
      <div className="container pt-4">
        <div className="relative isolate overflow-hidden rounded-3xl bg-ink px-6 pb-14 pt-12 text-white shadow-card sm:px-10 lg:pb-40 lg:pt-16">
          {/* Ảnh hỗ trợ khách hàng dưới lớp phủ navy đặc (không gradient) để chữ trắng đủ tương phản */}
          <div aria-hidden="true" className="hero-photo-settle absolute inset-0 -z-10">
            <Photo name="support" sizes="(min-width: 1280px) 1216px, 100vw" priority className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0 bg-ink/75" />
          </div>
          <div className="lg:max-w-[46%]">
            <p className="text-reveal eyebrow eyebrow-on-dark" style={{ "--i": 0 } as CSSProperties}>WorkNest</p>
            <h1
              className="text-reveal mt-4 font-display text-[36px] font-bold leading-[1.1] tracking-[-.035em] lg:text-[52px]"
              style={{ "--i": 1 } as CSSProperties}
            >
              {t("contact")}
            </h1>
            <p className="text-reveal mt-4 max-w-[48ch] text-[16px] leading-7 text-white/85" style={{ "--i": 2 } as CSSProperties}>
              {t("contact.lead")}
            </p>
          </div>
        </div>
      </div>

      <div className="container grid gap-10 pb-14 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14 lg:pb-16">
        <div className="min-w-0 lg:pt-10">
          <h2 className="font-display text-[24px] font-bold leading-8 tracking-tight text-foreground">{t("contact.keepInTouch")}</h2>
          <p className="mt-2 max-w-[46ch] text-muted-foreground">{t("contact.keepInTouchLead")}</p>
          <address className="mt-6 space-y-3.5 not-italic">
            {channels.map(({ icon: Icon, label, value, href, external }) => (
              <a
                key={label}
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/45"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground dark:bg-primary/15">
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">{label}</span>
                  <span className="block break-all text-[15px] text-muted-foreground group-hover:text-primary-text">{value}</span>
                </span>
              </a>
            ))}
            <Link
              to="/help"
              className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/45"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground dark:bg-primary/15">
                <CircleHelp className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground group-hover:text-primary-text">
                  {t("help.title")}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="block text-xs text-muted-foreground">{t("help.lead")}</span>
              </span>
            </Link>
          </address>
        </div>

        <form
          onSubmit={submit}
          noValidate
          className="relative z-10 min-w-0 space-y-4 self-start rounded-2xl border border-border bg-card p-6 shadow-card-hover sm:p-8 lg:-mt-[196px]"
        >
          <h2 className="text-[22px] font-bold leading-8 text-foreground">{t("contact.compose")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-foreground">
              {t("contact.nameLabel")}
              <input
                required
                maxLength={100}
                autoComplete="name"
                value={form.name}
                onChange={(e) => change({ name: e.target.value })}
                className={`${FIELD} h-11`}
              />
            </label>
            <label className="block text-sm font-medium text-foreground">
              {t("Email")}
              <input
                type="email"
                maxLength={120}
                autoComplete="email"
                value={form.email}
                onChange={(e) => change({ email: e.target.value })}
                placeholder="email@example.com"
                className={`${FIELD} h-11`}
              />
            </label>
          </div>
          <label className="block text-sm font-medium text-foreground">
            {t("contact.subjectLabel")}
            <input
              required
              maxLength={150}
              value={form.subject}
              onChange={(e) => change({ subject: e.target.value })}
              className={`${FIELD} h-11`}
            />
          </label>
          <label className="block text-sm font-medium text-foreground">
            {t("contact.messageLabel")}
            <textarea
              required
              rows={6}
              maxLength={1500}
              value={form.message}
              onChange={(e) => change({ message: e.target.value })}
              className={`${FIELD} py-2.5`}
            />
          </label>
          <p className="text-[13px] text-muted-foreground">{t("contact.composeNote")}</p>

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full gap-2 sm:w-auto">
            <Mail className="h-4 w-4" aria-hidden="true" />
            {t("contact.openMail")}
          </Button>

          <div role="status" aria-live="polite">
            {drafted && (
              <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 p-3.5 text-sm text-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                <div>
                  <strong className="block font-semibold">{t("contact.draftTitle")}</strong>
                  <span className="text-muted-foreground">{t("contact.draftDesc")}</span>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>

      <section aria-labelledby="contact-map-title" className="container pb-14 lg:pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 id="contact-map-title" className="font-display text-[24px] font-bold leading-8 tracking-tight text-foreground">
              {t("contact.mapTitle")}
            </h2>
            <p className="mt-1 flex items-start gap-1.5 text-[15px] text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
              {ADDRESS}
            </p>
          </div>
          <Button asChild variant="outline" className="gap-2">
            <a href={MAP_LINK} target="_blank" rel="noopener noreferrer">
              <Navigation className="h-4 w-4" aria-hidden="true" />
              {t("contact.directions")}
            </a>
          </Button>
        </div>
        <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-muted shadow-card">
          <iframe
            title={t("contact.mapLabel")}
            src={MAP_EMBED}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="block h-[320px] w-full border-0 sm:h-[400px] lg:h-[440px]"
          />
        </div>
      </section>

      <section className="border-t border-border bg-card py-12 lg:py-16">
        <div className="container max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[24px] font-bold leading-8 text-foreground">{t("help.faq")}</h2>
            <Link to="/help" className="text-sm font-semibold text-primary-text hover:underline">
              {t("help.title")} →
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {quickFaqs.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-border bg-background px-5 transition-colors open:border-primary/35 open:bg-primary-50/40 dark:open:bg-primary/10"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 group-open:text-primary-text" aria-hidden="true" />
                </summary>
                <p className="max-w-[72ch] pb-4 text-sm leading-6 text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Contact;
