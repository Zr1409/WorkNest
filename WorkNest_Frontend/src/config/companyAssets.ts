/**
 * Kiểu dữ liệu của danh bạ thương hiệu. Dữ liệu nằm trong MySQL (Flyway V3),
 * đọc qua GET /api/v1/employer-directory, xem hooks/useEmployerDirectory.ts.
 * Tệp ảnh và giấy phép: public/assets/worknest/companies/SOURCES.json.
 */
export type VerificationStatus = 'official-site' | 'compared-with-official' | 'licensed-repository' | 'demo';
export type IndustryKey =
  | 'banking'
  | 'conglomerate'
  | 'consumer'
  | 'ecommerce'
  | 'electronics'
  | 'fintech'
  | 'food'
  | 'platform'
  | 'retail'
  | 'semiconductor'
  | 'technology'
  | 'telecom';
export type ImageKind = 'branch' | 'campus' | 'education' | 'factory' | 'headquarters' | 'interior' | 'office' | 'product' | 'store';

export interface CompanyImage {
  path: string;
  kind: ImageKind;
  place: string;
  width: number;
  height: number;
  year: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

export interface CompanyAsset {
  id: string;
  name: string;
  logoPath: string;
  coverPath: string | null;
  industry: IndustryKey;
  sourceUrl: string;
  assetType: 'logo';
  verificationStatus: VerificationStatus;
  website: string;
  careersUrl: string | null;
  founded: number | null;
  headquarters: string | null;
  employees: { count: number; year: number | null } | null;
  factsUrl: string | null;
  checkedOn: string | null;
  description: { vi: string; en: string };
  images: CompanyImage[];
}

