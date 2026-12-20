import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Phone, Star } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SpeakButton } from '../components/SpeakButton';
import { VerificationBadge } from '../components/VerificationBadge';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import type { WorkerApplication } from '../types';

export function MyApplicationsPage() {
  const { language, t } = useLanguage();
  const { showToast } = useToast();

  const [applications, setApplications] = useState<WorkerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<WorkerApplication | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ applications: WorkerApplication[] }>('/applications/mine');
      setApplications(res.applications);
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to load applications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleWithdraw = async (id: number) => {
    try {
      await apiRequest(`/applications/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'withdrawn' }),
      });
      showToast('Application withdrawn.');
      await loadApplications();
    } catch (err) {
      showToast((err as ApiError).message || 'Could not withdraw application.', 'error');
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          jobId: reviewTarget.jobId,
          revieweeId: reviewTarget.employerId,
          rating,
          comment,
        }),
      });
      showToast('Thank you! Your rating has been saved.');
      setReviewTarget(null);
      setComment('');
      setRating(5);
      await loadApplications();
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const filtered =
    statusFilter === 'all'
      ? applications
      : applications.filter((a) => a.applicationStatus === statusFilter);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-[#17324D] sm:text-3xl">{t.navApplications}</h1>
        <Link
          to="/jobs"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#16804A] px-4 py-2 text-sm font-bold text-white"
        >
          {t.navJobs}
        </Link>
      </div>

      {/* Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {['all', 'pending', 'accepted', 'completed', 'rejected', 'withdrawn'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold uppercase ${
              statusFilter === st
                ? 'bg-[#17324D] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-bold text-[#17324D]">No applications in this status.</p>
          <Link to="/jobs" className="mt-3 inline-block text-sm font-bold text-[#16804A] underline">
            Browse available jobs
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((app) => (
            <article key={app.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {app.job.isDemo && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                        {t.demoBadge}
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-extrabold uppercase text-[#17324D]">
                      {app.applicationStatus}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-extrabold text-[#17324D]">
                    <Link to={`/jobs/${app.jobId}`} className="hover:underline">
                      {app.job.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {app.job.jobLocation} • ₹{app.job.dailyWageMin}–₹{app.job.dailyWageMax} {t.dailyPayLabel} •{' '}
                    {app.job.jobDate} ({app.job.duration})
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-bold text-[#17324D]">{app.employerName}</p>
                  <div className="mt-1">
                    <VerificationBadge status={app.employerVerificationStatus} />
                  </div>
                </div>
              </div>

              {/* Contact Info Protection */}
              <div className="mt-4 rounded-xl bg-[#F5F8F6] p-3.5">
                {app.employerContactInformation ? (
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[#16804A]">
                    <Phone className="h-4 w-4 shrink-0" />
                    <span>
                      {t.contactVisibleTitle}: <span className="text-[#17324D]">{app.employerContactInformation}</span>
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 text-xs text-slate-600">
                    <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{t.contactHiddenMessage}</span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="mt-4 flex flex-wrap gap-2">
                <SpeakButton
                  compact
                  text={
                    language === 'kn'
                      ? `${app.job.title}. ಸ್ಥಿತಿ: ${app.applicationStatus}. ಸ್ಥಳ: ${app.job.jobLocation}. ದಿನಗೂಲಿ: ${app.job.dailyWageMin} ರಿಂದ ${app.job.dailyWageMax} ರೂಪಾಯಿ.${app.employerContactInformation ? ` ಉದ್ಯೋಗದಾತರ ಸಂಪರ್ಕ: ${app.employerContactInformation}` : ''}`
                      : `${app.job.title}. Application status: ${app.applicationStatus}. Location: ${app.job.jobLocation}. Daily wage: ${app.job.dailyWageMin} to ${app.job.dailyWageMax} rupees per day.${app.employerContactInformation ? ` Employer contact: ${app.employerContactInformation}` : ' Employer contact is hidden until accepted.'}`
                  }
                  fallbackEnglishText={`${app.job.title}. Application status: ${app.applicationStatus}. Location: ${app.job.jobLocation}. Daily wage: ${app.job.dailyWageMin} to ${app.job.dailyWageMax} rupees per day.${app.employerContactInformation ? ` Employer contact: ${app.employerContactInformation}` : ' Employer contact is hidden until accepted.'}`}
                />
                {app.applicationStatus === 'pending' && (
                  <button
                    type="button"
                    onClick={() => handleWithdraw(app.id)}
                    className="min-h-[40px] rounded-xl border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    Withdraw Application
                  </button>
                )}
                {app.canReview && (
                  <button
                    type="button"
                    onClick={() => setReviewTarget(app)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#16804A] px-4 text-xs font-bold text-white"
                  >
                    <Star className="h-4 w-4" />
                    {t.leaveReview}
                  </button>
                )}
                {app.hasReviewed && (
                  <span className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-[#16804A]">
                    <Star className="h-3.5 w-3.5 fill-[#16804A]" />
                    {t.reviewedBadge}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(reviewTarget)}
        title={`Rate ${reviewTarget?.employerName || 'Employer'}`}
        onClose={() => setReviewTarget(null)}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-[#17324D]">Rating (1 to 5)</label>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border font-bold ${
                    rating >= num
                      ? 'border-amber-400 bg-amber-50 text-amber-700'
                      : 'border-slate-200 text-slate-400'
                  }`}
                >
                  {num}★
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="w-rev-comment" className="block text-sm font-bold text-[#17324D]">
              Feedback (Optional)
            </label>
            <textarea
              id="w-rev-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Was payment timely and work clear?"
              className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm font-bold"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submittingReview}
              className="min-h-[44px] rounded-xl bg-[#16804A] px-5 text-sm font-bold text-white"
            >
              {submittingReview ? t.saving : t.submit}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
