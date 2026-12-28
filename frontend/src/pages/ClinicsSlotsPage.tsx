import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../api/client';
import {
  ClinicListSkeleton,
  EmptyState,
  ErrorState,
  SlotGridSkeleton,
} from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { Booking, Clinic, PaginatedResponse, Slot } from '../types';

const CITY_OPTIONS = ['', 'Nairobi', 'Kisumu', 'Mombasa'];

const SERVICE_NOTE_SUGGESTIONS: Record<string, string[]> = {
  'Maternal & Child Checkup': [
    'Maternal & Child Checkup',
    'Antenatal routine check-in',
    'Postnatal follow-up visit',
    'Child growth monitoring',
  ],
  Immunization: [
    'Immunization',
    'Childhood vaccination schedule',
    'Immunization card review',
    'Booster dose check-in',
  ],
  'Pharmacy Refill Queue': [
    'Pharmacy Refill Queue',
    'Routine prescription pickup',
    'Monthly medication refill',
  ],
  'Routine Screening': [
    'Routine Screening',
    'Routine blood pressure check',
    'General wellness screening',
  ],
  'General Outpatient': [
    'General Outpatient',
    'Routine blood pressure check',
    'Follow-up wellness check',
  ],
};

function getSuggestionsForService(serviceType: string): string[] {
  const exact = SERVICE_NOTE_SUGGESTIONS[serviceType];
  if (exact) return exact;
  return [serviceType, `${serviceType} — routine check-in`, `${serviceType} — follow-up visit`];
}

function formatDateHeading(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const target = new Date(Date.UTC(year, month - 1, day));
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((target.getTime() - todayUtc) / 86400000);

  const formatted = target.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  if (diffDays === 0) return `Today · ${formatted}`;
  if (diffDays === 1) return `Tomorrow · ${formatted}`;
  return formatted;
}

