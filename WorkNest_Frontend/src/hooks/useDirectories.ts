import { useAuth } from '@/contexts/AuthContext';
import { directoriesFor } from '@/routes/access';

/** Danh bạ mà người đang xem được thấy, theo vai trò server đã xác nhận. */
export function useDirectories() {
  const { session } = useAuth() as unknown as { session: { status: string; role: string | null } };
  const role = session.status === 'verified' ? session.role : null;
  return { role, ...directoriesFor(role) };
}
