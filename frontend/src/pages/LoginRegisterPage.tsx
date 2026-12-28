import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

interface AuthRedirectState {
  reason?: 'reserve' | 'protected';
  clinicName?: string;
  slotSummary?: string;
  returnTo?: string;
}

export function LoginRegisterPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectState = (location.state as AuthRedirectState | null) || null;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('patient');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fillDemo = (account: 'patient' | 'staff') => {
    setMode('login');
    setError(null);
    setEmail(
      account === 'patient' ? 'amina.demo@afyaqueue.test' : 'staff.demo@afyaqueue.test',
    );
    setPassword('DemoPass123!');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              role,
            });

      if (redirectState?.returnTo && redirectState.returnTo !== '/auth') {
        navigate(redirectState.returnTo, { replace: true });
      } else {
        navigate(user.role === 'clinic_staff' ? '/staff' : '/', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-[440px] flex-col justify-center px-4 py-8 sm:py-10">
      {/* Header */}
      <div className="text-center">
        <div className="mx-auto inline-flex items-center justify-center">
          <BrandMark className="h-9 w-9" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#18181B]">
          {mode === 'login' ? 'Sign in to AfyaQueue' : 'Create your account'}
        </h1>
        <p className="mt-1.5 text-sm text-[#52525B]">
          {mode === 'login'
            ? 'Reserve community clinic slots, track your queue, and view clinic metrics.'
            : 'Join as a patient to book slots or as clinic staff to manage queues.'}
        </p>
      </div>

      {/* Contextual notice when redirected from Reserve or a protected page */}
      {redirectState?.reason === 'reserve' && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#C5E2DC] bg-[#EBF5F3] px-3.5 py-3 text-xs text-[#0F5149]"
        >
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <p className="font-semibold">Sign in required to reserve this slot</p>
            {redirectState.clinicName && (
              <p className="mt-0.5 text-[#0F5149]/85">
                {redirectState.clinicName}
                {redirectState.slotSummary ? ` — ${redirectState.slotSummary}` : ''}
              </p>
            )}
          </div>
        </div>
      )}

      {redirectState?.reason === 'protected' && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2 rounded-lg border border-[#E5E2DA] bg-white px-3.5 py-2.5 text-xs text-[#52525B]"
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#0F5149]" />
          <span>Please sign in to access this page.</span>
        </div>
      )}

      {/* Main Card */}
      <div className="mt-5 rounded-xl border border-[#E5E2DA] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-7">
        {/* Clean underline tabs */}
        <div className="flex border-b border-[#E5E2DA]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 pb-2.5 text-center text-xs font-semibold transition border-b-2 -mb-px ${
              mode === 'login'
                ? 'border-[#0F5149] text-[#0F5149]'
                : 'border-transparent text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 pb-2.5 text-center text-xs font-semibold transition border-b-2 -mb-px ${
              mode === 'register'
                ? 'border-[#0F5149] text-[#0F5149]'
                : 'border-transparent text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            Create account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-semibold text-[#18181B]">
                Full name
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Amina Ochieng"
                className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#18181B] placeholder:text-[#71717A] transition focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#18181B]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@afyaqueue.test"
              className="mt-1.5 h-10 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#18181B] placeholder:text-[#71717A] transition focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#18181B]">
                Password
              </label>
              {mode === 'register' && (
                <span className="text-[11px] text-[#71717A]">At least 8 characters</span>
              )}
            </div>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-10 w-full rounded-md border border-[#D4D0C5] bg-white pr-10 pl-3 text-sm text-[#18181B] placeholder:text-[#71717A] transition focus:border-[#0F5149] focus:ring-2 focus:ring-[#0F5149]/15 focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#71717A] hover:text-[#18181B]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <span className="block text-xs font-semibold text-[#18181B]">I am signing up as</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('patient')}
                  aria-pressed={role === 'patient'}
                  className={`rounded-md border p-3 text-left transition ${
                    role === 'patient'
                      ? 'border-[#0F5149] bg-[#EBF5F3]/70'
                      : 'border-[#E5E2DA] bg-white hover:border-[#D4D0C5]'
                  }`}
                >
                  <span className="block text-xs font-semibold text-[#18181B]">Patient</span>
                  <span className="mt-0.5 block text-[11px] text-[#52525B]">
                    Book slots & track queue
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('clinic_staff')}
                  aria-pressed={role === 'clinic_staff'}
                  className={`rounded-md border p-3 text-left transition ${
                    role === 'clinic_staff'
                      ? 'border-[#0F5149] bg-[#EBF5F3]/70'
                      : 'border-[#E5E2DA] bg-white hover:border-[#D4D0C5]'
                  }`}
                >
                  <span className="block text-xs font-semibold text-[#18181B]">Clinic Staff</span>
                  <span className="mt-0.5 block text-[11px] text-[#52525B]">
                    Manage slots & check-ins
                  </span>
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#0F5149] px-4 text-sm font-semibold text-white transition hover:bg-[#0B3F39] disabled:opacity-60"
          >
            <span>
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Continue'
                  : 'Create account'}
            </span>
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>

      {/* Subtle Demo Access below card */}
      <div className="mt-5 rounded-lg border border-[#E5E2DA] bg-[#F2F0EB]/60 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#18181B]">Demo test accounts</span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
            Invented data
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fillDemo('patient')}
            className="rounded-md border border-[#E5E2DA] bg-white px-3 py-2 text-left transition hover:border-[#0F5149]"
          >
            <span className="block text-xs font-semibold text-[#18181B]">Patient</span>
            <span className="block truncate font-mono text-[10px] text-[#71717A]">
              amina.demo@afyaqueue.test
            </span>
          </button>
          <button
            type="button"
            onClick={() => fillDemo('staff')}
            className="rounded-md border border-[#E5E2DA] bg-white px-3 py-2 text-left transition hover:border-[#0F5149]"
          >
            <span className="block text-xs font-semibold text-[#18181B]">Clinic Staff</span>
            <span className="block truncate font-mono text-[10px] text-[#71717A]">
              staff.demo@afyaqueue.test
            </span>
          </button>
        </div>
      </div>

      <div className="mt-5 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] transition hover:text-[#18181B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to clinics & slots
        </Link>
      </div>
    </div>
  );
}
