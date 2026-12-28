import { Activity, AlertCircle, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

export function LoginRegisterPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('patient');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fillDemo = (account: 'patient' | 'staff') => {
    setMode('login');
    setError(null);
    if (account === 'patient') {
      setEmail('amina.demo@afyaqueue.test');
    } else {
      setEmail('staff.demo@afyaqueue.test');
    }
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
      navigate(user.role === 'clinic_staff' ? '/staff' : '/');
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
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {mode === 'login' ? 'Sign in to AfyaQueue' : 'Create an account'}
            </h1>
            <p className="text-xs text-slate-600">
              Book community clinic slots & track live queue status
            </p>
          </div>
        </div>

        {/* Mode switch */}
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'login' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'register' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full name</label>
              <div className="relative mt-1">
                <UserIcon className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Amina Ochieng (Demo)"
                  className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Email address</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@afyaqueue.test"
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Password</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Account role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none"
              >
                <option value="patient">Patient (book slots & track queue)</option>
                <option value="clinic_staff">Clinic Staff (manage slots & check patients in)</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-60"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        {/* Invented demo credentials helper */}
        <div className="mt-6 rounded-xl border border-teal-100 bg-teal-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Invented Demo Accounts (after running seed)
          </div>
          <p className="mt-1 text-xs text-teal-800">
            Use invented test accounts only — never enter real patient records.
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('patient')}
              className="rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              Demo Patient
            </button>
            <button
              type="button"
              onClick={() => fillDemo('staff')}
              className="rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              Demo Staff
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
