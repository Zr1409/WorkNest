import * as React from 'react';
import { UploadCloud, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface FileDropzoneProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'title' > {
  accept?: string;
  maxSizeMB?: number;
  multiple?: boolean;
  value?: File | null;
  onChange?: (file: File | null) => void;
  onFilesChange?: (files: File[]) => void;
  title?: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
}

export function FileDropzone({
  accept,
  maxSizeMB = 10,
  multiple = false,
  value,
  onChange,
  onFilesChange,
  title: titleProp,
  hint,
  disabled = false,
  className,
  ...props
}: FileDropzoneProps) {
  const { t } = useLanguage();
  const title = titleProp ?? t("dropzone.title");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(
    value ?? null
  );
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (value !== undefined) {
      setSelectedFile(value);
    }
  }, [value]);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const files = Array.from(fileList);
    const maxBytes = maxSizeMB * 1024 * 1024;
    const oversize = files.find((f) => f.size > maxBytes);
    if (oversize) {
      setError(t("dropzone.tooLarge").replace("{name}", oversize.name).replace("{size}", String(maxSizeMB)));
      return;
    }
    setSelectedFile(files[0]);
    onChange?.(files[0]);
    onFilesChange?.(files);
  };

  return (
    <div className={cn('space-y-2', className)} {...props}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors duration-150',
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-border-strong bg-card hover:border-primary/60 hover:bg-accent/40',
          disabled && 'cursor-not-allowed opacity-60'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary-text">
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {hint || t("dropzone.hint").replace("{types}", accept || t("dropzone.anyType")).replace("{size}", String(maxSizeMB))}
        </p>
      </div>

      {selectedFile && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText className="h-4 w-4 shrink-0 text-primary-text" />
            <span className="truncate font-medium text-foreground">
              {selectedFile.name}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              ({(selectedFile.size / 1024).toFixed(0)} KB)
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedFile(null);
              onChange?.(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            aria-label={t("dropzone.remove")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
export default FileDropzone;
