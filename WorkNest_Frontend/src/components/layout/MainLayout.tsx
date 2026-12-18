import { NotificationProvider } from "@/contexts/NotificationProvider";
import { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ScrollToTop from '@/components/layout/ScrollToTop';
import { PageTransition } from '@/components/common/PageTransition';
import CustomChatbot from '../CustomChatbot';
import { SkipLink } from '@/components/layout/SkipLink';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { useWorkspaceRoute } from '@/hooks/useWorkspaceRoute';

interface MainLayoutProps {
  children: ReactNode;
}

const MainLayout = ({ children }: MainLayoutProps): JSX.Element => {
  const location = useLocation();
  const inWorkspace = !!useWorkspaceRoute();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground selection:bg-primary/20 selection:text-primary-text">
      <SkipLink />
      <NotificationProvider>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="relative min-w-0 flex-1 focus:outline-none">
        <WorkspaceShell>
          <PageTransition key={location.pathname}>{children}</PageTransition>
        </WorkspaceShell>
      </main>
      </NotificationProvider>
      <CustomChatbot />
      <ScrollToTop />
      {!inWorkspace && <Footer />}
    </div>
  );
};

export default MainLayout;
