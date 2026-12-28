import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  Users,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { Booking, Clinic, PaginatedResponse, Slot } from '../types';

export function ClinicsSlotsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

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
      const created = await apiRequest<Booking>('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          slotId: bookingSlot._id,
          visitReason: visitReason.trim() || 'General outpatient check-in',
        }),
      });
      setBookingFeedback({
        type: 'success',
        message: `Booked! You are Queue #${created.queueNumber} for ${bookingSlot.date} at ${bookingSlot.startTime}.`,
        booking: created,
      });
      setBookingSlot(null);
      setVisitReason('');
      fetchSlots();
    } catch (err) {
      setBookingFeedback({
        type: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Could not complete booking. Please try another slot.',
      });
      fetchSlots();
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {/* Hero header */}
      <section className="rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-700 p-5 text-white shadow-sm sm:p-6">
        <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
          SDG 3.8 • Essential Health Access
        </span>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
          Book a community clinic slot before you walk in
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-teal-50">
          See open appointment slots in real time, reserve your place in the queue, and cut
          unnecessary waiting at the clinic. (Scheduling demo only — no medical advice or real
          patient data.)
        </p>

        {/* Server-side search & city filter bar (C8) */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search clinic name, service, or area..."
              className="w-full rounded-xl bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-teal-300 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by city"
            value={city}
            onChange={(e) => updateFilters({ city: e.target.value, page: 1 })}
            className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:ring-2 focus:ring-teal-300 focus:outline-none"
          >
            <option value="">All cities</option>
            <option value="Nairobi">Nairobi</option>
            <option value="Kisumu">Kisumu</option>
            <option value="Mombasa">Mombasa</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Search
          </button>
        </form>
      </section>

      {bookingFeedback && (
        <div
          role="status"
          className={`mt-4 flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
            bookingFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="text-sm font-medium">{bookingFeedback.message}</p>
          </div>
          {bookingFeedback.type === 'success' && (
            <Link
              to="/bookings"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              View My Bookings
            </Link>
          )}
        </div>
      )}

      {/* Main two-column layout (stacks cleanly at 360px) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Paginated Clinics List */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Clinics {clinicsData ? `(${clinicsData.meta.total})` : ''}
            </h2>
            {(search || city) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateFilters({ search: '', city: '', page: 1 });
                }}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {clinicsLoading ? (
            <LoadingState label="Loading clinics..." />
          ) : clinicsError ? (
            <ErrorState message={clinicsError} onRetry={fetchClinics} />
          ) : !clinicsData || clinicsData.items.length === 0 ? (
            <EmptyState
              title="No matching clinics"
              description="Try clearing your search or selecting a different city."
            />
          ) : (
            <>
              <div className="space-y-3">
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
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        isSelected
                          ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-200'
                          : 'border-slate-200 bg-white hover:border-teal-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{clinic.name}</h3>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {clinic.city}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{clinic.address}</span>
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {clinic.services.map((svc) => (
                          <span
                            key={svc}
                            className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800"
                          >
                            {svc}
                          </span>
                        ))}
                      </div>
                      {clinic.openingHours.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          {clinic.openingHours.map((oh) => (
                            <span key={`${oh.day}-${oh.open}`}>
                              <strong className="font-semibold text-slate-700">{oh.day}:</strong>{' '}
                              {oh.open}–{oh.close}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Server-side Pagination controls (C8) */}
              {clinicsData.meta.totalPages > 1 && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateFilters({ page: page - 1 })}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <span className="font-medium text-slate-600">
                    Page {clinicsData.meta.page} of {clinicsData.meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= clinicsData.meta.totalPages}
                    onClick={() => updateFilters({ page: page + 1 })}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Slots for Selected Clinic + Booking Panel */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {selectedClinic ? `Slots at ${selectedClinic.name}` : 'Select a clinic'}
              </h2>
              {selectedClinic && (
                <p className="text-xs text-slate-500">
                  Average visit ~{selectedClinic.averageConsultationMinutes} min
                </p>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              Open slots only
            </label>
          </div>

          {!selectedClinic ? (
            <EmptyState
              title="Choose a clinic"
              description="Tap any clinic to inspect its open appointment time slots."
            />
          ) : slotsLoading ? (
            <LoadingState label="Checking live slot availability..." />
          ) : slotsError ? (
            <ErrorState message={slotsError} onRetry={fetchSlots} />
          ) : slots.length === 0 ? (
            <EmptyState
              title="No open slots right now"
              description="Try unchecking 'Open slots only' or pick another clinic."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {slots.map((slot) => {
                const remaining = Math.max(0, slot.capacity - slot.bookedCount);
                const isSelected = bookingSlot?._id === slot._id;
                const canBook = slot.status === 'OPEN' && remaining > 0;

                return (
                  <div
                    key={slot._id}
                    className={`rounded-2xl border p-4 transition ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-200'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <Calendar className="h-3.5 w-3.5 text-teal-600" />
                        {slot.date}
                      </div>
                      <StatusBadge status={slot.status} />
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-base font-bold text-slate-900">
                      <Clock className="h-4 w-4 text-teal-600" />
                      {slot.startTime} – {slot.endTime}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-600">{slot.serviceType}</p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {remaining} of {slot.capacity} left
                      </span>
                      <button
                        type="button"
                        disabled={!canBook}
                        onClick={() => {
                          setBookingSlot(slot);
                          setBookingFeedback(null);
                        }}
                        className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {canBook ? 'Reserve' : 'Full'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Booking Confirmation Form */}
          {bookingSlot && (
            <form
              onSubmit={handleBookSlot}
              className="rounded-2xl border-2 border-teal-600 bg-white p-5 shadow-sm"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Confirm Slot: {bookingSlot.date} ({bookingSlot.startTime}–{bookingSlot.endTime})
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {bookingSlot.serviceType} • Atomic reservation ensures this slot cannot be
                double-booked.
              </p>

              <div className="mt-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Scheduling note (non-diagnostic, invented demo text only)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={visitReason}
                  onChange={(e) => setVisitReason(e.target.value)}
                  placeholder="e.g. Routine blood pressure check or immunization card review"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={bookingSubmitting}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {bookingSubmitting
                    ? 'Reserving slot...'
                    : user
                      ? 'Confirm Booking'
                      : 'Sign in to Book'}
                </button>
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
