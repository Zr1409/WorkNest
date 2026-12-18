import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notification } from 'antd';
import api from '@/api/axiosConfig';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getApiErrorMessage } from '@/lib/apiError';
import { rememberReturnTo } from '@/lib/returnTo';

function readUser(): { freelancerId?: number; clientId?: number; role?: string } {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || '{}') ?? {};
  } catch {
    return {};
  }
}

/**
 * Việc đã lưu của freelancer đang đăng nhập. Chỉ đổi trạng thái sau khi máy chủ xác nhận.
 * `canSave` = false với client và admin: hai vai trò này không có nghiệp vụ lưu việc.
 */
export function useSavedJobs() {
  const { t } = useLanguage();
  const { isLoggedIn, userInfo } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const pendingRef = useRef<Set<number>>(new Set());

  const stored = readUser();
  const rawFreelancerId =
    (userInfo as { freelancerId?: number | string } | null)?.freelancerId ?? stored.freelancerId;
  const freelancerId = rawFreelancerId != null ? Number(rawFreelancerId) : undefined;
  const role = (userInfo as { role?: string } | null)?.role ?? stored.role;
  const canSave = !isLoggedIn || !role || Boolean(freelancerId);

  const syncSaved = useCallback(async () => {
    if (!freelancerId || Number.isNaN(freelancerId)) {
      setSaved(new Set());
      return;
    }
    try {
      const res = (await api.get(`/v1/jobs/SavedJobs/${freelancerId}`)) as {
        data?: Array<{ jobId?: number | string; id?: number | string }>;
      };
      const ids = (Array.isArray(res.data) ? res.data : [])
        .map((job) => Number(job.jobId ?? job.id))
        .filter((n) => !Number.isNaN(n) && n > 0);
      setSaved(new Set(ids));
    } catch (error: unknown) {
      console.error('Error fetching saved jobs:', error);
    }
  }, [freelancerId]);

  useEffect(() => {
    void syncSaved();
  }, [syncSaved]);

  const toggle = useCallback(
    async (value: number | string) => {
      const latest = readUser();
      const activeFreelancerId = freelancerId ?? (latest.freelancerId ? Number(latest.freelancerId) : undefined);

      if (!activeFreelancerId || Number.isNaN(activeFreelancerId)) {
        rememberReturnTo();
        navigate('/login');
        return;
      }

      const jobId = Number(value);
      if (Number.isNaN(jobId) || pendingRef.current.has(jobId)) return;

      pendingRef.current.add(jobId);
      const wasSaved = saved.has(jobId);
      try {
        await api.post(wasSaved ? '/v1/jobs/unsave' : '/v1/jobs/save', {
          freelancerId: activeFreelancerId,
          jobId,
        });
        setSaved((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.delete(jobId);
          else next.add(jobId);
          return next;
        });
        notification.success({
          message: wasSaved ? t('saved.removed') : t('jobDetail.savedTitle'),
        });
      } catch (error) {
        console.error('Error saving job:', error);
        // Đồng bộ lại trạng thái từ máy chủ phòng trường hợp lệch giữa tab/trang chi tiết
        await syncSaved();
        const reason = getApiErrorMessage(error);
        notification.error({
          message: t('jobs.saveFailed'),
          description: reason || undefined,
        });
      } finally {
        pendingRef.current.delete(jobId);
      }
    },
    [freelancerId, navigate, saved, syncSaved, t],
  );

  return { saved, toggle, canSave };
}
