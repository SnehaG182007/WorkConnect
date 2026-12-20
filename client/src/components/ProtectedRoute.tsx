import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function ProtectedRoute({
  allowed,
  children,
}: {
  allowed: 'worker' | 'employer' | 'any';
  children: ReactNode;
}) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#16804A] border-t-transparent" />
        <p className="mt-3 text-sm font-medium text-slate-600">{t.loading}</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={allowed === 'employer' ? '/employer/auth' : '/worker/auth'} replace />;
  }

  const hasAccess =
    allowed === 'any' ||
    (allowed === 'worker' && (user.role === 'worker' || user.role === 'both')) ||
    (allowed === 'employer' && (user.role === 'employer' || user.role === 'both'));

  if (!hasAccess) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-600" />
          <h1 className="mt-4 text-2xl font-bold text-[#17324D]">{t.unauthorizedTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">{t.unauthorizedDesc}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={user.role === 'employer' ? '/employer/dashboard' : '/worker/dashboard'}
              className="rounded-xl bg-[#16804A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#11663B]"
            >
              {t.navDashboard}
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-[#17324D] hover:bg-slate-50"
            >
              {t.goHome}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
