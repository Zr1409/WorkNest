import type { PhotoName } from '@/config/assets';
import type { CompanyAsset } from '@/config/companyAssets';

/** Ảnh mẫu đã biết trong database, khớp theo đúng URL đang lưu. */
export interface SampleMedia {
  kind: 'COMPANY' | 'PERSON';
  displayUrl: string | null;
  cover: PhotoName | null;
  brandId: string | null;
}

interface BrandRow {
  slug: string;
  name: string;
  industry: CompanyAsset['industry'];
  website: string;
  careersUrl: string | null;
  founded: number | null;
  headquarters: string | null;
  employeeCount: number | null;
  employeeYear: number | null;
  factsUrl: string | null;
  descriptionVi: string;
  descriptionEn: string;
  logoUrl: string;
  logoSourceUrl: string;
  verification: CompanyAsset['verificationStatus'];
  checkedOn: string | null;
  images: CompanyAsset['images'];
}

interface MediaRow {
  sourceUrl: string;
  kind: SampleMedia['kind'];
  displayUrl: string | null;
  coverKey: PhotoName | null;
  brandSlug: string | null;
}

export interface DirectoryResponse {
  brands: BrandRow[];
  media: MediaRow[];
}

export interface EmployerDirectory {
  brands: CompanyAsset[];
  media: Map<string, SampleMedia>;
}

export function readDirectory({ brands, media }: DirectoryResponse): EmployerDirectory {
  return {
    brands: brands.map((row) => ({
      id: row.slug,
      name: row.name,
      logoPath: row.logoUrl,
      coverPath: row.images[0]?.path ?? null,
      industry: row.industry,
      sourceUrl: row.logoSourceUrl,
      assetType: 'logo',
      verificationStatus: row.verification,
      website: row.website,
      careersUrl: row.careersUrl,
      founded: row.founded,
      headquarters: row.headquarters,
      employees: row.employeeCount ? { count: row.employeeCount, year: row.employeeYear } : null,
      factsUrl: row.factsUrl,
      checkedOn: row.checkedOn,
      description: { vi: row.descriptionVi, en: row.descriptionEn },
      images: row.images,
    })),
    media: new Map(
      media.map((row) => [
        row.sourceUrl,
        { kind: row.kind, displayUrl: row.displayUrl, cover: row.coverKey, brandId: row.brandSlug },
      ]),
    ),
  };
}
