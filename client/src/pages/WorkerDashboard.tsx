import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Flame, MapPin, Search, Sparkles } from 'lucide-react';
import { JobCard } from '../components/JobCard';
import { SpeakButton } from '../components/SpeakButton';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import type { AvailabilityStatus, Job, Language, WorkerApplication } from '../types';

export function WorkerDashboard() {
  const { user, workerProfile, refreshAuth } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<WorkerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [applyingJobId, setApplyingJobId] = useState<number | null>(null);
  const [quickFilter, setQuickFilter] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [jobsRes, appsRes] = await Promise.all([
        apiRequest<{ jobs: Job[] }>('/jobs?sort=recommended'),
        apiRequest<{ applications: WorkerApplication[] }>('/applications/mine'),
      ]);
      setJobs(jobsRes.jobs);
      setApplications(appsRes.applications);
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleAvailabilityChange = async (availability: AvailabilityStatus) => {
    try {
      await apiRequest('/profiles/worker/availability', {
        method: 'PATCH',
        body: JSON.stringify({ availability }),
      });
      await refreshAuth();
      await loadDashboard();
      showToast('Availability updated.');
    } catch (err) {
      showToast((err as ApiError).message || 'Could not update availability.', 'error');
    }
  };

  const handleApply = async (jobId: number) => {
    setActionError(null);
    setApplyingJobId(jobId);
    try {
      await apiRequest('/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId }),
      });
      showToast('Application submitted!');
      await loadDashboard();
    } catch (err) {
      const msg = (err as ApiError).message || 'Failed to apply.';
      setActionError(msg);
      showToast(msg, 'error');
    } finally {
      setApplyingJobId(null);
    }
  };

  const filteredJobs = quickFilter.trim()
    ? jobs.filter((j) =>
        [j.title, j.category, j.jobLocation, ...j.requiredSkills]
          .join(' ')
          .toLowerCase()
          .includes(quickFilter.trim().toLowerCase())
      )
    : jobs;

  const recommendedJobs = filteredJobs.slice(0, 4);
  const nearbyJobs = filteredJobs
    .filter((j) => j.match && j.match.breakdown.distanceScore >= 12)
    .slice(0, 4);
  const urgentJobs = filteredJobs.filter((j) => j.isUrgent).slice(0, 4);

  const pendingCount = applications.filter((a) => a.applicationStatus === 'pending').length;
  const acceptedCount = applications.filter((a) => a.applicationStatus === 'accepted').length;
  const rejectedCount = applications.filter((a) => a.applicationStatus === 'rejected').length;
  const completion = workerProfile?.profileCompletion ?? 0;
  const topJob = recommendedJobs[0];
  const englishSummary = `Welcome back ${user?.fullName || 'Worker'}. Your profile is ${completion} percent complete. You have ${pendingCount} pending, ${acceptedCount} accepted, and ${rejectedCount} rejected applications.${topJob ? ` Top recommended job: ${topJob.title} in ${topJob.jobLocation} paying ${topJob.dailyWageMin} to ${topJob.dailyWageMax} rupees per day.` : ''}`;
  const dashboardSpeech =
    language === 'kn'
      ? `ಮತ್ತೆ ಸ್ವಾಗತ ${user?.fullName || ''}. ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಶೇಕಡಾ ${completion} ಪೂರ್ಣಗೊಂಡಿದೆ. ${pendingCount} ಬಾಕಿ, ${acceptedCount} ಸ್ವೀಕೃತ, ಮತ್ತು ${rejectedCount} ತಿರಸ್ಕೃತ ಅರ್ಜಿಗಳಿವೆ.`
      : englishSummary;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Welcome + Quick Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-[#17324D] sm:text-3xl">
              {t.welcomeBack}, {user?.fullName}!
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {workerProfile?.locationName || 'Location not set'} • Expected ₹
              {workerProfile?.expectedDailyWage ?? 0} {t.dailyPayLabel}
            </p>

            {/* Profile Completion Bar */}
            <div className="mt-4 max-w-md">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#17324D]">{t.profileCompletion}</span>
                <span className="text-[#16804A]">{completion}%</span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#16804A] transition-all"
                  style={{ width: `${completion}%` }}
                />
              </div>
              {completion < 100 && (
                <Link to="/worker/profile" className="mt-1.5 inline-block text-xs font-bold text-[#16804A] underline">
                  {t.completeProfilePrompt}
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <SpeakButton
              text={dashboardSpeech}
              fallbackEnglishText={englishSummary}
              label={t.speakSummary}
            />
            <div>
              <label htmlFor="dash-avail" className="block text-xs font-bold uppercase text-slate-500">
                {t.availabilityLabel}
              </label>
              <select
                id="dash-avail"
                value={workerProfile?.availability || 'available_now'}
                onChange={(e) => handleAvailabilityChange(e.target.value as AvailabilityStatus)}
                className="mt-1 min-h-[44px] rounded-xl border border-slate-300 bg-[#F5F8F6] px-3 text-sm font-bold text-[#17324D]"
              >
                <option value="available_now">{t.avail_available_now}</option>
                <option value="weekdays">{t.avail_weekdays}</option>
                <option value="weekends">{t.avail_weekends}</option>
                <option value="unavailable">{t.avail_unavailable}</option>
              </select>
            </div>

            <div>
              <label htmlFor="dash-lang" className="block text-xs font-bold uppercase text-slate-500">
                {t.preferredLanguageLabel}
              </label>
              <select
                id="dash-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="mt-1 min-h-[44px] rounded-xl border border-slate-300 bg-[#F5F8F6] px-3 text-sm font-bold text-[#17324D]"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Application Stats */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-5">
          <Link to="/worker/applications" className="rounded-xl bg-amber-50 p-3 text-center hover:bg-amber-100/70">
            <p className="text-2xl font-extrabold text-amber-800">{pendingCount}</p>
            <p className="text-xs font-bold text-amber-900">{t.pending}</p>
          </Link>
          <Link to="/worker/applications" className="rounded-xl bg-emerald-50 p-3 text-center hover:bg-emerald-100/70">
            <p className="text-2xl font-extrabold text-[#16804A]">{acceptedCount}</p>
            <p className="text-xs font-bold text-[#16804A]">{t.accepted}</p>
          </Link>
          <Link to="/worker/applications" className="rounded-xl bg-slate-100 p-3 text-center hover:bg-slate-200/70">
            <p className="text-2xl font-extrabold text-slate-700">{rejectedCount}</p>
            <p className="text-xs font-bold text-slate-700">{t.rejected}</p>
          </Link>
        </div>
      </section>

      {/* Quick Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={quickFilter}
            onChange={(e) => setQuickFilter(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-[#F5F8F6] pl-11 pr-4 text-sm"
          />
        </div>
        <Link
          to="/jobs"
          className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#16804A] px-5 text-sm font-bold text-white hover:bg-[#11663B]"
        >
          Advanced Search & Voice
        </Link>
      </div>

      {/* Recommended Jobs */}
      <section>
        {actionError && (
          <div role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-800">
            {actionError}
          </div>
        )}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#17324D]">
            <Sparkles className="h-5 w-5 text-[#16804A]" />
            <span>{t.recommendedJobs}</span>
          </h2>
          <Link to="/jobs" className="text-sm font-bold text-[#16804A] hover:underline">
            View All
          </Link>
        </div>
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : recommendedJobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            {t.noJobsFound}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {recommendedJobs.map((job) => (
              <JobCard key={job.id} job={job} onApply={handleApply} applying={applyingJobId === job.id} />
            ))}
          </div>
        )}
      </section>

      {/* Nearby Jobs */}
      {nearbyJobs.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold text-[#17324D]">
            <MapPin className="h-5 w-5 text-[#16804A]" />
            <span>{t.nearbyJobs}</span>
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {nearbyJobs.map((job) => (
              <JobCard key={job.id} job={job} onApply={handleApply} applying={applyingJobId === job.id} />
            ))}
          </div>
        </section>
      )}

      {/* Urgent Jobs */}
      {urgentJobs.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold text-[#17324D]">
            <Flame className="h-5 w-5 text-red-600" />
            <span>{t.urgentJobsSection}</span>
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {urgentJobs.map((job) => (
              <JobCard key={job.id} job={job} onApply={handleApply} applying={applyingJobId === job.id} />
            ))}
          </div>
        </section>
      )}

      {/* Applied Jobs */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#17324D]">
            <CheckCircle2 className="h-5 w-5 text-[#16804A]" />
            <span>{t.appliedJobsSection}</span>
          </h2>
          <Link to="/worker/applications" className="text-sm font-bold text-[#16804A] hover:underline">
            {t.navApplications}
          </Link>
        </div>
        {applications.length === 0 ? (
          <p className="text-sm text-slate-600">You have not applied to any jobs yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {applications.slice(0, 5).map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link to={`/jobs/${app.jobId}`} className="font-bold text-[#17324D] hover:underline">
                    {app.job.title}
                  </Link>
                  <p className="text-xs text-slate-600">
                    {app.employerName} • {app.job.jobLocation} • ₹{app.job.dailyWageMin}–₹{app.job.dailyWageMax}/day
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase text-[#17324D]">
                  {app.applicationStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
