import { matchPath, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isActive, workspaceFor } from '@/config/workspaceNav';

/**
 * Trang thuộc khu làm việc của vai trò đang đăng nhập (bảng làm việc hoặc một mục trong menu Quản lý)?
 * Chỉ quyết định bố cục có thanh bên; quyền vẫn do RouteGate và API kiểm tra.
 */
export function useWorkspaceRoute() {
  const { isLoggedIn, session } = useAuth();
  const { pathname, search } = useLocation();
  const role = isLoggedIn && session.status === 'verified' ? session.role : null;
  const workspace = workspaceFor(role);
  if (!workspace) return null;
  const items = workspace.groups.flatMap((group) => group.items);
  const inside = matchPath(workspace.home, pathname) || items.some((item) => isActive(item, pathname, search));
  return inside ? { role, workspace, pathname, search } : null;
}
