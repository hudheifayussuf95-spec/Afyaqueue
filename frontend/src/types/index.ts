export type UserRole = 'patient' | 'clinic_staff';

export type BookingStatus = 'BOOKED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type SlotStatus = 'OPEN' | 'FULL' | 'CLOSED';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  clinicId?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface OpeningHour {
  day: string;
  open: string;
  close: string;
}

export interface Clinic {
  _id: string;
  name: string;
  city: string;
  address: string;
  services: string[];
  openingHours: OpeningHour[];
  averageConsultationMinutes: number;
  isActive: boolean;
}

export interface Slot {
  _id: string;
  clinicId: string | { _id: string; name: string; city: string; address: string };
  date: string;
  startTime: string;
  endTime: string;
  scheduledAt: string;
  serviceType: string;
  capacity: number;
  bookedCount: number;
  status: SlotStatus;
}

export interface Booking {
  _id: string;
  patientId: string | { _id: string; fullName: string; email: string };
  clinicId: string | { _id: string; name: string; city: string; address: string };
  slotId:
    | string
    | {
        _id: string;
        date: string;
        startTime: string;
        endTime: string;
        serviceType: string;
        capacity: number;
        bookedCount: number;
        status: SlotStatus;
      };
  queueNumber: number;
  walkInPatientName?: string | null;
  visitReason: string;
  status: BookingStatus;
  scheduledAt: string;
  checkedInAt?: string | null;
  completedAt?: string | null;
  waitTimeMinutes?: number | null;
  createdAt: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ImpactSummary {
  sdgTarget: string;
  generatedAt: string;
  totals: {
    totalBookings: number;
    completedBookings: number;
    checkedInBookings: number;
    activeBooked: number;
    cancelledBookings: number;
    noShowBookings: number;
    completionRatePercent: number;
    avgWaitTimeMinutes: number | null;
  };
  byStatus: Array<{ status: BookingStatus; count: number }>;
  byClinic: Array<{
    clinicId: string;
    clinicName: string;
    city: string;
    totalBookings: number;
    completedBookings: number;
    completionRatePercent: number;
    avgWaitTimeMinutes: number | null;
  }>;
}
