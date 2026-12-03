import { UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/preferencesStore';

function sanitizeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const { t } = usePreferences();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const redirectTo = sanitizeRedirect(searchParams.get('redirect'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email, name, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to register');
    } finally {
      setSubmitting(false);
    }
  };

  const loginLink =
    redirectTo !== '/' ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login';

  return (
    <div className="mx-auto flex max-w-md flex-col px-5 py-14">
      <div className="rounded-xl border border-white/15 bg-[#190740] p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#4618ac] text-[#23c299]">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-white">{t('auth.registerTitle')}</h1>
            <p className="text-xs text-[#b8add6]">{t('auth.registerSubtitle')}</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-md border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#b8add6]">
              {t('auth.displayName')}
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex"
              className="w-full rounded-md border border-white/20 bg-[#2c0f69] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#fad318]"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#b8add6]">
              {t('auth.email')}
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-md border border-white/20 bg-[#2c0f69] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#fad318]"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#b8add6]">
              {t('auth.passwordHint')}
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-md border border-white/20 bg-[#2c0f69] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#fad318]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#fad318] py-3 font-display text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047] disabled:opacity-50"
          >
            {submitting ? t('auth.creatingAccount') : t('auth.registerTitle')}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#b8add6]">
          {t('auth.alreadyHaveAccount')}{' '}
          <Link to={loginLink} className="font-bold text-[#fad318] hover:underline">
            {t('auth.signInTitle')}
          </Link>
        </p>
      </div>
    </div>
  );
}
