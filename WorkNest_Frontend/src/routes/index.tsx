import { Navigate, RouteObject } from 'react-router-dom';
import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import { lazy, Suspense } from 'react';

// Mỗi trang tải khi được mở (code splitting); chỉ trang chủ và 404 tải ngay
const About = lazy(() => import('@/pages/About'));
const Contact = lazy(() => import('@/pages/Contact'));
const Freelancers = lazy(() => import('@/pages/Freelancers'));
const FreelancerDetail = lazy(() => import('@/pages/freelancers/FreelancerDetail'));
const Jobs = lazy(() => import('@/pages/Jobs'));
const Login = lazy(() => import('@/pages/auth/Login'));
const Register = lazy(() => import('@/pages/auth/Register'));
const Settings = lazy(() => import('@/pages/freelancer/settings/Settings'));
const Pricing = lazy(() => import('@/pages/Pricing'));
const DashboardPage = lazy(() => import('@/pages/admin/dashboard'));
const FreelancersPage = lazy(() => import('@/pages/admin/freelancers'));
const EmployersPage = lazy(() => import('@/pages/admin/employers'));
const PostsPage = lazy(() => import('@/pages/admin/posts'));
const PostJob = lazy(() => import('@/pages/client/PostJob'));
const JobDetail = lazy(() => import('@/pages/jobs/JobDetail'));
const AppliedJobs = lazy(() => import('@/pages/freelancer/AppliedJobs'));
const Applicants = lazy(() => import('@/pages/client/Applicants'));
const PricingManagement = lazy(() => import('@/pages/admin/PricingManagement'));
const SavedJobs = lazy(() => import('@/pages/freelancer/SavedJobs'));
const ForgotPassword = lazy(() => import('@/pages/auth/ForgetPassword'));
const Appointment = lazy(() => import('@/pages/Appointment'));
const ClientProfile = lazy(() => import('@/pages/client/ClientProfile'));
const BannersPage = lazy(() => import('@/pages/admin/banners'));
const MessagingPage = lazy(() => import('@/pages/MessagingPage'));
const PostedJobs = lazy(() => import('@/pages/client/PostedJobs'));
const ClientDetail = lazy(() => import('@/pages/client/ClientDetail'));
const AppointmentClientList = lazy(() => import('@/pages/client/AppointmentList'));
const AppointmentFreelancerList = lazy(() => import('@/pages/freelancer/AppointmentList'));
const ChooseRole = lazy(() => import('@/pages/auth/ChooseRole'));
const Wallet = lazy(() => import('@/pages/Wallet'));
const Notifications = lazy(() => import('@/pages/Notifications'));
const Reviews = lazy(() => import('@/pages/Reviews'));
const ReportsPage = lazy(() => import('@/pages/admin/reports'));
const AccountsPage = lazy(() => import('@/pages/admin/accounts'));
const OAuth2Callback = lazy(() => import('@/pages/Oauth2Callback'));
import RouteSeo from '@/components/RouteSeo';
const Services = lazy(() => import('@/pages/Services'));
const Help = lazy(() => import('@/pages/Help'));
const ClientDashboard = lazy(() => import('@/pages/client/ClientDashboard'));
const ClientOrders = lazy(() => import('@/pages/client/ClientOrders'));
const FreelancerDashboard = lazy(() => import('@/pages/freelancer/FreelancerDashboard'));
import LegacyCompanyRedirect from '@/routes/LegacyCompanyRedirect';
const SchoolPage = lazy(() => import('@/pages/admin/SchoolPage'));
const DegreesPage = lazy(() => import('@/pages/admin/DegreesPage'));
const SkillsPage = lazy(() => import('@/pages/admin/SkillsPage'));
const CategoriesPage = lazy(() => import('@/pages/admin/CategoriesPage'));
const ChatbotManagement = lazy(() => import('@/pages/admin/ChatBotManagement'));
const PaymentResult = lazy(() => import('@/pages/payment/payment-result'));
const ReportsOfJob = lazy(() => import('@/pages/ReportsOfJob'));
const FreelancerReports = lazy(() => import('@/pages/FreelancerReports'));
const Clients = lazy(() => import('@/pages/Clients'));
const BannedAccountCallback = lazy(() => import('@/pages/BannedAccountCallback'));
const FaceCapture = lazy(() => import('@/pages/auth/FaceCapture'));
const FaceRecognize = lazy(() => import('@/pages/auth/FaceRecognize'));

