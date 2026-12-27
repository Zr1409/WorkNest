import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { ThemeProvider, useTheme } from '@/components/theme-provider';
import { AntdBridge } from '@/lib/antd';
import MainLayout from '@/components/layout/MainLayout';
import { adminRoutes, mainRoutes, chatLayoutPaths, pageFallback } from '@/routes';
import { Suspense } from 'react';
import AdminLayout from './components/layout/AdminLayout';
import ChatLayout from './components/layout/ChatLayout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { RouteGate, SessionProblem } from './routes/RouteGate';
import { rolesFor } from './routes/access';
import ChatNotificationManager from './components/layout/ChatNotificationManager';
import { AppErrorBoundary } from './components/common/AppErrorBoundary';
import { RouteProgressBar } from './components/common/RouteProgressBar';
import { MessageProvider } from './pages/ChatComponents/MessageContext';

const AuthenticatedNotifications = () => {
  const { isLoggedIn } = useAuth();
  return isLoggedIn ? <ChatNotificationManager /> : null;
};

const ThemedToaster = () => {
  const { theme } = useTheme();
  const resolvedTheme =
    theme === 'dark' || theme === 'light' ? theme : 'system';
  return (
    <Toaster
      theme={resolvedTheme}
      richColors
      closeButton
      position="bottom-right"
      offset={{ bottom: 84, right: 16 }}
      mobileOffset={{ bottom: 84, right: 12 }}
      toastOptions={{
        className: 'rounded-md border-border font-sans shadow-lg',
      }}
    />
  );
};

const AppRoutes = () => {
  const location = useLocation();
  const { session, faceStep } = useAuth();
  const adminRole = session.status === 'verified' && session.role === 'ADMIN';

  const usesChatLayout = chatLayoutPaths.some(
    (path) => location.pathname === path
  );

  // Chưa biết vai trò thì chưa dựng bộ route nào, vì Admin và trang chính dùng chung đường dẫn
  if (session.status === 'checking') return pageFallback;
  if (faceStep && location.pathname !== faceStep.path) return <Navigate to={faceStep.path} replace />;
  if (!faceStep && /^\/face-(recognize|capture)\/?$/i.test(location.pathname)) {
    return <Navigate to={session.status === 'verified' ? '/' : '/login'} replace />;
  }
  if (session.status === 'error' && rolesFor(location.pathname)) return <SessionProblem />;

  if (adminRole && !usesChatLayout) {
    return (
      <Routes>
        {adminRoutes.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={<AdminLayout><Suspense fallback={pageFallback}>{route.element}</Suspense></AdminLayout>}
          />
        ))}
      </Routes>
    );
  }

  return (
    <Routes>
      {mainRoutes.map((route) => {
        const Layout = usesChatLayout ? ChatLayout : MainLayout;

        return (
          <Route
            key={route.path}
            path={route.path}
            element={
              <Layout>
                <Suspense fallback={pageFallback}>
                  <RouteGate waiting={pageFallback}>{route.element}</RouteGate>
                </Suspense>
              </Layout>
            }
          />
        );
      })}
      {adminRole && usesChatLayout && (
        <Route
          path="/messaging"
          element={
            <ChatLayout>
              {adminRoutes.find((route) => route.path === '/messaging')?.element}
            </ChatLayout>
          }
        />
      )}
    </Routes>
  );
};

function App(): JSX.Element {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
        <AntdBridge>
          <AppErrorBoundary>
            <AuthProvider>
              <MessageProvider>
                <Router>
                  <RouteProgressBar />
                  <AppRoutes />
                  <AuthenticatedNotifications />
                  <ThemedToaster />
                </Router>
              </MessageProvider>
            </AuthProvider>
          </AppErrorBoundary>
        </AntdBridge>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
