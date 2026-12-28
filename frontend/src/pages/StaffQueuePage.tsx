import { Check, ClipboardList, PlusCircle, UserCheck, XCircle } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { Booking, BookingStatus, Clinic, PaginatedResponse } from '../types';

export function StaffQueuePage() {
  const [tab, setTab] = useState<'queue' | 'slots'>('queue');
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicFilter, setClinicFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Slot Form state
  const [slotClinicId, setSlotClinicId] = useState('');
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:30');
  const [serviceType, setServiceType] = useState('General Outpatient');
  const [capacity, setCapacity] = useState(3);
  const [creatingSlot, setCreatingSlot] = useState(false);

  useEffect(() => {
    apiRequest<PaginatedResponse<Clinic>>('/clinics?limit=50')
      .then((res) => {
        setClinics(res.items);
        if (res.items[0] && !slotClinicId) {
          setSlotClinicId(res.items[0]._id);
        }
      })
      .catch(() => undefined);
  }, [slotClinicId]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (clinicFilter) params.set('clinicId', clinicFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiRequest<PaginatedResponse<Booking>>(`/bookings?${params.toString()}`);
      setBookings(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load clinic queue');
    } finally {
      setLoading(false);
    }
  }, [clinicFilter, statusFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleStatusUpdate = async (
    bookingId: string,
    status: BookingStatus,
    waitTimeMinutes?: number,
  ) => {
    setBusyId(bookingId);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, waitTimeMinutes }),
      });
      setFeedback(`Booking updated to ${status.replace('_', ' ')}.`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update booking status');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSlot = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingSlot(true);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest('/slots', {
        method: 'POST',
        body: JSON.stringify({
          clinicId: slotClinicId,
          date: slotDate,
          startTime,
          endTime,
          serviceType,
          capacity: Number(capacity),
        }),
      });
      setFeedback(`New slot created for ${slotDate} (${startTime}–${endTime}).`);
      setTab('queue');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create slot');
    } finally {
      setCreatingSlot(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clinic Staff Operations</h1>
          <p className="text-sm text-slate-600">
            Check patients in, record completions, and publish new appointment slots.
          </p>
        </div>
        <div className="grid grid-cols-2 rounded-xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'queue' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Live Queue
          </button>
          <button
            type="button"
            onClick={() => setTab('slots')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'slots' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Publish Slot
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {error && (
        <div className="mt-4">
          <ErrorState message={error} onRetry={loadQueue} />
        </div>
      )}

      {tab === 'queue' ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <select
              aria-label="Filter by clinic"
              value={clinicFilter}
              onChange={(e) => setClinicFilter(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All clinics</option>
              {clinics.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BookingStatus | '')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All statuses</option>
              <option value="BOOKED">Booked</option>
              <option value="CHECKED_IN">Checked in</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="NO_SHOW">No-show</option>
            </select>
          </div>

          {loading ? (
            <LoadingState label="Loading patient queue..." />
          ) : bookings.length === 0 ? (
            <EmptyState
              title="Queue is empty"
              description="No bookings match the selected clinic and status filters."
            />
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => {
                const patient = typeof b.patientId === 'object' ? b.patientId : null;
                const clinic = typeof b.clinicId === 'object' ? b.clinicId : null;
                const slot = typeof b.slotId === 'object' ? b.slotId : null;

                return (
                  <div
                    key={b._id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          Queue #{b.queueNumber} — {patient?.fullName || 'Patient'}
                        </p>
                        <p className="text-xs text-slate-600">
                          {clinic?.name} • {slot?.date} {slot?.startTime}–{slot?.endTime}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">Note: {b.visitReason}</p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>

                    {(b.status === 'BOOKED' || b.status === 'CHECKED_IN') && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {b.status === 'BOOKED' && (
                          <button
                            type="button"
                            disabled={busyId === b._id}
                            onClick={() => handleStatusUpdate(b._id, 'CHECKED_IN', 10)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Check In
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === b._id}
                          onClick={() => handleStatusUpdate(b._id, 'COMPLETED')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Complete Visit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === b._id}
                          onClick={() => handleStatusUpdate(b._id, 'NO_SHOW')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          No-Show
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleCreateSlot}
          className="mt-5 max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
        >
          <h2 className="text-base font-bold text-slate-900">Publish New Appointment Slot</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Clinic</label>
            <select
              required
              value={slotClinicId}
              onChange={(e) => setSlotClinicId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {clinics.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Date</label>
              <input
                type="date"
                required
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Start (HH:mm)</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">End (HH:mm)</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Service type</label>
              <input
                type="text"
                required
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Slot capacity (patients)
              </label>
              <input
                type="number"
                required
                min={1}
                max={50}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingSlot}
            className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {creatingSlot ? 'Publishing slot...' : 'Publish Slot'}
          </button>
        </form>
      )}
    </div>
  );
}