import Unauthorized from '@/pages/Unauthorized';
const Blog = lazy(() => import('@/pages/Blog'));
const BlogDetail = lazy(() => import('@/pages/BlogDetail'));
const Community = lazy(() => import('@/pages/Community'));
const EmployerBrands = lazy(() => import('@/pages/EmployerBrands'));
const EmployerBrandDetail = lazy(() => import('@/pages/EmployerBrandDetail'));

// Trang dự án: tải khi cần (code splitting)
const WorkProjects = lazy(() => import('@/pages/projects/WorkProjects'));
const WorkProjectDetail = lazy(() => import('@/pages/projects/WorkProjectDetail'));
// Khung chờ khi tải trang: mượt mà, cùng bố cục với đầu trang và lưới thẻ thật
export const pageFallback = (
  <div aria-busy="true" className="page-enter min-h-[72vh] bg-background">
    <div className="border-b border-border bg-card py-10">
      <div className="container space-y-3">
        <div className="skeleton h-4 w-32 rounded-full" />
        <div className="skeleton h-8 w-64 max-w-full rounded-lg" />
        <div className="skeleton h-4 w-96 max-w-full rounded-md" />
      </div>
    </div>
    <div className="container grid gap-5 py-10 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="rounded-2xl border border-border bg-card p-5 shadow-card space-y-3">
          <div className="flex items-center gap-3">
            <div className="skeleton h-11 w-11 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-3/4 rounded" />
              <div className="skeleton h-3 w-1/2 rounded" />
            </div>
          </div>
          <div className="skeleton h-3.5 w-full rounded" />
          <div className="skeleton h-3.5 w-5/6 rounded" />
        </div>
      ))}
    </div>
  </div>
);
export const chatLayoutPaths = ['/messaging'];

