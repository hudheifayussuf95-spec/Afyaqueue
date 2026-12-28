import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { EmptyState, ErrorState, KpiBandSkeleton } from '../components/StateViews';
import { BookingStatus, ImpactSummary } from '../types';

const SEGMENT_COLORS: Record<BookingStatus, { bar: string; dot: string; label: string }> = {
  COMPLETED: { bar: 'bg-[#0F5149]', dot: 'bg-[#0F5149]', label: 'Completed' },
  CHECKED_IN: { bar: 'bg-amber-500', dot: 'bg-amber-500', label: 'Checked in' },
  BOOKED: { bar: 'bg-sky-600', dot: 'bg-sky-600', label: 'Booked' },
  CANCELLED: { bar: 'bg-zinc-400', dot: 'bg-zinc-400', label: 'Cancelled' },
  NO_SHOW: { bar: 'bg-rose-500', dot: 'bg-rose-500', label: 'No-show' },
};

export function ImpactDashboardPage() {
  const [summary, setSummary] = useState<ImpactSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadImpact = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ImpactSummary>('/impact/summary');
      setSummary(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load impact dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadImpact();
  }, [loadImpact]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Editorial Report Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#E5E2DA] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0F5149]">
            SDG 3.8 · MongoDB Aggregation Pipeline
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#18181B] sm:text-[28px]">
            Clinic Queue Impact Report
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Live completion rates and average patient check-in wait times aggregated across clinics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {summary && (
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              Updated{' '}
              {new Date(summary.generatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
          <button
            type="button"
            onClick={loadImpact}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs font-semibold text-[#18181B] transition hover:bg-[#F2F0EB]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </header>

      <div className="mt-6">
        {loading ? (
          <KpiBandSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={loadImpact} />
        ) : !summary || summary.totals.totalBookings === 0 ? (
          <EmptyState
            title="No appointment metrics recorded yet"
            description="Create and check in appointments to see live completion and wait-time analytics."
          />
        ) : (
          <div className="space-y-6">
            {/* Unified KPI Band (hairline dividers instead of 4 identical floating cards) */}
            <section
              aria-label="Key impact indicators"
              className="grid grid-cols-1 divide-y divide-[#E5E2DA] rounded-lg border border-[#E5E2DA] bg-white sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4"
            >
              <div className="p-5">
                <p className="text-xs font-medium text-[#71717A]">Total Bookings</p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#18181B] tabular-nums">
                  {summary.totals.totalBookings}
                </p>
                <p className="mt-1.5 text-xs text-[#52525B]">
                  {summary.totals.activeBooked} upcoming · {summary.totals.checkedInBookings} in
                  clinic
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium text-[#71717A]">Completion Rate</p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#0F5149] tabular-nums">
                  {summary.totals.completionRatePercent}%
                </p>
                <p className="mt-1.5 text-xs text-[#52525B]">
                  {summary.totals.completedBookings} visits completed
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium text-[#71717A]">Avg Check-In Wait</p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#18181B] tabular-nums">
                  {summary.totals.avgWaitTimeMinutes !== null
                    ? `${summary.totals.avgWaitTimeMinutes}m`
                    : '—'}
                </p>
                <p className="mt-1.5 text-xs text-[#52525B]">Scheduled slot to desk check-in</p>
              </div>

              <div className="p-5">
                <p className="text-xs font-medium text-[#71717A]">Drop-Offs</p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#18181B] tabular-nums">
                  {summary.totals.cancelledBookings + summary.totals.noShowBookings}
                </p>
                <p className="mt-1.5 text-xs text-[#52525B]">
                  {summary.totals.cancelledBookings} cancelled · {summary.totals.noShowBookings}{' '}
                  no-show
                </p>
              </div>
            </section>

            {/* Proportional Status Distribution Bar */}
            <section className="rounded-lg border border-[#E5E2DA] bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-[#18181B]">Appointment Status Mix</h2>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  n = {summary.totals.totalBookings}
                </span>
              </div>

              <div
                className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#F2F0EB]"
                role="img"
                aria-label="Proportional breakdown of appointment statuses"
              >
                {summary.byStatus.map((row) => {
                  const pct = (row.count / Math.max(1, summary.totals.totalBookings)) * 100;
                  const seg = SEGMENT_COLORS[row.status] || SEGMENT_COLORS.CANCELLED;
                  return (
                    <div
                      key={row.status}
                      className={`${seg.bar} transition-all`}
                      style={{ width: `${pct}%` }}
                      title={`${seg.label}: ${row.count} (${Math.round(pct)}%)`}
                    />
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                {summary.byStatus.map((row) => {
                  const pct = Math.round(
                    (row.count / Math.max(1, summary.totals.totalBookings)) * 100,
                  );
                  const seg = SEGMENT_COLORS[row.status] || SEGMENT_COLORS.CANCELLED;
                  return (
                    <div key={row.status} className="flex items-center gap-2 text-xs">
                      <span className={`h-2 w-2 rounded-full ${seg.dot}`} aria-hidden="true" />
                      <span className="font-medium text-[#18181B]">{seg.label}</span>
                      <span className="font-mono text-[#71717A] tabular-nums">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Per-Clinic Performance Ledger */}
            <section className="overflow-hidden rounded-lg border border-[#E5E2DA] bg-white">
              <div className="border-b border-[#E5E2DA] px-5 py-4">
                <h2 className="text-sm font-bold text-[#18181B]">Per-Clinic Performance</h2>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  Joined via MongoDB <code className="font-mono">$lookup</code> across clinics and
                  bookings.
                </p>
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5E2DA] bg-[#F8F7F4] text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    <tr>
                      <th className="px-5 py-3">Clinic</th>
                      <th className="px-4 py-3">City</th>
                      <th className="px-4 py-3 text-right">Bookings</th>
                      <th className="px-4 py-3">Completion</th>
                      <th className="px-5 py-3 text-right">Avg Wait</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2DA]">
                    {summary.byClinic.map((clinic) => (
                      <tr key={clinic.clinicId} className="hover:bg-[#FAF9F6]">
                        <td className="px-5 py-3.5 font-semibold text-[#18181B]">
                          {clinic.clinicName}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#52525B]">{clinic.city}</td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-[#18181B] tabular-nums">
                          {clinic.totalBookings}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#F2F0EB]">
                              <div
                                className="h-full rounded-full bg-[#0F5149]"
                                style={{ width: `${clinic.completionRatePercent}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-medium text-[#18181B] tabular-nums">
                              {clinic.completionRatePercent}%
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-[#18181B] tabular-nums">
                          {clinic.avgWaitTimeMinutes !== null
                            ? `${clinic.avgWaitTimeMinutes} min`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Ledger Rows (360px friendly) */}
              <div className="divide-y divide-[#E5E2DA] sm:hidden">
                {summary.byClinic.map((clinic) => (
                  <div key={clinic.clinicId} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#18181B]">{clinic.clinicName}</p>
                        <p className="text-xs text-[#71717A]">{clinic.city}</p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#0F5149] tabular-nums">
                        {clinic.completionRatePercent}%
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between font-mono text-xs text-[#52525B] tabular-nums">
                      <span>{clinic.totalBookings} bookings</span>
                      <span>
                        Avg wait:{' '}
                        {clinic.avgWaitTimeMinutes !== null
                          ? `${clinic.avgWaitTimeMinutes} min`
                          : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
