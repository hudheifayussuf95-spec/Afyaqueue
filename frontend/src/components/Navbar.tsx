import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

function getInitials(name: string): string {
  const parts = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AQ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAuthPage = location.pathname === '/auth';

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/auth');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative px-3 py-1.5 text-[13.5px] font-medium transition-colors rounded-md ${
      isActive
        ? 'bg-[#EBF5F3] text-[#0F5149] font-semibold'
        : 'text-[#52525B] hover:text-[#18181B] hover:bg-[#F2F0EB]'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E2DA] bg-[#F8F7F4]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5149]/30"
            onClick={() => setMenuOpen(false)}
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold tracking-tight text-[#18181B]">
                AfyaQueue
              </span>
              <span className="hidden text-[11px] font-medium text-[#71717A] sm:inline">
                Clinic Scheduling
              </span>
            </div>
          </Link>

          {/* Primary desktop navigation (Impact & Bookings visible only after sign-in) */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Clinics & Slots
            </NavLink>
            {user && (
              <>
                {user.role === 'patient' && (
                  <NavLink to="/bookings" className={navLinkClass}>
                    My Bookings
                  </NavLink>
                )}
                {user.role === 'clinic_staff' && (
                  <NavLink to="/staff" className={navLinkClass}>
                    Staff Desk
                  </NavLink>
                )}
                <NavLink to="/impact" className={navLinkClass}>
                  Impact
                </NavLink>
              </>
            )}
          </nav>
        </div>

        {/* Account controls (desktop) */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="flex items-center gap-2.5 pr-1">
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0F5149] text-[11px] font-semibold text-white"
                  aria-hidden="true"
                >
                  {getInitials(user.fullName)}
                </div>
                <div className="leading-tight">
                  <p className="max-w-[170px] truncate text-xs font-semibold text-[#18181B]">
                    {user.fullName}
                  </p>
                  <p className="text-[11px] font-medium text-[#71717A] capitalize">
                    {user.role.replace('_', ' ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E2DA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52525B] transition hover:border-[#D4D0C5] hover:text-[#18181B]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : !isAuthPage ? (
            <Link
              to="/auth"
              className="rounded-md bg-[#0F5149] px-3.5 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[#0B3F39]"
            >
              Sign in
            </Link>
          ) : (
            <Link
              to="/"
              className="text-xs font-medium text-[#52525B] transition hover:text-[#18181B]"
            >
              Browse clinics
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E5E2DA] bg-white text-[#18181B] transition hover:bg-[#F2F0EB] md:hidden"
        >
          {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="border-t border-[#E5E2DA] bg-white px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
              Clinics & Slots
            </NavLink>
            {user && (
              <>
                {user.role === 'patient' && (
                  <NavLink to="/bookings" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                    My Bookings
                  </NavLink>
                )}
                {user.role === 'clinic_staff' && (
                  <NavLink to="/staff" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                    Staff Desk
                  </NavLink>
                )}
                <NavLink to="/impact" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                  Impact Report
                </NavLink>
              </>
            )}
          </nav>

          <div className="mt-4 border-t border-[#E5E2DA] pt-4">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F5149] text-xs font-semibold text-white">
                    {getInitials(user.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#18181B]">{user.fullName}</p>
                    <p className="text-xs text-[#71717A] capitalize">
                      {user.role.replace('_', ' ')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#E5E2DA] px-3 py-1.5 text-xs font-medium text-[#52525B]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMenuOpen(false)}
                className="block w-full rounded-md bg-[#0F5149] px-3 py-2 text-center text-sm font-semibold text-white"
              >
                Sign in or create account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
