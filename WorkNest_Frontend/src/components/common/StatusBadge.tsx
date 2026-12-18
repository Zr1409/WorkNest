import * as React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { resolveStatus, type StatusSemantic } from '@/lib/status';
import { useLanguage } from '@/contexts/LanguageContext';

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant'> {
  status?: string | null;
  variant?: StatusSemantic;
  showDot?: boolean;
  label?: React.ReactNode;
}

export function StatusBadge({
  status,
  variant,
  showDot,
  label,
  children,
  ...props
}: StatusBadgeProps) {
  const { t } = useLanguage();
  const resolved = resolveStatus(status);
  const finalVariant = variant ?? resolved.variant;
  // Quy tắc thiết kế WorkNest UI v2: badge trạng thái không hiển thị chấm tròn mặc định
  const finalDot = showDot ?? false;
  const finalText =
    children ??
    label ??
    (resolved.code
      ? t(`status.${resolved.code}` as Parameters<typeof t>[0])
      : resolved.labelVi);

  return (
    <Badge variant={finalVariant} dot={finalDot} {...props}>
      {finalText}
    </Badge>
  );
}
export default StatusBadge;