export const mainRoutes: RouteObject[] = [
  {
    path: '/',
    element: <Home />
  },
  {
    path: '/freelancers',
    element: <RouteSeo titleKey="seo.freelancers.title" descKey="seo.freelancers.desc"><Freelancers /></RouteSeo>
  },
  {
    path: '/companies',
    element: <RouteSeo titleKey="seo.clients.title" descKey="seo.clients.desc"><Clients /></RouteSeo>
  },
  {
    path: '/freelancers/:id',
    element: <RouteSeo titleKey="seo.freelancers.title" descKey="seo.freelancers.desc"><FreelancerDetail /></RouteSeo>
  },
  {
    path: '/jobs',
    element: <RouteSeo titleKey="seo.jobs.title" descKey="seo.jobs.desc"><Jobs /></RouteSeo>
  },
  {
    path: '/jobs/:id',
    element: <RouteSeo titleKey="seo.jobs.title" descKey="seo.jobs.desc"><JobDetail /></RouteSeo>
  },
  {
    path: '/services',
    element: <RouteSeo titleKey="services.title" descKey="services.lead"><Services /></RouteSeo>
  },
  {
    path: '/help',
    element: <RouteSeo titleKey="help.title"><Help /></RouteSeo>
  },
  {
    path: '/community',
    element: <RouteSeo titleKey="feed.title" descKey="feed.lead"><Community /></RouteSeo>
  },
  {
    path: '/companies/brands',
    element: <RouteSeo titleKey="brands.title" descKey="brands.lead"><EmployerBrands /></RouteSeo>
  },
  {
    path: '/companies/brands/:slug',
    element: <EmployerBrandDetail />
  },
  {
    path: '/blog',
    element: <RouteSeo titleKey="landing.guides" descKey="landing.guidesLead"><Blog /></RouteSeo>
  },
  {
    path: '/blog/:slug',
    element: <BlogDetail />
  },
  {
    path: '/about',
    element: <RouteSeo titleKey="seo.about.title"><About /></RouteSeo>
  },
  {
    path: '/contact',
    element: <RouteSeo titleKey="seo.contact.title"><Contact /></RouteSeo>
  },
  {
    path: '/login',
    element: <RouteSeo titleKey="seo.login.title" noindex><Login /></RouteSeo>
  },
  {
    path: '/oauth2-callback',
    element: <RouteSeo titleKey="seo.login.title" noindex><OAuth2Callback /></RouteSeo>
  },
  {
    path: '/banned-account-callback',
    element: <RouteSeo titleKey="seo.account.title" noindex><BannedAccountCallback /></RouteSeo>
  },
  {
    path: '/choose-role',
    element: <RouteSeo titleKey="seo.register.title" noindex><ChooseRole /></RouteSeo>
  },
  {
    path: '/register',
    element: <RouteSeo titleKey="seo.register.title"><Register /></RouteSeo>
  },
  {
    path: '/settingsfreelancer',
    element: <RouteSeo titleKey="seo.account.title" noindex><Settings /></RouteSeo>
  },
  {
    path: '/pricing',
    element: <RouteSeo titleKey="seo.pricing.title" descKey="seo.pricing.desc"><Pricing /></RouteSeo>
  },
  {
    path: '/reports-job/:id',
    element: <RouteSeo titleKey="seo.account.title" noindex><ReportsOfJob /></RouteSeo>
  },
  {
    path: '/reports-freelancer',
    element: <RouteSeo titleKey="seo.account.title" noindex><FreelancerReports /></RouteSeo>
  },
  {
    path: '/client/post-job',
    element: <RouteSeo titleKey="seo.account.title" noindex><PostJob /></RouteSeo>
  },
  {
    path: '/client/profile',
    element: <RouteSeo titleKey="seo.account.title" noindex><ClientProfile /></RouteSeo>
  },
  {
    path: '/companies/:id',
    element: <RouteSeo titleKey="seo.clients.title" descKey="seo.clients.desc"><ClientDetail /></RouteSeo>
  },
  // Đường dẫn cũ (còn nằm trong thông báo và liên kết đã chia sẻ)
  {
    path: '/clients',
    element: <LegacyCompanyRedirect />
  },
  {
    path: '/clients/:id',
    element: <LegacyCompanyRedirect />
  },
  {
    path: '/client/jobs/:id',
    element: <RouteSeo titleKey="seo.jobs.title" descKey="seo.jobs.desc"><JobDetail /></RouteSeo>
  },
  {
    path: '/client/posted-jobs',
    element: <RouteSeo titleKey="seo.account.title" noindex><PostedJobs /></RouteSeo>
  },
  {
    path: '/client/applied-jobs',
    element: <RouteSeo titleKey="seo.account.title" noindex><AppliedJobs /></RouteSeo>
  },
  {
    path: '/client/applicants/:id',
    element: <RouteSeo titleKey="seo.account.title" noindex><Applicants /></RouteSeo>
  },
  {
    path: '/jobs/saved',
    element: <RouteSeo titleKey="seo.account.title" noindex><SavedJobs /></RouteSeo>
  },
  {
    path: '/saved-jobs',
    element: <Navigate to="/jobs/saved" replace />
  },
  {
    path: '/forgot-password',
    element: <RouteSeo titleKey="seo.login.title" noindex><ForgotPassword /></RouteSeo>
  },
  {
    path: '/appointment/:id',
    element: <RouteSeo titleKey="seo.account.title" noindex><Appointment /></RouteSeo>
  },
  {
    path: 'freelancer/appointment',
    element: <RouteSeo titleKey="seo.account.title" noindex><AppointmentFreelancerList /></RouteSeo>
  },
  {
    path: 'client/appointment',
    element: <RouteSeo titleKey="seo.account.title" noindex><AppointmentClientList /></RouteSeo>
  },
  {
    path: '/messaging',
    element: <RouteSeo titleKey="seo.account.title" noindex><MessagingPage /></RouteSeo>
  },
  {
    path: '/client/dashboard',
    element: <RouteSeo titleKey="nav.myDashboard" noindex><Suspense fallback={pageFallback}><ClientDashboard /></Suspense></RouteSeo>
  },
  {
    path: '/client/orders',
    element: <RouteSeo titleKey="orders.title" noindex><Suspense fallback={pageFallback}><ClientOrders /></Suspense></RouteSeo>
  },
  {
    path: '/freelancer/dashboard',
    element: <RouteSeo titleKey="nav.myDashboard" noindex><Suspense fallback={pageFallback}><FreelancerDashboard /></Suspense></RouteSeo>
  },
  {
    path: '/applications',
    element: <RouteSeo titleKey="seo.account.title" noindex><AppliedJobs /></RouteSeo>
  },
  {
    path: '/freelancer/applied-jobs',
    element: <Navigate to="/applications" replace />
  },
  {
    path: '/projects',
    element: <RouteSeo titleKey="seo.account.title" noindex><Suspense fallback={pageFallback}><WorkProjects /></Suspense></RouteSeo>
  },
  {
    path: '/projects/:id',
    element: <RouteSeo titleKey="seo.account.title" noindex><Suspense fallback={pageFallback}><WorkProjectDetail /></Suspense></RouteSeo>
  },
  {
    path: '/notifications',
    element: <RouteSeo titleKey="seo.account.title" noindex><Notifications /></RouteSeo>
  },
  {
    path: '/reviews',
    element: <RouteSeo titleKey="nav.reviews" noindex><Suspense fallback={pageFallback}><Reviews /></Suspense></RouteSeo>
  },
  {
    path: '/wallet',
    element: <RouteSeo titleKey="seo.account.title" noindex><Wallet /></RouteSeo>
  },
  {
    path: "/PaymentResult",
    element: <RouteSeo titleKey="seo.account.title" noindex><PaymentResult /></RouteSeo>,
  },
  // Đường dẫn chỉ có trong adminRoutes: báo không có quyền thay vì 404. Không thay đổi cách kiểm tra quyền.
  ...['/accounts', '/employers', '/chatbot', '/posts', '/banners', '/reports', '/schools', '/degrees', '/categories', '/skills'].map((path) => ({
    path,
    element: <RouteSeo titleKey="denied.title" noindex><Unauthorized /></RouteSeo>
  })),
  {
    path: '*',
    element: <NotFound />
  },
  {
    path: '/face-capture',
    element: <RouteSeo titleKey="seo.account.title" noindex><FaceCapture/></RouteSeo>
  },
  {
    path: '/face-recognize',
    element: <RouteSeo titleKey="seo.account.title" noindex><FaceRecognize/></RouteSeo>
  }
];

export const adminRoutes: RouteObject[] = [
  ...mainRoutes.filter(route => route.path === '/face-recognize' || route.path === '/face-capture'),
  {
    path: '/',
    element: <DashboardPage />
  },
  {
    path: '/accounts',
    element: <AccountsPage />
  },
  {
    path: '/freelancers',
    element: <FreelancersPage />
  },
  {
    path: '/employers',
    element: <EmployersPage />
  },
  {
    path: '/chatbot',
    element: <ChatbotManagement />
  },
  {
    path: '/posts',
    element: <PostsPage />
  },
  {
    path: "/pricing",
    element: <PricingManagement />
  },
  {
    path: "/banners",
    element: <BannersPage />
  },
  {
    path: '/reports',
    element: <ReportsPage />
  },
  {
    path: '/schools',
    element: <SchoolPage />
  },
  {
    path: '/degrees',
    element: <DegreesPage />
  },
  {
    path: '/categories',
    element: <CategoriesPage />
  },
  {
    path: '/skills',
    element: <SkillsPage />
  },
  {
    path: '/messaging',
    element: <RouteSeo titleKey="seo.account.title" noindex><MessagingPage /></RouteSeo>
  },
  {
    path: '*',
    element: <NotFound />
  }
];
