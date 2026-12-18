import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ErrorState } from '@/components/common/ErrorState';
import { useAuth } from '@/contexts/AuthContext';
import { rememberReturnTo } from '@/lib/returnTo';
import Unauthorized from '@/pages/Unauthorized';
import { directoryRedirect, rolesFor } from '@/routes/access';
import type { Role } from '@/routes/access';

export interface SessionAuth {
  session: { status: 'checking' | 'guest' | 'verified' | 'error'; role: Role | null };
  recheckSession: () => void;
}

export function SessionProblem() {
  const { recheckSession } = useAuth() as unknown as SessionAuth;
  return (
    <div className="container py-16">
      <ErrorState onRetry={recheckSession} />
    </div>
  );
}

function ToLogin() {
  const { pathname, search } = useLocation();
  // Ghi trước khi điều hướng để đăng nhập xong quay lại đúng trang
  useEffect(() => rememberReturnTo(pathname + search), [pathname, search]);
  return <Navigate to="/login" replace />;
}

export function RouteGate({ children, waiting }: { children: ReactNode; waiting: ReactNode }) {
  const { session } = useAuth() as unknown as SessionAuth;
  const { pathname } = useLocation();
  const roles = rolesFor(pathname);
  const elsewhere = session.status === 'verified' ? directoryRedirect(pathname, session.role) : undefined;

  if (elsewhere) return <Navigate to={elsewhere} replace />;
  if (!roles) return <>{children}</>;
  if (session.status === 'checking') return <>{waiting}</>;
  if (session.status === 'guest') return <ToLogin />;
  if (session.status === 'error') return <SessionProblem />;
  if (!session.role || !roles.includes(session.role)) return <Unauthorized reason="role" />;
  return <>{children}</>;
}
