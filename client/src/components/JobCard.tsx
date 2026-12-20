import { Link } from 'react-router-dom';
import { Calendar, Clock, Flame, MapPin, Sparkles, Star, Users } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { Job } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { SpeakButton } from './SpeakButton';
import { VerificationBadge } from './VerificationBadge';

export function JobCard({
  job,
  onApply,
  applying,
  showApplyButton = true,
}: {
  job: Job;
  onApply?: (jobId: number) => void;
  applying?: boolean;
  showApplyButton?: boolean;
}) {
  const { language, t } = useLanguage();
  const categoryLabel = t.categories[job.category] || job.category;

  const wageDisplay =
    job.dailyWageMin === job.dailyWageMax
      ? `₹${job.dailyWageMin}`
      : `₹${job.dailyWageMin} – ₹${job.dailyWageMax}`;

  const spotsRemaining = Math.max(0, job.workersRequired - job.acceptedCount);
  const englishSpokenSummary = `${job.title}. Category: ${job.category}. Daily wage: ${job.dailyWageMin} to ${job.dailyWageMax} rupees per day. Location: ${job.jobLocation}. Date: ${job.jobDate}, duration ${job.duration}. Required skills: ${job.requiredSkills.join(', ')}.${job.match ? ` Match score: ${job.match.matchScore} percent.` : ''}`;
  const spokenSummary =
    language === 'kn'
      ? `${job.title}. ವಿಭಾಗ: ${categoryLabel}. ದಿನಗೂಲಿ: ${job.dailyWageMin} ರಿಂದ ${job.dailyWageMax} ರೂಪಾಯಿ. ಸ್ಥಳ: ${job.jobLocation}. ದಿನಾಂಕ: ${job.jobDate}, ಅವಧಿ: ${job.duration}. ಕೌಶಲ್ಯಗಳು: ${job.requiredSkills.join(', ')}.`
      : englishSpokenSummary;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#16804A]/40 hover:shadow-md">
      <div>
        {/* Top Badges */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {job.isDemo && (
            <span className="rounded-md bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-900 border border-amber-300">
              {t.demoBadge}
            </span>
          )}
          {job.isUrgent && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
              <Flame className="h-3.5 w-3.5" />
              {t.urgentBadge}
            </span>
          )}
          {job.match && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16804A]/10 px-2.5 py-1 text-xs font-bold text-[#16804A]">
              <Sparkles className="h-3.5 w-3.5" />
              {job.match.matchScore}% {t.matchLabel}
            </span>
          )}
        </div>

        {/* Title & Category */}
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F8F6] text-[#16804A] border border-slate-200">
            <CategoryIcon category={job.category} className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#16804A]">
              {categoryLabel}
            </p>
            <h3 className="text-lg font-bold leading-snug text-[#17324D]">
              <Link to={`/jobs/${job.id}`} className="hover:text-[#16804A] hover:underline">
                {job.title}
              </Link>
            </h3>
          </div>
        </div>

        {/* Wage Highlight */}
        <div className="mt-4 rounded-xl bg-[#F5F8F6] px-3.5 py-2.5">
          <span className="text-xl font-extrabold text-[#16804A]">{wageDisplay}</span>
          <span className="ml-1.5 text-xs font-semibold text-slate-600">{t.dailyPayLabel}</span>
        </div>

        {/* Key Metadata */}
        <div className="mt-4 space-y-2 text-sm text-slate-700">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
            <span>
              {job.jobLocation}
              {job.match && (
                <span className="ml-1.5 text-xs font-medium text-slate-500">
                  ({job.match.distanceNote})
                </span>
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-slate-500" />
              {job.jobDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-slate-500" />
              {job.duration}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-slate-500" />
              {spotsRemaining}/{job.workersRequired} {t.workersNeeded}
            </span>
          </div>
        </div>

        {/* Skills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {job.requiredSkills.map((skill) => {
            const matched = job.match?.matchingSkills.includes(skill);
            return (
              <span
                key={skill}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  matched
                    ? 'bg-emerald-100 text-[#16804A] border border-emerald-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {skill}
              </span>
            );
          })}
        </div>

        {/* Employer + Verification */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold text-[#17324D]">
            {job.employerName}
            {job.employerReviewCount > 0 && (
              <span className="ml-2 inline-flex items-center gap-0.5 text-amber-600">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {job.employerRating.toFixed(1)} ({job.employerReviewCount})
              </span>
            )}
          </div>
          <VerificationBadge status={job.employerVerificationStatus} />
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap gap-2">
        <SpeakButton
          compact
          text={spokenSummary}
          fallbackEnglishText={englishSpokenSummary}
        />
        <Link
          to={`/jobs/${job.id}`}
          className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-[#17324D] hover:bg-slate-50"
        >
          {t.viewDetails}
        </Link>
        {showApplyButton && onApply && (
          <>
            {job.myApplicationStatus ? (
              <span className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold capitalize text-slate-700">
                {t[job.myApplicationStatus as keyof typeof t] ? String(t[job.myApplicationStatus as keyof typeof t]) : job.myApplicationStatus}
              </span>
            ) : (
              <button
                type="button"
                disabled={applying || spotsRemaining === 0}
                onClick={() => onApply(job.id)}
                className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#16804A] px-4 py-2 text-sm font-bold text-white hover:bg-[#11663B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {applying ? t.saving : t.applyNow}
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}
