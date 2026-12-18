import { Navigate, useLocation, useParams } from 'react-router-dom';

/** /clients và /clients/:id (cũ) chuyển sang /companies, giữ nguyên query. */
export default function LegacyCompanyRedirect() {
  const { id } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/companies${id ? `/${id}` : ''}${search}`} replace />;
}
