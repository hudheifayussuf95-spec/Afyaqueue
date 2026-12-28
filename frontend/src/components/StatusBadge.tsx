import { BookingStatus, SlotStatus } from '../types';

const STATUS_META: Record<
  BookingStatus | SlotStatus,
  { label: string; dot: string; badge: string }
> = {
  BOOKED: {
    label: 'Booked',
    dot: 'bg-sky-600',
    badge: 'bg-sky-50/80 text-sky-900 border-sky-200/80',
  },
  CHECKED_IN: {
    label: 'Checked in',
    dot: 'bg-amber-600',
    badge: 'bg-amber-50/90 text-amber-900 border-amber-200/80',
  },
  COMPLETED: {
    label: 'Completed',
    dot: 'bg-[#0F5149]',
    badge: 'bg-[#EBF5F3] text-[#0F5149] border-[#C5E2DC]',
  },
  CANCELLED: {
    label: 'Cancelled',
    dot: 'bg-zinc-400',
    badge: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  },
  NO_SHOW: {
    label: 'No-show',
    dot: 'bg-rose-600',
    badge: 'bg-rose-50/90 text-rose-900 border-rose-200/80',
  },
  OPEN: {
    label: 'Open',
    dot: 'bg-[#0F5149]',
    badge: 'bg-[#EBF5F3] text-[#0F5149] border-[#C5E2DC]',
  },
  FULL: {
    label: 'Full',
    dot: 'bg-rose-600',
    badge: 'bg-rose-50/90 text-rose-900 border-rose-200/80',
  },
  CLOSED: {
    label: 'Closed',
    dot: 'bg-zinc-400',
    badge: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  },
};

export function StatusBadge({ status }: { status: BookingStatus | SlotStatus }) {
  const meta = STATUS_META[status] || {
    label: status.replace('_', ' '),
    dot: 'bg-zinc-400',
    badge: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
