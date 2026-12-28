import { AlertCircle, RefreshCw } from 'lucide-react';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-[#E5E2DA] bg-white p-6"
    >
      <div className="space-y-3">
        <div className="skeleton-line h-4 w-40 rounded" />
        <div className="skeleton-line h-3 w-full rounded" />
        <div className="skeleton-line h-3 w-4/5 rounded" />
      </div>
      <p className="mt-4 text-xs font-medium text-[#71717A]">{label}</p>
    </div>
  );
}

export function ClinicListSkeleton() {
  return (
    <div role="status" aria-label="Loading clinics" className="divide-y divide-[#E5E2DA] rounded-lg border border-[#E5E2DA] bg-white">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <div className="skeleton-line h-4 w-48 rounded" />
            <div className="skeleton-line h-4 w-16 rounded" />
          </div>
          <div className="skeleton-line h-3 w-64 rounded" />
          <div className="flex gap-2 pt-1">
            <div className="skeleton-line h-5 w-24 rounded" />
            <div className="skeleton-line h-5 w-20 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SlotGridSkeleton() {
  return (
    <div role="status" aria-label="Loading appointment slots" className="space-y-5">
      {[0, 1].map((group) => (
        <div key={group} className="space-y-2.5">
          <div className="skeleton-line h-3.5 w-32 rounded" />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="rounded-lg border border-[#E5E2DA] bg-white p-3.5 space-y-2.5">
                <div className="flex justify-between">
                  <div className="skeleton-line h-4 w-28 rounded" />
                  <div className="skeleton-line h-4 w-14 rounded" />
                </div>
                <div className="skeleton-line h-3 w-36 rounded" />
                <div className="skeleton-line h-1.5 w-full rounded" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function KpiBandSkeleton() {
  return (
    <div role="status" aria-label="Loading impact metrics" className="space-y-6">
      <div className="grid grid-cols-1 divide-y divide-[#E5E2DA] rounded-lg border border-[#E5E2DA] bg-white sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="p-5 space-y-2.5">
            <div className="skeleton-line h-3 w-24 rounded" />
            <div className="skeleton-line h-8 w-20 rounded" />
            <div className="skeleton-line h-3 w-32 rounded" />
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-[#E5E2DA] bg-white p-5 space-y-3">
        <div className="skeleton-line h-4 w-44 rounded" />
        <div className="skeleton-line h-8 w-full rounded" />
        <div className="skeleton-line h-8 w-full rounded" />
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 border-l-3 border-l-rose-600 bg-rose-50/70 p-4 text-rose-950"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Unable to complete request</p>
          <p className="mt-0.5 text-sm text-rose-800 break-words">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D4D0C5] bg-white/70 px-6 py-12 text-center">
      <div className="h-1.5 w-10 rounded-full bg-[#D4D0C5]" aria-hidden="true" />
      <h3 className="mt-4 text-sm font-semibold text-[#18181B]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#52525B]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
