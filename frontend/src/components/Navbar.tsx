import { Activity, BarChart3, CalendarCheck, ClipboardList, LogOut, Menu, Stethoscope, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/auth');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-teal-50 text-teal-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setMenuOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900">
              AfyaQueue
            </span>
            <span className="block text-[11px] font-medium text-teal-700">
              SDG 3.8 Clinic Slots
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            <Stethoscope className="h-4 w-4" />
            Clinics & Slots
          </NavLink>
          {user && (
            <NavLink to="/bookings" className={navLinkClass}>
              <CalendarCheck className="h-4 w-4" />
              My Bookings
            </NavLink>
          )}
          {user?.role === 'clinic_staff' && (
            <NavLink to="/staff" className={navLinkClass}>
              <ClipboardList className="h-4 w-4" />
              Staff Queue
            </NavLink>
          )}
          <NavLink to="/impact" className={navLinkClass}>
            <BarChart3 className="h-4 w-4" />
            Impact
          </NavLink>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-slate-900">{user.fullName}</p>
                <p className="text-[11px] uppercase tracking-wide text-teal-700">
                  {user.role.replace('_', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Sign in
            </Link>
          )}
        </div>

        {/* Mobile hamburger (360px friendly) */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu drawer */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <Stethoscope className="h-4 w-4" />
              Clinics & Slots
            </NavLink>
            {user && (
              <NavLink to="/bookings" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                <CalendarCheck className="h-4 w-4" />
                My Bookings
              </NavLink>
            )}
            {user?.role === 'clinic_staff' && (
              <NavLink to="/staff" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                <ClipboardList className="h-4 w-4" />
                Staff Queue
              </NavLink>
            )}
            <NavLink to="/impact" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <BarChart3 className="h-4 w-4" />
              Impact Dashboard
            </NavLink>
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            {user ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
                  <p className="text-xs uppercase text-teal-700">{user.role.replace('_', ' ')}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMenuOpen(false)}
                className="block w-full rounded-lg bg-teal-600 px-3 py-2 text-center text-sm font-semibold text-white"
              >
                Sign in / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
