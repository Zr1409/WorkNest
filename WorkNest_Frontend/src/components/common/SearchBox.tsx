import { X } from 'lucide-react';
import { IconSearch } from '@/components/icons';
import { Input, type InputProps } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface SearchBoxProps extends Omit<InputProps, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export function SearchBox({
  value,
  onChange,
  onClear,
  placeholder: placeholderProp,
  className,
  ...props
}: SearchBoxProps) {
  const { t } = useLanguage();
  const placeholder = placeholderProp ?? t("common.searchPlaceholder");
  return (
    <Input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      leftIcon={<IconSearch size={18} className="h-[18px] w-[18px]" />}
      rightIcon={
        value ? (
          <button
            type="button"
            onClick={() => {
              onChange('');
              onClear?.();
            }}
            className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={t("common.clearSearch")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : undefined
      }
      className={cn(className)}
      {...props}
    />
  );
}
export default SearchBox;
