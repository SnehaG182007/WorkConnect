import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="mt-16 border-t border-slate-200 bg-[#17324D] text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16804A]">
                <Briefcase className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-bold">WorkConnect</span>
            </div>
            <p className="mt-3 text-sm text-slate-300">{t.tagline}</p>
            <p className="mt-2 text-xs text-slate-400">
              Built for transparent daily-wage opportunities with privacy-first worker & employer protections.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Quick Links</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/jobs" className="text-slate-200 hover:text-white hover:underline">
                  {t.navJobs}
                </Link>
              </li>
              <li>
                <Link to="/worker/auth" className="text-slate-200 hover:text-white hover:underline">
                  {t.findDailyWork}
                </Link>
              </li>
              <li>
                <Link to="/employer/auth" className="text-slate-200 hover:text-white hover:underline">
                  {t.hireWorkers}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Information</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/about" className="text-slate-200 hover:text-white hover:underline">
                  {t.aboutUs}
                </Link>
              </li>
              <li>
                <Link to="/about#contact" className="text-slate-200 hover:text-white hover:underline">
                  {t.contactUs}
                </Link>
              </li>
              <li>
                <Link to="/about#privacy" className="text-slate-200 hover:text-white hover:underline">
                  {t.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link to="/about#terms" className="text-slate-200 hover:text-white hover:underline">
                  {t.termsOfUse}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-700 pt-6 text-xs text-slate-400">
          © {new Date().getFullYear()} WorkConnect. Demo listings are explicitly marked as demonstration data.
        </div>
      </div>
    </footer>
  );
}
