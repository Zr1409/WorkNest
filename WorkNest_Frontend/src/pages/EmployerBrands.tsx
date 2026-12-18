import { Navigate, useSearchParams } from 'react-router-dom';

/** Đường dẫn cũ: danh bạ thương hiệu giờ là một tab của trang Nhà tuyển dụng. */
export default function EmployerBrands() {
  const [params] = useSearchParams();
  const next = new URLSearchParams({ view: 'brands' });
  const keyword = params.get('keyword');
  const sector = params.get('industry');
  if (keyword) next.set('keyword', keyword);
  if (sector) next.set('sector', sector);
  return <Navigate to={`/companies?${next}`} replace />;
}
