import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Edit3,
  Phone,
  PlusCircle,
  Star,
  Users,
  XCircle,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { VerificationBadge } from '../components/VerificationBadge';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import type { EmployerJobSummary, JobApplicant } from '../types';

export function EmployerDashboard() {
  const { user, employerProfile } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [jobs, setJobs] = useState<EmployerJobSummary[]>([]);
  const [stats, setStats] = useState({
    activeJobs: 0,
    totalApplicants: 0,
    acceptedApplications: 0,
    jobsNeedingAttention: 0,
  });
  const [loading, setLoading] = useState(true);

  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [applicants, setApplicants] = useState<JobApplicant[]>([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<JobApplicant | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        jobs: EmployerJobSummary[];
        stats: typeof stats;
      }>('/jobs/employer/mine');
      setJobs(res.jobs);
      setStats(res.stats);
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to load employer dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadApplicants = useCallback(
    async (jobId: number) => {
      setSelectedJobId(jobId);
      setLoadingApplicants(true);
      try {
        const res = await apiRequest<{ applicants: JobApplicant[] }>(`/applications/job/${jobId}`);
        setApplicants(res.applicants);
      } catch (err) {
        showToast((err as ApiError).message || 'Failed to load applicants.', 'error');
      } finally {
        setLoadingApplicants(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleJobStatus = async (jobId: number, status: 'open' | 'closed' | 'completed') => {
    try {
      await apiRequest(`/jobs/${jobId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Job status updated to ${status}.`);
      await loadJobs();
    } catch (err) {
      showToast((err as ApiError).message || 'Could not update job status.', 'error');
    }
  };

  const handleApplicantStatus = async (
    applicationId: number,
    jobId: number,
    status: 'accepted' | 'rejected' | 'completed'
  ) => {
    try {
      await apiRequest(`/applications/${applicationId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Applicant marked as ${status}.`);
      await Promise.all([loadJobs(), loadApplicants(jobId)]);
    } catch (err) {
      showToast((err as ApiError).message || 'Action failed.', 'error');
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
          revieweeId: reviewTarget.workerId,
          rating,
          comment,
        }),
      });
      showToast('Worker review submitted.');
      const jId = reviewTarget.jobId;
      setReviewTarget(null);
      setComment('');
      setRating(5);
      await loadApplicants(jId);
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const selectedJob = jobs.find((j) => j.id === selectedJobId) || null;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-extrabold text-[#17324D] sm:text-3xl">
                {employerProfile?.employerName || user?.fullName}
              </h1>
              {employerProfile && <VerificationBadge status={employerProfile.verificationStatus} />}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {employerProfile?.location} • {employerProfile?.employerType}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/employer/profile"
              className="inline-flex min-h-[48px] items-center rounded-xl border border-slate-300 px-4 text-sm font-bold text-[#17324D] hover:bg-slate-50"
            >
              {t.navProfile}
            </Link>
            <Link
              to="/jobs/post"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#16804A] px-5 text-sm font-bold text-white hover:bg-[#11663B]"
            >
              <PlusCircle className="h-5 w-5" />
              <span>{t.postNewJob}</span>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div className="rounded-xl bg-[#F5F8F6] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <Briefcase className="h-4 w-4 text-[#16804A]" />
              <span>{t.activeJobPosts}</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[#17324D]">{stats.activeJobs}</p>
          </div>
          <div className="rounded-xl bg-[#F5F8F6] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <Users className="h-4 w-4 text-[#17324D]" />
              <span>{t.totalApplicants}</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[#17324D]">{stats.totalApplicants}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#16804A]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.acceptedApplications}</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[#16804A]">{stats.acceptedApplications}</p>
          </div>
          <div className="rounded-xl bg-amber-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <AlertCircle className="h-4 w-4" />
              <span>{t.jobsNeedingAttention}</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-amber-900">{stats.jobsNeedingAttention}</p>
          </div>
        </div>
      </section>

      {/* Main Split: Job Listings + Applicants */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-6">
          <h2 className="text-xl font-extrabold text-[#17324D]">{t.manageJobs}</h2>
          {loading ? (
            <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="font-bold text-[#17324D]">You have not posted any jobs yet.</p>
              <Link
                to="/jobs/post"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#16804A] px-5 text-sm font-bold text-white"
              >
                <PlusCircle className="h-4 w-4" />
                {t.postNewJob}
              </Link>
            </div>
          ) : (
            jobs.map((job) => (
              <article
                key={job.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
                  selectedJobId === job.id ? 'border-[#16804A] ring-2 ring-[#16804A]/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-[#17324D]">
                      {job.status}
                    </span>
                    <h3 className="mt-1.5 text-lg font-extrabold text-[#17324D]">{job.title}</h3>
                    <p className="text-xs text-slate-600">
                      {job.jobLocation} • {job.jobDate} • ₹{job.dailyWageMin}–₹{job.dailyWageMax}/day
                    </p>
                  </div>
                  <div className="text-right text-xs font-bold">
                    <p className="text-[#16804A]">
                      {job.acceptedApplicants + job.completedApplicants}/{job.workersRequired} filled
                    </p>
                    {job.pendingApplicants > 0 && (
                      <p className="mt-1 rounded bg-amber-100 px-2 py-0.5 text-amber-900">
                        {job.pendingApplicants} pending
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => loadApplicants(job.id)}
                    className="min-h-[40px] rounded-xl bg-[#17324D] px-4 text-xs font-bold text-white hover:bg-[#0F2235]"
                  >
                    {t.viewApplicants} ({job.totalApplicants})
                  </button>
                  <Link
                    to={`/jobs/${job.id}/edit`}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-bold text-[#17324D] hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {t.editJob}
                  </Link>
                  {job.status === 'open' ? (
                    <button
                      type="button"
                      onClick={() => handleJobStatus(job.id, 'closed')}
                      className="min-h-[40px] rounded-xl border border-red-200 px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                    >
                      {t.closeJob}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJobStatus(job.id, 'open')}
                      className="min-h-[40px] rounded-xl border border-emerald-300 px-3 text-xs font-bold text-[#16804A] hover:bg-emerald-50"
                    >
                      {t.reopenJob}
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </section>

        {/* Applicants Panel */}
        <section className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-extrabold text-[#17324D]">
              {selectedJob ? `Applicants: ${selectedJob.title}` : 'Select a job to view applicants'}
            </h2>

            {!selectedJob ? (
              <p className="mt-4 text-sm text-slate-600">
                Click “View Applicants” on any job post to inspect worker profiles, accept or reject applications, and rate completed work.
              </p>
            ) : loadingApplicants ? (
              <p className="mt-6 text-sm text-slate-600">{t.loading}</p>
            ) : applicants.length === 0 ? (
              <p className="mt-6 text-sm text-slate-600">No workers have applied to this job yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {applicants.map((app) => (
                  <div key={app.id} className="rounded-xl border border-slate-200 bg-[#F5F8F6] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold text-[#17324D]">{app.worker.fullName}</p>
                        <p className="text-xs text-slate-600">
                          {app.worker.locationName} • Expected ₹{app.worker.expectedDailyWage ?? 0}/day •{' '}
                          {app.worker.availability}
                        </p>
                        {app.worker.reviewCount > 0 && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                            <Star className="h-3.5 w-3.5 fill-amber-400" />
                            {app.worker.averageRating.toFixed(1)} ({app.worker.reviewCount} reviews)
                          </p>
                        )}
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase text-[#17324D] border border-slate-200">
                        {app.applicationStatus}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {app.worker.skills.map((s) => (
                        <span key={s} className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {s}
                        </span>
                      ))}
                    </div>

                    {app.workerNote && (
                      <p className="mt-2 rounded-lg bg-white p-2.5 text-xs italic text-slate-700">
                        “{app.workerNote}”
                      </p>
                    )}

                    <div className="mt-3 rounded-lg bg-white p-2.5 text-xs">
                      {app.worker.phoneNumber ? (
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#16804A]">
                          <Phone className="h-3.5 w-3.5" />
                          Worker Phone: {app.worker.phoneNumber}
                        </span>
                      ) : (
                        <span className="text-slate-500">{t.workerContactHidden}</span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {app.applicationStatus === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApplicantStatus(app.id, app.jobId, 'accepted')}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#16804A] px-4 text-xs font-bold text-white hover:bg-[#11663B]"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {t.acceptWorker}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplicantStatus(app.id, app.jobId, 'rejected')}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-red-200 bg-white px-4 text-xs font-bold text-red-700 hover:bg-red-50"
                          >
                            <XCircle className="h-4 w-4" />
                            {t.rejectWorker}
                          </button>
                        </>
                      )}

                      {app.applicationStatus === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleApplicantStatus(app.id, app.jobId, 'completed')}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#17324D] px-4 text-xs font-bold text-white"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {t.markCompleted}
                        </button>
                      )}

                      {app.canReview && (
                        <button
                          type="button"
                          onClick={() => setReviewTarget(app)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#16804A] px-4 text-xs font-bold text-white"
                        >
                          <Star className="h-4 w-4" />
                          {t.leaveReview}
                        </button>
                      )}

                      {app.hasReviewed && (
                        <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-100 px-3 text-xs font-bold text-[#16804A]">
                          <Star className="h-3.5 w-3.5 fill-[#16804A]" />
                          {t.reviewedBadge}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(reviewTarget)}
        title={`Rate ${reviewTarget?.worker.fullName || 'Worker'}`}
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
            <label htmlFor="emp-rev-comment" className="block text-sm font-bold text-[#17324D]">
              Comment (Optional)
            </label>
            <textarea
              id="emp-rev-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Punctuality, quality of work, communication..."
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
