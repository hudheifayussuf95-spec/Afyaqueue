import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { Booking, BookingStatus, PaginatedResponse } from '../types';

export function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = (searchParams.get('status') || '') as BookingStatus | '';
  const page = Number(searchParams.get('page') || '1') || 1;

  const [data, setData] = useState<PaginatedResponse<Booking> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '8' });
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiRequest<PaginatedResponse<Booking>>(`/bookings?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const setFilter = (next: { status?: string; page?: number }) => {
    const params = new URLSearchParams();
    const st = next.status !== undefined ? next.status : statusFilter;
    const p = next.page !== undefined ? next.page : 1;
    if (st) params.set('status', st);
    if (p > 1) params.set('page', String(p));
    setSearchParams(params);
  };

  const handleSaveNote = async (bookingId: string) => {
    setBusyId(bookingId);
    setActionError(null);
    try {
      await apiRequest(`/bookings/${bookingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ visitReason: editNote.trim() }),
      });
      setEditingId(null);
      await loadBookings();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update note');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (bookingId: string) => {
    setBusyId(bookingId);
    setActionError(null);
    try {
      await apiRequest(`/bookings/${bookingId}`, { method: 'DELETE' });
      await loadBookings();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not cancel booking');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings & Queue Position</h1>
          <p className="text-sm text-slate-600">
            Track your reserved clinic slots, queue number, and check-in status.
          </p>
        </div>
        <select
          aria-label="Filter bookings by status"
          value={statusFilter}
          onChange={(e) => setFilter({ status: e.target.value, page: 1 })}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
        >
          <option value="">All statuses</option>
          <option value="BOOKED">Booked</option>
          <option value="CHECKED_IN">Checked in</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="NO_SHOW">No-show</option>
        </select>
      </div>

      {actionError && (
        <div className="mt-4">
          <ErrorState message={actionError} />
        </div>
      )}

      <div className="mt-5">
        {loading ? (
          <LoadingState label="Loading your appointments..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadBookings} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            description="Browse community clinics and reserve an open slot to get your queue number."
            action={
              <Link
                to="/"
                className="inline-block rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Browse Clinics
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {data.items.map((booking) => {
              const clinic = typeof booking.clinicId === 'object' ? booking.clinicId : null;
              const slot = typeof booking.slotId === 'object' ? booking.slotId : null;
              const isEditing = editingId === booking._id;

              return (
                <article
                  key={booking._id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                        <span className="text-[10px] font-semibold uppercase">Queue</span>
                        <span className="text-lg font-extrabold leading-none">
                          #{booking.queueNumber}
                        </span>
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          {clinic?.name || 'Community Clinic'}
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {clinic?.city} • {slot?.serviceType || 'Outpatient'}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={booking.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-teal-600" />
                      {slot?.date || booking.scheduledAt.slice(0, 10)}
                    </span>
                    {slot && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-teal-600" />
                        {slot.startTime} – {slot.endTime}
                      </span>
                    )}
                    {booking.waitTimeMinutes !== null && booking.waitTimeMinutes !== undefined && (
                      <span className="font-semibold text-emerald-700">
                        Observed wait: {booking.waitTimeMinutes} min
                      </span>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === booking._id}
                          onClick={() => handleSaveNote(booking._id)}
                          className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <strong className="font-semibold">Note:</strong> {booking.visitReason}
                    </p>
                  )}

                  {booking.status === 'BOOKED' && !isEditing && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(booking._id);
                          setEditNote(booking.visitReason);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit note
                      </button>
                      <button
                        type="button"
                        disabled={busyId === booking._id}
                        onClick={() => handleCancel(booking._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {busyId === booking._id ? 'Cancelling...' : 'Cancel booking'}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}

            {data.meta.totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setFilter({ page: page - 1 })}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="font-medium text-slate-600">
                  Page {data.meta.page} of {data.meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => setFilter({ page: page + 1 })}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
