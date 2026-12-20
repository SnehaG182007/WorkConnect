import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, IndianRupee, Lock, MapPin, ShieldCheck, Users } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { JobCard } from '../components/JobCard';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../lib/api';
import { JOB_CATEGORIES } from '../lib/locations';
import type { Job } from '../types';

export function LandingPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [sampleJobs, setSampleJobs] = useState<Job[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);

  useEffect(() => {
    apiRequest<{ jobs: Job[] }>('/jobs')
      .then((res) => {
        setSampleJobs(res.jobs.slice(0, 6));
      })
      .catch(() => {})
      .finally(() => setLoadingJobs(false));
  }, []);

  const workerEntryPath =
    user && (user.role === 'worker' || user.role === 'both') ? '/worker/dashboard' : '/worker/auth';
  const employerEntryPath =
    user && (user.role === 'employer' || user.role === 'both') ? '/employer/dashboard' : '/employer/auth';

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#16804A] border border-emerald-200">
                <MapPin className="h-3.5 w-3.5" />
                WorkConnect • Daily-Wage Platform
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#17324D] sm:text-5xl">
                {t.tagline}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-700 sm:text-lg">
                {t.heroDescription}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  to={workerEntryPath}
                  className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-[#16804A] px-6 py-3.5 text-base font-bold text-white shadow-sm hover:bg-[#11663B]"
                >
                  <span>{t.findDailyWork}</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  to={employerEntryPath}
                  className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-[#17324D] px-6 py-3.5 text-base font-bold text-white shadow-sm hover:bg-[#0F2235]"
                >
                  <span>{t.hireWorkers}</span>
                  <Users className="h-5 w-5" />
                </Link>
                <Link
                  to="/jobs"
                  className="inline-flex min-h-[54px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-base font-bold text-[#17324D] hover:bg-[#F5F8F6]"
                >
                  {t.navJobs}
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8F6] p-5">
                <IndianRupee className="h-8 w-8 text-[#16804A]" />
                <h2 className="mt-3 text-base font-bold text-[#17324D]">{t.trustPoint2Title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t.trustPoint2Desc}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8F6] p-5">
                <Lock className="h-8 w-8 text-[#17324D]" />
                <h2 className="mt-3 text-base font-bold text-[#17324D]">{t.trustPoint1Title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t.trustPoint1Desc}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8F6] p-5">
                <ShieldCheck className="h-8 w-8 text-[#16804A]" />
                <h2 className="mt-3 text-base font-bold text-[#17324D]">{t.trustPoint3Title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t.trustPoint3Desc}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8F6] p-5">
                <MapPin className="h-8 w-8 text-[#17324D]" />
                <h2 className="mt-3 text-base font-bold text-[#17324D]">{t.trustPoint4Title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{t.trustPoint4Desc}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Categories */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-extrabold text-[#17324D]">{t.popularCategories}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {JOB_CATEGORIES.map((category) => (
            <Link
              key={category}
              to={`/jobs?category=${encodeURIComponent(category)}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#16804A] hover:shadow-md"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16804A]">
                <CategoryIcon category={category} className="h-6 w-6" />
              </div>
              <span className="text-sm font-bold text-[#17324D]">
                {t.categories[category] || category}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold text-[#17324D]">{t.howItWorks}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-[#F5F8F6] p-6">
              <h3 className="text-lg font-extrabold text-[#16804A]">{t.forWorkers}</h3>
              <ul className="mt-4 space-y-3 text-sm text-[#17324D]">
                {[t.workerStep1, t.workerStep2, t.workerStep3].map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#16804A] text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F5F8F6] p-6">
              <h3 className="text-lg font-extrabold text-[#17324D]">{t.forEmployers}</h3>
              <ul className="mt-4 space-y-3 text-sm text-[#17324D]">
                {[t.employerStep1, t.employerStep2, t.employerStep3].map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#17324D] text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Sample Jobs */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[#17324D]">{t.sampleJobsTitle}</h2>
            <p className="mt-1 text-sm text-slate-600">{t.sampleJobsSubtitle}</p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#16804A] hover:underline"
          >
            <span>{t.navJobs}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingJobs ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sampleJobs.map((job) => (
              <JobCard key={job.id} job={job} showApplyButton={false} />
            ))}
          </div>
        )}
      </section>

      {/* Trust Banner */}
      <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-xl font-extrabold text-[#17324D]">{t.trustTitle}</h2>
              <ul className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16804A]" />
                  <span>{t.trustPoint1Title}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16804A]" />
                  <span>{t.trustPoint2Title}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16804A]" />
                  <span>{t.trustPoint3Title}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16804A]" />
                  <span>{t.trustPoint4Title}</span>
                </li>
              </ul>
            </div>
            <Link
              to="/about"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl border border-[#17324D] px-5 py-3 text-sm font-bold text-[#17324D] hover:bg-[#F5F8F6]"
            >
              {t.navAbout}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
