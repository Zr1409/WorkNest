import { workProjectService, type WorkProjectSummary } from '@/api/workProjectService';

/**
 * Toàn bộ dự án của người đang đăng nhập (GET /v1/work-projects, máy chủ giới hạn 50/trang).
 * Dùng để biết tin tuyển dụng / đơn ứng tuyển nào đã thành dự án.
 */
export async function loadMyProjects(): Promise<WorkProjectSummary[]> {
  const items: WorkProjectSummary[] = [];
  for (let page = 0; page < 20; page++) {
    const res = await workProjectService.list({ page, size: 50 });
    items.push(...res.items);
    if (page + 1 >= res.totalPages) break;
  }
  return items;
}
