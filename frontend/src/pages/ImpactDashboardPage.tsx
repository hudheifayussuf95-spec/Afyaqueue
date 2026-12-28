import { BarChart3, CheckCircle2, Clock, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { ImpactSummary } from '../types';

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
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
            MongoDB Aggregation Pipeline (A4)
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">SDG 3.8 Impact Dashboard</h1>
          <p className="text-sm text-slate-600">
            Measuring booked appointment completion rates and average patient check-in wait time.
          </p>
        </div>
        <button
          type="button"
          onClick={loadImpact}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Refresh metrics
        </button>
      </div>

      <div className="mt-5">
        {loading ? (
          <LoadingState label="Running MongoDB aggregation pipeline..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadImpact} />
        ) : !summary || summary.totals.totalBookings === 0 ? (
          <EmptyState
            title="No appointment metrics recorded yet"
            description="Create and check in bookings to see live SDG 3.8 wait-time and completion metrics."
          />
        ) : (
          <div className="space-y-6">
            {/* KPI cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  Total Bookings
                  <Users className="h-4 w-4 text-teal-600" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {summary.totals.totalBookings}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.totals.activeBooked} upcoming • {summary.totals.checkedInBookings} in
                  clinic
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  Completion Rate
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-emerald-700">
                  {summary.totals.completionRatePercent}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.totals.completedBookings} completed appointments
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  Avg Check-In Wait
                  <Clock className="h-4 w-4 text-sky-600" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {summary.totals.avgWaitTimeMinutes !== null
                    ? `${summary.totals.avgWaitTimeMinutes} min`
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-slate-500">From scheduled slot to check-in</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  Cancellations & No-Shows
                  <BarChart3 className="h-4 w-4 text-amber-600" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {summary.totals.cancelledBookings + summary.totals.noShowBookings}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.totals.cancelledBookings} cancelled • {summary.totals.noShowBookings}{' '}
                  no-show
                </p>
              </div>
            </div>

            {/* Status distribution */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Status Distribution</h2>
              <div className="mt-4 space-y-3">
                {summary.byStatus.map((row) => {
                  const pct = Math.round(
                    (row.count / Math.max(1, summary.totals.totalBookings)) * 100,
                  );
                  return (
                    <div key={row.status}>
                      <div className="flex items-center justify-between text-xs">
                        <StatusBadge status={row.status} />
                        <span className="font-semibold text-slate-700">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Per-clinic metrics */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Per-Clinic Performance</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {summary.byClinic.map((clinic) => (
                  <div
                    key={clinic.clinicId}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{clinic.clinicName}</h3>
                        <p className="text-xs text-slate-500">{clinic.city}</p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        {clinic.completionRatePercent}% done
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-700">
                      <span>{clinic.totalBookings} bookings</span>
                      <span>
                        Avg wait:{' '}
                        <strong>
                          {clinic.avgWaitTimeMinutes !== null
                            ? `${clinic.avgWaitTimeMinutes} min`
                            : 'N/A'}
                        </strong>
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
