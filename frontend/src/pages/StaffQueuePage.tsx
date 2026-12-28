import { Check, CheckCircle2, Plus, UserCheck } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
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
  const [waitInputs, setWaitInputs] = useState<Record<string, number>>({});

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

  const queueCounts = useMemo(() => {
    let waiting = 0;
    let checkedIn = 0;
    let completed = 0;
    for (const b of bookings) {
      if (b.status === 'BOOKED') waiting += 1;
      if (b.status === 'CHECKED_IN') checkedIn += 1;
      if (b.status === 'COMPLETED') completed += 1;
    }
    return { waiting, checkedIn, completed };
  }, [bookings]);

  const selectedSlotClinic = clinics.find((c) => c._id === slotClinicId);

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
      setFeedback(`Updated queue entry to ${status.replace('_', ' ').toLowerCase()}.`);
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
      setFeedback(`Published slot for ${slotDate} (${startTime}–${endTime}), capacity ${capacity}.`);
      setTab('queue');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create slot');
    } finally {
      setCreatingSlot(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Header + Tabs */}
      <header className="border-b border-[#E5E2DA] pb-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0F5149]">
              Clinic Staff Console
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#18181B]">
              Queue Operations & Slot Publishing
            </h1>
            <p className="mt-1 text-sm text-[#52525B]">
              Advance patients from arrival through completion and open new clinic capacity.
            </p>
          </div>

          <div className="inline-flex rounded-md border border-[#E5E2DA] bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('queue')}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'queue'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Live Queue
            </button>
            <button
              type="button"
              onClick={() => setTab('slots')}
              className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'slots'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Publish Slot
            </button>
          </div>
        </div>

        {/* Live operational counts strip */}
        {tab === 'queue' && (
          <div className="mt-5 grid grid-cols-3 divide-x divide-[#E5E2DA] rounded-lg border border-[#E5E2DA] bg-white">
            <div className="px-4 py-3">
              <span className="block text-[11px] font-medium text-[#71717A]">Waiting</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-[#18181B] tabular-nums">
                {queueCounts.waiting}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[11px] font-medium text-[#71717A]">In Clinic</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-amber-700 tabular-nums">
                {queueCounts.checkedIn}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[11px] font-medium text-[#71717A]">Completed</span>
              <span className="mt-0.5 block font-mono text-xl font-bold text-[#0F5149] tabular-nums">
                {queueCounts.completed}
              </span>
            </div>
          </div>
        )}
      </header>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-center gap-2 rounded-md border border-[#C5E2DC] bg-[#EBF5F3] px-4 py-3 text-xs font-medium text-[#0F5149]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="mt-5">
          <ErrorState message={error} onRetry={loadQueue} />
        </div>
      )}

      {tab === 'queue' ? (
        <section className="mt-5 space-y-4">
          {/* Toolbar filters */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <select
              aria-label="Filter queue by clinic"
              value={clinicFilter}
              onChange={(e) => setClinicFilter(e.target.value)}
              className="h-9 flex-1 rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#18181B] focus:border-[#0F5149] focus:outline-none"
            >
              <option value="">All clinics</option>
              {clinics.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter queue by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BookingStatus | '')}
              className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#18181B] focus:border-[#0F5149] focus:outline-none sm:w-48"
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
            <LoadingState label="Loading live clinic queue..." />
          ) : bookings.length === 0 ? (
            <EmptyState
              title="No patients in this view"
              description="Adjust your clinic or status filters, or publish new slots for patients to book."
            />
          ) : (
            <div className="divide-y divide-[#E5E2DA] overflow-hidden rounded-lg border border-[#E5E2DA] bg-white">
              {bookings.map((b) => {
                const patient = typeof b.patientId === 'object' ? b.patientId : null;
                const clinic = typeof b.clinicId === 'object' ? b.clinicId : null;
                const slot = typeof b.slotId === 'object' ? b.slotId : null;
                const waitVal = waitInputs[b._id] ?? 10;

                return (
                  <div
                    key={b._id}
                    className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#F2F0EB] font-mono text-sm font-bold text-[#0F5149] tabular-nums">
                        #{String(b.queueNumber).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-semibold text-[#18181B]">
                            {patient?.fullName || 'Patient'}
                          </h2>
                          <StatusBadge status={b.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-[#52525B]">
                          {clinic?.name} ·{' '}
                          <span className="font-mono tabular-nums">
                            {slot?.date} {slot?.startTime}–{slot?.endTime}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-[#71717A]">{b.visitReason}</p>
                      </div>
                    </div>

                    {(b.status === 'BOOKED' || b.status === 'CHECKED_IN') && (
                      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                        {b.status === 'BOOKED' && (
                          <>
                            <label className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E2DA] bg-[#F8F7F4] px-2 py-1 text-[11px] text-[#52525B]">
                              <span>Wait (min)</span>
                              <input
                                type="number"
                                min={0}
                                max={240}
                                value={waitVal}
                                onChange={(e) =>
                                  setWaitInputs((prev) => ({
                                    ...prev,
                                    [b._id]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-12 rounded border border-[#D4D0C5] bg-white px-1.5 py-0.5 text-center font-mono text-xs text-[#18181B]"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={busyId === b._id}
                              onClick={() => handleStatusUpdate(b._id, 'CHECKED_IN', waitVal)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#18181B] px-3 text-xs font-semibold text-white transition hover:bg-[#27272A] disabled:opacity-50"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Check in
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          disabled={busyId === b._id}
                          onClick={() => handleStatusUpdate(b._id, 'COMPLETED')}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0F5149] px-3 text-xs font-semibold text-white transition hover:bg-[#0B3F39] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Complete
                        </button>

                        <button
                          type="button"
                          disabled={busyId === b._id}
                          onClick={() => handleStatusUpdate(b._id, 'NO_SHOW')}
                          className="h-8 rounded-md px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          No-show
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateSlot}
            className="space-y-4 rounded-lg border border-[#E5E2DA] bg-white p-5 sm:p-6 lg:col-span-7"
          >
            <div className="border-b border-[#E5E2DA] pb-3">
              <h2 className="text-base font-bold text-[#18181B]">Publish Appointment Window</h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Published slots become immediately available to patients on the booking screen.
              </p>
            </div>

            <div>
              <label htmlFor="slot-clinic" className="block text-xs font-semibold text-[#18181B]">
                Clinic
              </label>
              <select
                id="slot-clinic"
                required
                value={slotClinicId}
                onChange={(e) => setSlotClinicId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm focus:border-[#0F5149] focus:outline-none"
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
                <label htmlFor="slot-date" className="block text-xs font-semibold text-[#18181B]">
                  Date
                </label>
                <input
                  id="slot-date"
                  type="date"
                  required
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="slot-start" className="block text-xs font-semibold text-[#18181B]">
                  Start
                </label>
                <input
                  id="slot-start"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="slot-end" className="block text-xs font-semibold text-[#18181B]">
                  End
                </label>
                <input
                  id="slot-end"
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="slot-service" className="block text-xs font-semibold text-[#18181B]">
                  Service type
                </label>
                <input
                  id="slot-service"
                  type="text"
                  required
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="slot-capacity"
                  className="block text-xs font-semibold text-[#18181B]"
                >
                  Capacity (patients)
                </label>
                <input
                  id="slot-capacity"
                  type="number"
                  required
                  min={1}
                  max={50}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingSlot}
              className="h-10 w-full rounded-md bg-[#0F5149] px-4 text-sm font-semibold text-white transition hover:bg-[#0B3F39] disabled:opacity-60"
            >
              {creatingSlot ? 'Publishing slot...' : 'Publish Appointment Slot'}
            </button>
          </form>

          {/* Live Patient Preview */}
          <aside className="rounded-lg border border-[#E5E2DA] bg-[#F2F0EB]/60 p-5 lg:col-span-5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
              Patient View Preview
            </p>
            <div className="mt-3 rounded-lg border border-[#E5E2DA] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-[#18181B] tabular-nums">
                  {startTime} – {endTime}
                </span>
                <StatusBadge status="OPEN" />
              </div>
              <p className="mt-1 text-xs font-medium text-[#52525B]">
                {serviceType || 'General Outpatient'}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#71717A]">
                {slotDate} · {selectedSlotClinic?.name || 'Selected clinic'}
              </p>
              <div className="mt-3 flex items-center justify-between text-[11px] text-[#52525B]">
                <span>{capacity} of {capacity} open</span>
                <span className="font-mono text-[#71717A]">0/{capacity}</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#F2F0EB]">
                <div className="h-full w-2 rounded-full bg-[#0F5149]" />
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
