import { Building2, Check, CheckCircle2, MapPin, Plus, UserCheck } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { Booking, BookingStatus, Clinic, PaginatedResponse } from '../types';

const DEFAULT_SERVICES = [
  'General Outpatient',
  'Maternal & Child Checkup',
  'Immunization',
  'Routine Screening',
  'Pharmacy Refill Queue',
];

export function StaffQueuePage() {
  const [tab, setTab] = useState<'queue' | 'slots' | 'clinics'>('queue');
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicFilter, setClinicFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [waitInputs, setWaitInputs] = useState<Record<string, number>>({});

  // Publish Slot Form state
  const [slotClinicId, setSlotClinicId] = useState('');
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:30');
  const [serviceType, setServiceType] = useState('General Outpatient');
  const [capacity, setCapacity] = useState(3);
  const [creatingSlot, setCreatingSlot] = useState(false);

  // Add Clinic Form state
  const [clinicName, setClinicName] = useState('');
  const [clinicCity, setClinicCity] = useState('Nairobi');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicAvgMinutes, setClinicAvgMinutes] = useState(15);
  const [selectedServices, setSelectedServices] = useState<string[]>(['General Outpatient']);
  const [customService, setCustomService] = useState('');
  const [weekdayOpen, setWeekdayOpen] = useState('08:00');
  const [weekdayClose, setWeekdayClose] = useState('17:00');
  const [creatingClinic, setCreatingClinic] = useState(false);

  const loadClinics = useCallback(async () => {
    try {
      const res = await apiRequest<PaginatedResponse<Clinic>>('/clinics?limit=50');
      setClinics(res.items);
      setSlotClinicId((prev) => prev || res.items[0]?._id || '');
    } catch {
      // Handled gracefully when empty
    }
  }, []);

  useEffect(() => {
    loadClinics();
  }, [loadClinics]);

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

  const toggleService = (service: string) => {
    setSelectedServices((prev) =>
      prev.includes(service)
        ? prev.length > 1
          ? prev.filter((s) => s !== service)
          : prev
        : [...prev, service],
    );
  };

  const handleAddCustomService = () => {
    const trimmed = customService.trim();
    if (!trimmed) return;
    if (!selectedServices.includes(trimmed)) {
      setSelectedServices((prev) => [...prev, trimmed]);
    }
    setCustomService('');
  };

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

  const handleCreateClinic = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingClinic(true);
    setFeedback(null);
    setError(null);
    try {
      const created = await apiRequest<Clinic>('/clinics', {
        method: 'POST',
        body: JSON.stringify({
          name: clinicName.trim(),
          city: clinicCity.trim(),
          address: clinicAddress.trim(),
          services: selectedServices,
          averageConsultationMinutes: Number(clinicAvgMinutes),
          openingHours: [{ day: 'Mon-Fri', open: weekdayOpen, close: weekdayClose }],
        }),
      });
      await loadClinics();
      setSlotClinicId(created._id);
      setServiceType(created.services[0] || 'General Outpatient');
      setClinicName('');
      setClinicAddress('');
      setFeedback(
        `Added "${created.name}" (${created.city}). You can now publish appointment slots for it.`,
      );
      setTab('slots');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add clinic');
    } finally {
      setCreatingClinic(false);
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
              Queue Operations, Clinics & Slots
            </h1>
            <p className="mt-1 text-sm text-[#52525B]">
              Check patients in, register community clinics, and publish open appointment capacity.
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-md border border-[#E5E2DA] bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('queue')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition ${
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
              className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'slots'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Publish Slot
            </button>
            <button
              type="button"
              onClick={() => setTab('clinics')}
              className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'clinics'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Add Clinic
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

      {tab === 'queue' && (
        <section className="mt-5 space-y-4">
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
                const isWalkIn = Boolean(b.walkInPatientName);
                const displayName = b.walkInPatientName || patient?.fullName || 'Patient';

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
                          <h2 className="text-sm font-semibold text-[#18181B]">{displayName}</h2>
                          <StatusBadge status={b.status} />
                          {isWalkIn && (
                            <span className="rounded border border-[#E5E2DA] bg-[#F8F7F4] px-1.5 py-0.5 text-[10px] font-medium text-[#52525B]">
                              Walk-in · booked by {patient?.fullName || 'staff'}
                            </span>
                          )}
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
      )}

      {tab === 'slots' && (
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
                onChange={(e) => {
                  const id = e.target.value;
                  setSlotClinicId(id);
                  const found = clinics.find((c) => c._id === id);
                  if (found?.services?.[0]) {
                    setServiceType(found.services[0]);
                  }
                }}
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
                <span>
                  {capacity} of {capacity} open
                </span>
                <span className="font-mono text-[#71717A]">0/{capacity}</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#F2F0EB]">
                <div className="h-full w-2 rounded-full bg-[#0F5149]" />
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'clinics' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateClinic}
            className="space-y-4 rounded-lg border border-[#E5E2DA] bg-white p-5 sm:p-6 lg:col-span-7"
          >
            <div className="border-b border-[#E5E2DA] pb-3">
              <h2 className="text-base font-bold text-[#18181B]">Register a Community Clinic</h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Added clinics appear immediately in the Clinics Directory and can receive slots.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="clinic-name" className="block text-xs font-semibold text-[#18181B]">
                  Clinic name
                </label>
                <input
                  id="clinic-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  placeholder="e.g. Kawangware Community Health Post (Demo)"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="clinic-city" className="block text-xs font-semibold text-[#18181B]">
                  City
                </label>
                <input
                  id="clinic-city"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={clinicCity}
                  onChange={(e) => setClinicCity(e.target.value)}
                  placeholder="Nairobi"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="clinic-address" className="block text-xs font-semibold text-[#18181B]">
                Street / Area address (invented demo address)
              </label>
              <input
                id="clinic-address"
                type="text"
                required
                minLength={4}
                maxLength={200}
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                placeholder="e.g. Plot 8, Gitanga Lane, Nairobi (Invented Address)"
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 text-sm focus:border-[#0F5149] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="clinic-open" className="block text-xs font-semibold text-[#18181B]">
                  Mon–Fri opens
                </label>
                <input
                  id="clinic-open"
                  type="time"
                  required
                  value={weekdayOpen}
                  onChange={(e) => setWeekdayOpen(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="clinic-close" className="block text-xs font-semibold text-[#18181B]">
                  Mon–Fri closes
                </label>
                <input
                  id="clinic-close"
                  type="time"
                  required
                  value={weekdayClose}
                  onChange={(e) => setWeekdayClose(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="clinic-avg" className="block text-xs font-semibold text-[#18181B]">
                  Avg visit (min)
                </label>
                <input
                  id="clinic-avg"
                  type="number"
                  required
                  min={5}
                  max={120}
                  value={clinicAvgMinutes}
                  onChange={(e) => setClinicAvgMinutes(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] px-3 font-mono text-sm focus:border-[#0F5149] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#18181B]">
                Services offered (embedded on clinic record)
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Array.from(new Set([...DEFAULT_SERVICES, ...selectedServices])).map((svc) => {
                  const active = selectedServices.includes(svc);
                  return (
                    <button
                      key={svc}
                      type="button"
                      onClick={() => toggleService(svc)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-[#0F5149] bg-[#EBF5F3] text-[#0F5149]'
                          : 'border-[#E5E2DA] bg-[#F8F7F4] text-[#52525B] hover:border-[#D4D0C5]'
                      }`}
                    >
                      {svc}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={customService}
                  onChange={(e) => setCustomService(e.target.value)}
                  placeholder="Add custom service..."
                  className="h-9 flex-1 rounded-md border border-[#D4D0C5] px-3 text-xs focus:border-[#0F5149] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomService}
                  className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EB]"
                >
                  Add
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingClinic}
              className="h-10 w-full rounded-md bg-[#0F5149] px-4 text-sm font-semibold text-white transition hover:bg-[#0B3F39] disabled:opacity-60"
            >
              {creatingClinic ? 'Adding clinic...' : 'Add Clinic'}
            </button>
          </form>

          {/* Live Clinic Directory Preview */}
          <aside className="rounded-lg border border-[#E5E2DA] bg-[#F2F0EB]/60 p-5 lg:col-span-5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
              Directory Card Preview
            </p>
            <div className="mt-3 rounded-lg border border-[#E5E2DA] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#18181B]">
                  {clinicName.trim() || 'New Community Clinic'}
                </h3>
                <span className="font-mono text-[11px] text-[#71717A]">
                  {clinicCity.trim() || 'City'}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#52525B]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                <span>{clinicAddress.trim() || 'Demo clinic address'}</span>
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-[#71717A] tabular-nums">
                Mon-Fri {weekdayOpen}–{weekdayClose} · ~{clinicAvgMinutes} min/visit
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {selectedServices.map((svc) => (
                  <span
                    key={svc}
                    className="rounded bg-[#F2F0EB] px-2 py-0.5 text-[11px] font-medium text-[#52525B]"
                  >
                    {svc}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 text-xs text-[#52525B]">
              <p className="font-semibold text-[#18181B]">Active clinics ({clinics.length})</p>
              <ul className="mt-2 space-y-1">
                {clinics.map((c) => (
                  <li key={c._id} className="flex justify-between gap-2 text-xs">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[#71717A]">{c.city}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
