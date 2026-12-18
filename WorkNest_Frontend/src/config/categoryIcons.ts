import {
  BarChart3,
  Calculator,
  Camera,
  ClipboardList,
  Code2,
  FileSpreadsheet,
  Headset,
  Languages,
  Megaphone,
  Palette,
  PenLine,
  SearchCheck,
  Smartphone,
  Video,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PhotoName } from '@/config/assets';

/** Icon cho từng nhóm lĩnh vực (khóa là nhóm ảnh của `photoForCategory`). Dùng ở trang chủ và menu Lĩnh vực. */
export const FIELD_ICONS: Partial<Record<PhotoName, LucideIcon>> = {
  seo: SearchCheck,
  customerCare: Headset,
  office: FileSpreadsheet,
  development: Code2,
  mobile: Smartphone,
  data: BarChart3,
  photography: Camera,
  design: Palette,
  writing: PenLine,
  language: Languages,
  marketing: Megaphone,
  finance: Calculator,
  management: ClipboardList,
  video: Video,
};
