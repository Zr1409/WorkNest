import { tr } from "@/lib/i18n";

export const LoadingEffect = () => {
  return (
    <div
      className="flex w-full flex-col items-center justify-center gap-3 py-12"
      role="status"
      aria-live="polite"
    >
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 rounded-full border-4 border-muted" />
        <div className="absolute inset-0 animate-spin rounded-full border-4 border-primary border-b-transparent border-l-transparent border-r-transparent" />
      </div>
      <span className="sr-only">{tr("common.loadingData")}</span>
    </div>
  );
};
export default LoadingEffect;
