import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function NotFoundPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <SearchX className="mx-auto h-12 w-12 text-[#17324D]" />
        <h1 className="mt-4 text-2xl font-extrabold text-[#17324D]">Page Not Found (404)</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            className="min-h-[44px] rounded-xl bg-[#16804A] px-5 py-2.5 text-sm font-bold text-white"
          >
            {t.goHome}
          </Link>
          <Link
            to="/jobs"
            className="min-h-[44px] rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-[#17324D]"
          >
            {t.navJobs}
          </Link>
        </div>
      </div>
    </div>
  );
}