export function ClinicsSlotsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const bookingPanelRef = useRef<HTMLFormElement | null>(null);

  // URL-synced server-side filter & pagination state (C8, Q12)
  const search = searchParams.get('search') || '';
  const city = searchParams.get('city') || '';
  const page = Number(searchParams.get('page') || '1') || 1;

  const [searchInput, setSearchInput] = useState(search);
  const [clinicsData, setClinicsData] = useState<PaginatedResponse<Clinic> | null>(null);
  const [clinicsLoading, setClinicsLoading] = useState(true);
  const [clinicsError, setClinicsError] = useState<string | null>(null);

  const [selectedClinic, setSelectedClinic] = useState<Clinic | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(true);

  const [bookingSlot, setBookingSlot] = useState<Slot | null>(null);
  const [visitReason, setVisitReason] = useState('');
  const [assistedPatientName, setAssistedPatientName] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    booking?: Booking;
  } | null>(null);

  const fetchClinics = useCallback(async () => {
    setClinicsLoading(true);
    setClinicsError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '6');
      if (search.trim()) params.set('search', search.trim());
      if (city.trim()) params.set('city', city.trim());

      const res = await apiRequest<PaginatedResponse<Clinic>>(`/clinics?${params.toString()}`);
      setClinicsData(res);
      setSelectedClinic((prev) => {
        if (prev && res.items.some((c) => c._id === prev._id)) return prev;
        return res.items[0] || null;
      });
    } catch (err) {
      setClinicsError(err instanceof Error ? err.message : 'Failed to load clinics');
    } finally {
      setClinicsLoading(false);
    }
  }, [page, search, city]);

  useEffect(() => {
    fetchClinics();
  }, [fetchClinics]);

  const fetchSlots = useCallback(async () => {
    if (!selectedClinic) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    setSlotsError(null);
    try {
      const params = new URLSearchParams({
        clinicId: selectedClinic._id,
        limit: '25',
        onlyAvailable: String(onlyAvailable),
      });
      const res = await apiRequest<PaginatedResponse<Slot>>(`/slots?${params.toString()}`);
      setSlots(res.items);
    } catch (err) {
      setSlotsError(err instanceof Error ? err.message : 'Failed to load appointment slots');
    } finally {
      setSlotsLoading(false);
    }
  }, [selectedClinic, onlyAvailable]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const groupedSlots = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      const list = map.get(slot.date) || [];
      list.push(slot);
      map.set(slot.date, list);
    }
    return Array.from(map.entries());
  }, [slots]);

  const updateFilters = (next: { search?: string; city?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.search !== undefined ? next.search : search;
    const c = next.city !== undefined ? next.city : city;
    const p = next.page !== undefined ? next.page : 1;
    if (s.trim()) params.set('search', s.trim());
    if (c.trim()) params.set('city', c.trim());
    if (p > 1) params.set('page', String(p));
    setSearchParams(params);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateFilters({ search: searchInput, page: 1 });
  };

  const handleSelectSlot = (slot: Slot) => {
    // Visitors must sign in before reserving a slot
    if (!user) {
      navigate('/auth', {
        state: {
          reason: 'reserve',
          clinicName: selectedClinic?.name || 'Community Clinic',
          slotSummary: `${formatDateHeading(slot.date)} · ${slot.startTime}–${slot.endTime} (${slot.serviceType})`,
          returnTo: `${location.pathname}${location.search}`,
        },
      });
      return;
    }

    setBookingSlot(slot);
    setVisitReason(slot.serviceType);
    setAssistedPatientName('');
    setBookingFeedback(null);
    setTimeout(() => {
      bookingPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const handleBookSlot = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookingSlot) return;

    if (!user) {
      navigate('/auth');
      return;
    }

    setBookingSubmitting(true);
    setBookingFeedback(null);
    try {
      const baseNote = visitReason.trim() || bookingSlot.serviceType;
      const bodyPayload: {
        slotId: string;
        visitReason: string;
        walkInPatientName?: string;
      } = {
        slotId: bookingSlot._id,
        visitReason: baseNote,
      };
      if (user.role === 'clinic_staff' && assistedPatientName.trim()) {
        bodyPayload.walkInPatientName = assistedPatientName.trim();
      }

      const created = await apiRequest<Booking>('/bookings', {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });
      setBookingFeedback({
        type: 'success',
        message:
          user.role === 'clinic_staff'
            ? `Queue #${String(created.queueNumber).padStart(2, '0')} booked for ${assistedPatientName.trim()} (${bookingSlot.date}, ${bookingSlot.startTime}–${bookingSlot.endTime}).`
            : `Queue #${String(created.queueNumber).padStart(2, '0')} reserved for ${bookingSlot.date}, ${bookingSlot.startTime}–${bookingSlot.endTime} (${bookingSlot.serviceType}).`,
        booking: created,
      });
      setBookingSlot(null);
      setVisitReason('');
      setAssistedPatientName('');
      fetchSlots();
    } catch (err) {
      setBookingFeedback({
        type: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Could not complete booking. Please select another slot.',
      });
      fetchSlots();
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Editorial Page Header */}
      <header className="border-b border-[#E5E2DA] pb-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0F5149]">
              SDG 3.8 · Community Health Access
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#18181B] sm:text-[30px] sm:leading-tight">
              Book a clinic slot before you walk in
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">
              Inspect real-time appointment capacity across community clinics and reserve a
              guaranteed queue number.
            </p>
          </div>

          {/* Inline search form */}
          <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 lg:w-auto lg:min-w-[340px]">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search clinic, area, or service"
                aria-label="Search clinics"
                className="h-9 w-full rounded-md border border-[#D4D0C5] bg-white pr-3 pl-9 text-sm text-[#18181B] placeholder:text-[#71717A] transition focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-9 shrink-0 rounded-md bg-[#18181B] px-3.5 text-xs font-semibold text-white transition hover:bg-[#27272A]"
            >
              Search
            </button>
          </form>
        </div>

        {/* City filter chips + active filter count */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by city">
            {CITY_OPTIONS.map((option) => {
              const active = city.toLowerCase() === option.toLowerCase();
              return (
                <button
                  key={option || 'all'}
                  type="button"
                  onClick={() => updateFilters({ city: option, page: 1 })}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-[#0F5149] text-white'
                      : 'border border-[#E5E2DA] bg-white text-[#52525B] hover:border-[#D4D0C5] hover:text-[#18181B]'
                  }`}
                >
                  {option || 'All cities'}
                </button>
              );
            })}
            {(search || city) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateFilters({ search: '', city: '', page: 1 });
                }}
                className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-[#71717A] hover:text-[#18181B]"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {clinicsData && (
            <p className="font-mono text-xs text-[#71717A] tabular-nums">
              {clinicsData.meta.total} {clinicsData.meta.total === 1 ? 'clinic' : 'clinics'}
            </p>
          )}
        </div>
      </header>

      {/* Booking feedback banner */}
      {bookingFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-5 flex flex-col justify-between gap-3 rounded-lg border px-4 py-3.5 sm:flex-row sm:items-center ${
            bookingFeedback.type === 'success'
              ? 'border-[#C5E2DC] bg-[#EBF5F3] text-[#0F5149]'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-sm font-medium">{bookingFeedback.message}</p>
          </div>
          {bookingFeedback.type === 'success' && (
            <Link
              to={user?.role === 'clinic_staff' ? '/staff' : '/bookings'}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#0F5149] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0B3F39]"
            >
              {user?.role === 'clinic_staff' ? 'Open Staff Desk' : 'View My Bookings'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* Two-Pane Scheduling Workspace */}
      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Left Pane: Clinic Directory */}
        <section aria-label="Clinic directory" className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#71717A]">
              1. Select a clinic
            </h2>
          </div>

          {clinicsLoading ? (
            <ClinicListSkeleton />
          ) : clinicsError ? (
            <ErrorState message={clinicsError} onRetry={fetchClinics} />
          ) : !clinicsData || clinicsData.items.length === 0 ? (
            <EmptyState
              title="No clinics match your filter"
              description="Try clearing your search terms or switching back to all cities."
            />
          ) : (
            <>
              <div className="divide-y divide-[#E5E2DA] overflow-hidden rounded-lg border border-[#E5E2DA] bg-white">
                {clinicsData.items.map((clinic) => {
                  const isSelected = selectedClinic?._id === clinic._id;
                  return (
                    <button
                      key={clinic._id}
                      type="button"
                      onClick={() => {
                        setSelectedClinic(clinic);
                        setBookingSlot(null);
                      }}
                      aria-pressed={isSelected}
                      className={`group relative block w-full px-4 py-4 text-left transition ${
                        isSelected
                          ? 'bg-[#EBF5F3]/70'
                          : 'bg-white hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {isSelected && (
                        <span
                          className="absolute inset-y-0 left-0 w-[3px] bg-[#0F5149]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[14px] font-semibold leading-snug text-[#18181B]">
                          {clinic.name}
                        </h3>
                        <span className="shrink-0 font-mono text-[11px] font-medium text-[#71717A]">
                          {clinic.city}
                        </span>
                      </div>

                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#52525B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#71717A]" aria-hidden="true" />
                        <span className="truncate">{clinic.address}</span>
                      </p>

                      {clinic.openingHours.length > 0 && (
                        <p className="mt-1.5 font-mono text-[11px] text-[#71717A] tabular-nums">
                          {clinic.openingHours
                            .map((oh) => `${oh.day} ${oh.open}–${oh.close}`)
                            .join('  ·  ')}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {clinic.services.map((svc) => (
                          <span
                            key={svc}
                            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                              isSelected
                                ? 'bg-white/90 text-[#0F5149] border border-[#C5E2DC]'
                                : 'bg-[#F2F0EB] text-[#52525B]'
                            }`}
                          >
                            {svc}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Server-side Pagination */}
              {clinicsData.meta.totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between rounded-md border border-[#E5E2DA] bg-white px-3 py-2 text-xs">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateFilters({ page: page - 1 })}
                    className="inline-flex items-center gap-1 font-medium text-[#18181B] disabled:opacity-35"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                    Page {clinicsData.meta.page} / {clinicsData.meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= clinicsData.meta.totalPages}
                    onClick={() => updateFilters({ page: page + 1 })}
                    className="inline-flex items-center gap-1 font-medium text-[#18181B] disabled:opacity-35"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Right Pane: Live Slot Schedule & Reservation Sheet */}
        <section aria-label="Available appointment slots" className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#71717A]">
              2. Pick a time slot
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#52525B] select-none">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#D4D0C5] accent-[#0F5149]"
              />
              Show open slots only
            </label>
          </div>

          {/* Focused Reservation Sheet (authenticated users only) */}
          {user && bookingSlot && selectedClinic && (
            <form
              ref={bookingPanelRef}
              onSubmit={handleBookSlot}
              className="mb-5 rounded-lg border border-[#0F5149] bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#E5E2DA] pb-3.5">
                <div>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#0F5149]">
                    {user.role === 'clinic_staff'
                      ? 'Assisted booking for a patient'
                      : 'Confirm reservation'}
                  </p>
                  <h3 className="mt-0.5 text-base font-bold text-[#18181B]">
                    {selectedClinic.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-[#52525B] tabular-nums">
                    {formatDateHeading(bookingSlot.date)} · {bookingSlot.startTime}–
                    {bookingSlot.endTime} · {bookingSlot.serviceType}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close reservation panel"
                  onClick={() => setBookingSlot(null)}
                  className="rounded-md p-1 text-[#71717A] hover:bg-[#F2F0EB] hover:text-[#18181B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {user.role === 'clinic_staff' && (
                <div className="mt-4">
                  <label
                    htmlFor="assisted-patient-input"
                    className="block text-xs font-semibold text-[#18181B]"
                  >
                    Patient name (booking on behalf of someone else)
                  </label>
                  <input
                    id="assisted-patient-input"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={assistedPatientName}
                    onChange={(e) => setAssistedPatientName(e.target.value)}
                    placeholder="e.g. Samuel Kiprop (Demo Walk-in)"
                    className="mt-1.5 h-9 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#18181B] placeholder:text-[#71717A] focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
                  />
                </div>
              )}

              <div className="mt-4">
                <label
                  htmlFor="visit-reason-input"
                  className="block text-xs font-semibold text-[#18181B]"
                >
                  Scheduling note ({bookingSlot.serviceType})
                </label>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  Matched to your selected slot service — keep it brief (no real medical records).
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {getSuggestionsForService(bookingSlot.serviceType).map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setVisitReason(reason)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                        visitReason === reason
                          ? 'border-[#0F5149] bg-[#EBF5F3] text-[#0F5149]'
                          : 'border-[#E5E2DA] bg-[#F8F7F4] text-[#52525B] hover:border-[#D4D0C5]'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                <input
                  id="visit-reason-input"
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={visitReason}
                  onChange={(e) => setVisitReason(e.target.value)}
                  placeholder={`e.g. ${bookingSlot.serviceType}`}
                  className="mt-2.5 h-9 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#18181B] placeholder:text-[#71717A] focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[#71717A]">
                  Protected by atomic capacity lock — no double-booking.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingSlot(null)}
                    className="h-9 rounded-md border border-[#E5E2DA] bg-white px-3.5 text-xs font-semibold text-[#52525B] hover:bg-[#F2F0EB]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingSubmitting}
                    className="h-9 rounded-md bg-[#0F5149] px-4 text-xs font-semibold text-white transition hover:bg-[#0B3F39] disabled:opacity-60"
                  >
                    {bookingSubmitting
                      ? 'Reserving...'
                      : user.role === 'clinic_staff'
                        ? 'Confirm Assisted Booking'
                        : 'Reserve Queue Spot'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Selected Clinic Schedule Header */}
          {selectedClinic && (
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-[#E5E2DA] bg-white px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#18181B]">{selectedClinic.name}</h3>
                <p className="text-xs text-[#71717A]">{selectedClinic.address}</p>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-[#52525B] tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#0F5149]" aria-hidden="true" />~
                {selectedClinic.averageConsultationMinutes} min/visit
              </span>
            </div>
          )}

          {!selectedClinic ? (
            <EmptyState
              title="Select a clinic on the left"
              description="Choose any community clinic to view open appointment windows grouped by date."
            />
          ) : slotsLoading ? (
            <SlotGridSkeleton />
          ) : slotsError ? (
            <ErrorState message={slotsError} onRetry={fetchSlots} />
          ) : groupedSlots.length === 0 ? (
            <EmptyState
              title="No open slots right now"
              description="Uncheck 'Show open slots only' to see full windows, or try another clinic."
            />
          ) : (
            <div className="space-y-6">
              {groupedSlots.map(([date, daySlots]) => (
                <div key={date}>
                  <div className="mb-2.5 flex items-center gap-3">
                    <h3 className="text-xs font-semibold text-[#18181B]">
                      {formatDateHeading(date)}
                    </h3>
                    <div className="h-px flex-1 bg-[#E5E2DA]" aria-hidden="true" />
                    <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                      {daySlots.length} {daySlots.length === 1 ? 'slot' : 'slots'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {daySlots.map((slot) => {
                      const remaining = Math.max(0, slot.capacity - slot.bookedCount);
                      const fillPct = Math.min(
                        100,
                        Math.round((slot.bookedCount / Math.max(1, slot.capacity)) * 100),
                      );
                      const isSelected = bookingSlot?._id === slot._id;
                      const canBook = slot.status === 'OPEN' && remaining > 0;
                      const isLastSpot = canBook && remaining === 1;

                      return (
                        <div
                          key={slot._id}
                          className={`rounded-lg border p-3.5 transition ${
                            isSelected
                              ? 'border-[#0F5149] bg-[#EBF5F3]/50 ring-1 ring-[#0F5149]'
                              : 'border-[#E5E2DA] bg-white hover:border-[#C5E2DC]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[14px] font-semibold text-[#18181B] tabular-nums">
                              {slot.startTime} – {slot.endTime}
                            </span>
                            <StatusBadge status={slot.status} />
                          </div>

                          <p className="mt-1 text-xs font-medium text-[#52525B]">
                            {slot.serviceType}
                          </p>

                          {/* Capacity bar */}
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-[11px]">
                              <span
                                className={`font-medium ${
                                  isLastSpot
                                    ? 'text-[#C25E28] font-semibold'
                                    : canBook
                                      ? 'text-[#52525B]'
                                      : 'text-[#71717A]'
                                }`}
                              >
                                {isLastSpot
                                  ? 'Last spot left'
                                  : canBook
                                    ? `${remaining} of ${slot.capacity} open`
                                    : `0 of ${slot.capacity} open`}
                              </span>
                              <span className="font-mono text-[#71717A] tabular-nums">
                                {slot.bookedCount}/{slot.capacity}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F0EB]">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  !canBook
                                    ? 'bg-rose-500'
                                    : isLastSpot
                                      ? 'bg-[#C25E28]'
                                      : 'bg-[#0F5149]'
                                }`}
                                style={{ width: `${Math.max(fillPct, canBook ? 8 : 100)}%` }}
                              />
                            </div>
                          </div>

                          <div className="mt-3 flex justify-end">
                            <button
                              type="button"
                              disabled={!canBook}
                              onClick={() => handleSelectSlot(slot)}
                              className={`h-8 rounded-md px-3 text-xs font-semibold transition ${
                                isSelected
                                  ? 'bg-[#0F5149] text-white'
                                  : canBook
                                    ? 'border border-[#D4D0C5] bg-white text-[#18181B] hover:border-[#0F5149] hover:bg-[#0F5149] hover:text-white'
                                    : 'bg-[#F2F0EB] text-[#71717A] cursor-not-allowed'
                              }`}
                            >
                              {isSelected
                                ? 'Selected'
                                : !canBook
                                  ? 'Unavailable'
                                  : user?.role === 'clinic_staff'
                                    ? 'Book for patient'
                                    : 'Reserve'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
