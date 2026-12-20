import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Flame,
  Lock,
  MapPin,
  Phone,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { SpeakButton } from '../components/SpeakButton';
import { VerificationBadge } from '../components/VerificationBadge';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import type { Job } from '../types';

export function JobDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [workerNote, setWorkerNote] = useState('');
  const [applying, setApplying] = useState(false);

  const loadJob = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ job: Job }>(`/jobs/${id}`);
      setJob(res.job);
    } catch (err) {
      setErrorMsg((err as ApiError).message || 'Could not load job.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please log in as a worker to apply.', 'error');
      navigate('/worker/auth');
      return;
    }
    if (user.role === 'employer') {
      showToast('Employer-only accounts cannot apply for jobs.', 'error');
      return;
    }
    if (!job) return;

    setApplying(true);
    try {
      await apiRequest('/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId: job.id, workerNote }),
      });
      showToast('Application submitted! You can track status in My Applications.');
      setWorkerNote('');
      await loadJob();
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to apply.', 'error');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
      </div>
    );
  }

  if (errorMsg || !job) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
          <p className="text-lg font-bold text-[#17324D]">{errorMsg || 'Job not found'}</p>
          <Link to="/jobs" className="mt-4 inline-block text-sm font-bold text-[#16804A] underline">
            Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user?.id === job.employerId;
  const isWorker = user?.role === 'worker' || user?.role === 'both';
  const spotsRemaining = Math.max(0, job.workersRequired - job.acceptedCount);
  const wageDisplay =
    job.dailyWageMin === job.dailyWageMax
      ? `₹${job.dailyWageMin}`
      : `₹${job.dailyWageMin} – ₹${job.dailyWageMax}`;

  const englishSpokenDetails = `${job.title}. Category: ${job.category}. Daily wage: ${job.dailyWageMin} to ${job.dailyWageMax} rupees per day. Location: ${job.jobLocation}. Date: ${job.jobDate}. Working hours: ${job.workingHours}, duration: ${job.duration}. ${spotsRemaining} of ${job.workersRequired} worker spots open. Instructions: ${job.description}. Posted by ${job.employerName}. ${job.employerContactInformation ? `Employer contact: ${job.employerContactInformation}` : t.contactHiddenMessage}`;
  const spokenDetails =
    language === 'kn'
      ? `${job.title}. ದಿನಗೂಲಿ: ${job.dailyWageMin} ರಿಂದ ${job.dailyWageMax} ರೂಪಾಯಿ. ಸ್ಥಳ: ${job.jobLocation}. ದಿನಾಂಕ: ${job.jobDate}. ಸಮಯ: ${job.workingHours}, ಅವಧಿ: ${job.duration}. ವಿವರಗಳು: ${job.description}`
      : englishSpokenDetails;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#17324D] hover:text-[#16804A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.navJobs}</span>
        </Link>
        <SpeakButton
          text={spokenDetails}
          fallbackEnglishText={englishSpokenDetails}
          label={t.speakJobDetails}
        />
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {/* Badges */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {job.isDemo && (
            <span className="rounded-md border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold uppercase text-amber-900">
              {t.demoBadge}
            </span>
          )}
          {job.isUrgent && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
              <Flame className="h-3.5 w-3.5" />
              {t.urgentBadge}
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase text-slate-700">
            {job.status}
          </span>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-[#F5F8F6] text-[#16804A]">
              <CategoryIcon category={job.category} className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#16804A]">
                {t.categories[job.category] || job.category}
              </p>
              <h1 className="mt-1 text-2xl font-extrabold text-[#17324D] sm:text-3xl">{job.title}</h1>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F5F8F6] px-5 py-3 text-right">
            <p className="text-2xl font-extrabold text-[#16804A]">{wageDisplay}</p>
            <p className="text-xs font-bold text-slate-600">{t.dailyPayLabel}</p>
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-[#F5F8F6] p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2.5 text-sm">
            <MapPin className="h-5 w-5 text-[#16804A]" />
            <div>
              <p className="text-xs text-slate-500">Location</p>
              <p className="font-bold text-[#17324D]">{job.jobLocation}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Calendar className="h-5 w-5 text-[#16804A]" />
            <div>
              <p className="text-xs text-slate-500">Date</p>
              <p className="font-bold text-[#17324D]">{job.jobDate}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Clock className="h-5 w-5 text-[#16804A]" />
            <div>
              <p className="text-xs text-slate-500">Hours & Duration</p>
              <p className="font-bold text-[#17324D]">
                {job.workingHours} ({job.duration})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Users className="h-5 w-5 text-[#16804A]" />
            <div>
              <p className="text-xs text-slate-500">Workers Needed</p>
              <p className="font-bold text-[#17324D]">
                {spotsRemaining} open ({job.acceptedCount}/{job.workersRequired} filled)
              </p>
            </div>
          </div>
        </div>

        {/* Match Score Breakdown */}
        {job.match && (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-base font-extrabold text-[#16804A]">
                <Sparkles className="h-5 w-5" />
                <span>
                  Smart Job Match: {job.match.matchScore}%
                </span>
              </div>
              <span className="text-xs font-bold text-[#17324D]">{job.match.distanceNote}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-xl bg-white p-2.5">
                <span className="text-slate-500">Skills</span>
                <p className="font-extrabold text-[#17324D]">{job.match.breakdown.skillsScore}/40</p>
              </div>
              <div className="rounded-xl bg-white p-2.5">
                <span className="text-slate-500">Distance</span>
                <p className="font-extrabold text-[#17324D]">{job.match.breakdown.distanceScore}/25</p>
              </div>
              <div className="rounded-xl bg-white p-2.5">
                <span className="text-slate-500">Availability</span>
                <p className="font-extrabold text-[#17324D]">{job.match.breakdown.availabilityScore}/20</p>
              </div>
              <div className="rounded-xl bg-white p-2.5">
                <span className="text-slate-500">Wage Fit</span>
                <p className="font-extrabold text-[#17324D]">{job.match.breakdown.wageScore}/15</p>
              </div>
            </div>
          </div>
        )}

        {/* Description */}
        <div className="mt-6">
          <h2 className="text-lg font-extrabold text-[#17324D]">Work Instructions & Details</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{job.description}</p>
        </div>

        {/* Skills */}
        <div className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">Required Skills</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {job.requiredSkills.map((skill) => (
              <span
                key={skill}
                className="rounded-xl border border-slate-200 bg-[#F5F8F6] px-3 py-1.5 text-xs font-bold text-[#17324D]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Employer + Contact Protection */}
        <div className="mt-6 rounded-2xl border border-slate-200 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Posted By</p>
              <p className="text-lg font-extrabold text-[#17324D]">{job.employerName}</p>
              {job.employerReviewCount > 0 && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400" />
                  {job.employerRating.toFixed(1)} ({job.employerReviewCount} reviews)
                </p>
              )}
            </div>
            <VerificationBadge status={job.employerVerificationStatus} />
          </div>

          <div className="mt-4 rounded-xl bg-[#F5F8F6] p-4">
            {job.employerContactInformation ? (
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-5 w-5 text-[#16804A]" />
                <div>
                  <p className="text-xs font-bold uppercase text-[#16804A]">{t.contactVisibleTitle}</p>
                  <p className="mt-1 text-sm font-bold text-[#17324D]">{job.employerContactInformation}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 text-slate-500" />
                <p className="text-sm text-slate-700">{t.contactHiddenMessage}</p>
              </div>
            )}
          </div>
        </div>

        {/* Action Section */}
        <div className="mt-6 border-t border-slate-100 pt-6">
          {isOwner ? (
            <div className="flex flex-wrap gap-3">
              <Link
                to={`/jobs/${job.id}/edit`}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#17324D] px-5 py-2.5 text-sm font-bold text-[#17324D] hover:bg-slate-50"
              >
                {t.editJob}
              </Link>
              <Link
                to="/employer/dashboard"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#17324D] px-5 py-2.5 text-sm font-bold text-white"
              >
                {t.viewApplicants}
              </Link>
            </div>
          ) : job.myApplication ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-sm font-bold text-[#17324D]">
                Application Status:{' '}
                <span className="uppercase text-[#16804A]">{job.myApplication.status}</span>
              </p>
              <Link to="/worker/applications" className="mt-2 inline-block text-sm font-bold text-[#16804A] underline">
                View in My Applications
              </Link>
            </div>
          ) : user && !isWorker ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Employer-only accounts cannot apply for jobs. To work as well, activate a worker profile from your profile page.
            </div>
          ) : job.status !== 'open' || spotsRemaining === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 text-sm font-bold text-slate-700">
              This job is currently closed or all required workers have been accepted.
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-3">
              <label htmlFor="worker-note" className="block text-sm font-bold text-[#17324D]">
                Short Message to Employer (Optional)
              </label>
              <textarea
                id="worker-note"
                rows={2}
                value={workerNote}
                onChange={(e) => setWorkerNote(e.target.value)}
                placeholder="e.g. I have 4 years of experience and can reach by 8:30 AM."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
              <button
                type="submit"
                disabled={applying}
                className="min-h-[52px] w-full rounded-xl bg-[#16804A] px-6 py-3 text-base font-bold text-white hover:bg-[#11663B] disabled:opacity-60 sm:w-auto"
              >
                {applying ? t.saving : t.applyNow}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
