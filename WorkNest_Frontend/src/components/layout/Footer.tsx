import { Link } from 'react-router-dom';
import { Logo, BRAND_NAME } from '@/components/common/Logo';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDirectories } from '@/hooks/useDirectories';

/*
 * Chỉ liên kết tới trang có thật. Điều khoản, quyền riêng tư, cookie và mạng xã hội được thêm lại
 * khi đã có nội dung hoặc địa chỉ chính thức (trước đây chúng trỏ về /contact và trang chủ của Facebook, X).
 */
const Footer = () => {
  const { t } = useLanguage();
  const show = useDirectories();

  return (
    <footer className="border-t-2 border-primary bg-ink text-ink-soft">
      <div className="container py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 space-y-3 md:col-span-1">
            <Logo size="md" inverted showTagline />
            <p className="max-w-xs text-sm leading-relaxed">{t('footer.tagline')}</p>
            <p className="text-sm">
              <a href="tel:+84358768117" className="block tabular-nums hover:text-white">
                0358 768 117
              </a>
              <a href="mailto:contact@worknest.io.vn" className="block break-all hover:text-white">
                contact@worknest.io.vn
              </a>
            </p>
          </div>
          <div className="space-y-3.5">
            <h2 className="text-sm font-semibold tracking-normal text-white">{t('footer.forFreelancers')}</h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/jobs" className="transition-colors hover:text-white">
                  {t('footer.findJobs')}
                </Link>
              </li>
              {show.employers && (
                <>
                  <li>
                    <Link to="/companies" className="transition-colors hover:text-white">
                      {t('nav.clients')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/companies?view=brands" className="transition-colors hover:text-white">
                      {t('brands.title')}
                    </Link>
                  </li>
                </>
              )}
              <li>
                <Link to="/community" className="transition-colors hover:text-white">
                  {t('feed.title')}
                </Link>
              </li>
              {show.role !== 'CLIENT' && (
                <li>
                  <Link to="/settingsfreelancer" className="transition-colors hover:text-white">
                    {t('footer.portfolioProfile')}
                  </Link>
                </li>
              )}
            </ul>
          </div>
          <div className="space-y-3.5">
            <h2 className="text-sm font-semibold tracking-normal text-white">{t('footer.forClients')}</h2>
            <ul className="space-y-2.5 text-sm">
              {show.role !== 'FREELANCER' && (
                <li>
                  <Link to="/client/post-job" className="transition-colors hover:text-white">
                    {t('footer.postRecruitment')}
                  </Link>
                </li>
              )}
              {show.freelancers && (
                <li>
                  <Link to="/freelancers" className="transition-colors hover:text-white">
                    {t('footer.findTalents')}
                  </Link>
                </li>
              )}
              <li>
                <Link to="/services" className="transition-colors hover:text-white">
                  {t('services.title')}
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="transition-colors hover:text-white">
                  {t('footer.servicePricing')}
                </Link>
              </li>
            </ul>
          </div>
          <div className="space-y-3.5">
            <h2 className="text-sm font-semibold tracking-normal text-white">{t('footer.supportPolicy')}</h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/help" className="transition-colors hover:text-white">
                  {t('help.title')}
                </Link>
              </li>
              <li>
                <Link to="/blog" className="transition-colors hover:text-white">
                  {t('guide.nav')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition-colors hover:text-white">
                  {t('footer.aboutWorkNest')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-white">
                  {t('contact')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-6 text-[13px] sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p>
              © {new Date().getFullYear()} {BRAND_NAME}. {t('footer.copyright')}
            </p>
            <p className="text-xs">{t('footer.currencyNote')}</p>
          </div>
          <LanguageSwitcher />
        </div>
      </div>
    </footer>
  );
};

export default Footer;
