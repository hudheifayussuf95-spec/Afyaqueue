import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Plus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { Booking, BookingStatus, PaginatedResponse } from '../types';

const STATUS_TABS: Array<{ value: BookingStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'BOOKED', label: 'Booked' },
  { value: 'CHECKED_IN', label: 'Checked in' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const JOURNEY_STEPS: Array<{ key: BookingStatus; label: string }> = [
  { key: 'BOOKED', label: 'Reserved' },
  { key: 'CHECKED_IN', label: 'Checked in' },
  { key: 'COMPLETED', label: 'Completed' },
];

function getStepIndex(status: BookingStatus): number {
  if (status === 'BOOKED') return 0;
  if (status === 'CHECKED_IN') return 1;
  if (status === 'COMPLETED') return 2;
  return -1;
}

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
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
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
    if (editNote.trim().length < 3) return;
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
      setActionError(err instanceof Error ? err.message : 'Could not update scheduling note');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (bookingId: string) => {
    setBusyId(bookingId);
    setActionError(null);
    try {
      await apiRequest(`/bookings/${bookingId}`, { method: 'DELETE' });
      setConfirmCancelId(null);
      await loadBookings();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not cancel booking');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Header */}
      <header className="border-b border-[#E5E2DA] pb-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0F5149]">
              Patient Pass
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#18181B]">
              My Bookings & Queue Position
            </h1>
            <p className="mt-1 text-sm text-[#52525B]">
              Keep track of your reserved slots, live check-in progress, and visit history.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#0F5149] px-3.5 text-xs font-semibold text-white transition hover:bg-[#0B3F39]"
          >
            <Plus className="h-3.5 w-3.5" />
            Book another slot
          </Link>
        </div>

        {/* Status filter pills */}
        <div
          className="mt-5 flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter bookings by status"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter({ status: tab.value, page: 1 })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#18181B] text-white'
                    : 'border border-[#E5E2DA] bg-white text-[#52525B] hover:border-[#D4D0C5] hover:text-[#18181B]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {actionError && (
        <div className="mt-4">
          <ErrorState message={actionError} />
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <LoadingState label="Loading your appointment passes..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadBookings} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title={statusFilter ? `No ${statusFilter.toLowerCase().replace('_', ' ')} bookings` : 'No bookings yet'}
            description="Reserve an open time slot at any community clinic to receive your queue number."
            action={
              <Link
                to="/"
                className="inline-block rounded-md bg-[#0F5149] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B3F39]"
              >
                Browse Clinics & Slots
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {data.items.map((booking) => {
              const clinic = typeof booking.clinicId === 'object' ? booking.clinicId : null;
              const slot = typeof booking.slotId === 'object' ? booking.slotId : null;
              const isEditing = editingId === booking._id;
              const isConfirmingCancel = confirmCancelId === booking._id;
              const stepIdx = getStepIndex(booking.status);

              return (
                <article
                  key={booking._id}
                  className="overflow-hidden rounded-lg border border-[#E5E2DA] bg-white"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12">
                    {/* Queue Ticket Stub */}
                    <div className="flex items-center justify-between border-b border-[#E5E2DA] bg-[#F8F7F4] px-4 py-3 sm:col-span-3 sm:flex-col sm:items-start sm:justify-center sm:border-r sm:border-b-0 sm:px-5 sm:py-5">
                      <div>
                        <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#71717A]">
                          Queue Pass
                        </span>
                        <span className="mt-0.5 block font-mono text-2xl font-bold tracking-tight text-[#0F5149] tabular-nums sm:text-3xl">
                          #{String(booking.queueNumber).padStart(2, '0')}
                        </span>
                      </div>
                      <div className="sm:mt-3">
                        <StatusBadge status={booking.status} />
                      </div>
                    </div>

                    {/* Appointment Details */}
                    <div className="p-4 sm:col-span-9 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h2 className="text-[15px] font-bold text-[#18181B]">
                            {clinic?.name || 'Community Clinic'}
                          </h2>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#52525B]">
                            <MapPin className="h-3.5 w-3.5 text-[#71717A]" aria-hidden="true" />
                            <span>
                              {clinic?.city} · {slot?.serviceType || 'General Outpatient'}
                            </span>
                          </p>
                        </div>

                        {booking.waitTimeMinutes !== null &&
                          booking.waitTimeMinutes !== undefined && (
                            <span className="rounded-md bg-[#EBF5F3] px-2.5 py-1 font-mono text-[11px] font-medium text-[#0F5149] tabular-nums">
                              Wait: {booking.waitTimeMinutes} min
                            </span>
                          )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-xs text-[#52525B] tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#0F5149]" aria-hidden="true" />
                          {slot?.date || booking.scheduledAt.slice(0, 10)}
                        </span>
                        {slot && (
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-[#0F5149]" aria-hidden="true" />
                            {slot.startTime} – {slot.endTime}
                          </span>
                        )}
                      </div>

                      {/* 3-Stage Queue Progress Bar for non-cancelled appointments */}
                      {stepIdx >= 0 && (
                        <div className="mt-4">
                          <div className="grid grid-cols-3 gap-2">
                            {JOURNEY_STEPS.map((step, i) => {
                              const done = i <= stepIdx;
                              return (
                                <div key={step.key}>
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-[#0F5149]' : 'bg-[#ECEAE3]'
                                    }`}
                                  />
                                  <span
                                    className={`mt-1 block text-[11px] ${
                                      done ? 'font-semibold text-[#18181B]' : 'text-[#71717A]'
                                    }`}
                                  >
                                    {step.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Scheduling note / inline editor */}
                      {isEditing ? (
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            minLength={3}
                            maxLength={200}
                            aria-label="Edit scheduling note"
                            className="h-9 flex-1 rounded-md border border-[#D4D0C5] px-3 text-sm focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === booking._id || editNote.trim().length < 3}
                              onClick={() => handleSaveNote(booking._id)}
                              className="h-9 rounded-md bg-[#0F5149] px-3.5 text-xs font-semibold text-white hover:bg-[#0B3F39] disabled:opacity-50"
                            >
                              Save note
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="h-9 rounded-md border border-[#E5E2DA] px-3 text-xs font-medium text-[#52525B]"
                            >
                              Close
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3.5 rounded-md bg-[#F8F7F4] px-3 py-2 text-xs text-[#52525B]">
                          <span className="font-semibold text-[#18181B]">Note:</span>{' '}
                          {booking.visitReason}
                        </p>
                      )}

                      {/* Actions for BOOKED appointments */}
                      {booking.status === 'BOOKED' && !isEditing && (
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F2F0EB] pt-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(booking._id);
                              setEditNote(booking.visitReason);
                              setConfirmCancelId(null);
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E5E2DA] bg-white px-3 text-xs font-medium text-[#18181B] hover:bg-[#F8F7F4]"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#71717A]" />
                            Edit note
                          </button>

                          {isConfirmingCancel ? (
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-rose-800">
                                Release this slot?
                              </span>
                              <button
                                type="button"
                                disabled={busyId === booking._id}
                                onClick={() => handleCancel(booking._id)}
                                className="h-8 rounded-md bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                {busyId === booking._id ? 'Cancelling...' : 'Confirm cancel'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="h-8 rounded-md border border-[#E5E2DA] px-2.5 text-xs font-medium text-[#52525B]"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(booking._id)}
                              className="h-8 rounded-md px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Cancel booking
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            {data.meta.totalPages > 1 && (
              <div className="flex items-center justify-between rounded-md border border-[#E5E2DA] bg-white px-4 py-2.5 text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setFilter({ page: page - 1 })}
                  className="inline-flex items-center gap-1 font-medium text-[#18181B] disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                  Page {data.meta.page} / {data.meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => setFilter({ page: page + 1 })}
                  className="inline-flex items-center gap-1 font-medium text-[#18181B] disabled:opacity-35"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
