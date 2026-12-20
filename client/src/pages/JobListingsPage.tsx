import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw } from 'lucide-react';
import { JobCard } from '../components/JobCard';
import { VoiceSearchBar } from '../components/VoiceSearchBar';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { JOB_CATEGORIES } from '../lib/locations';
import type { Job } from '../types';

export function JobListingsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [minWage, setMinWage] = useState('');
  const [maxWage, setMaxWage] = useState('');
  const [date, setDate] = useState('');
  const [duration, setDuration] = useState('');
  const [urgentOnly, setUrgentOnly] = useState(searchParams.get('urgent') === 'true');
  const [sortBy, setSortBy] = useState('recommended');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [applyingJobId, setApplyingJobId] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const fetchJobs = useCallback(
    async (overrideQ?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        const activeQ = overrideQ !== undefined ? overrideQ : queryText;
        if (activeQ.trim()) params.set('q', activeQ.trim());
        if (category && category !== 'all') params.set('category', category);
        if (location.trim()) params.set('location', location.trim());
        if (minWage.trim()) params.set('minWage', minWage.trim());
        if (maxWage.trim()) params.set('maxWage', maxWage.trim());
        if (date) params.set('date', date);
        if (duration.trim()) params.set('duration', duration.trim());
        if (urgentOnly) params.set('urgent', 'true');
        if (sortBy) params.set('sort', sortBy);

        const res = await apiRequest<{ jobs: Job[] }>(`/jobs?${params.toString()}`);
        setJobs(res.jobs);
      } catch (err) {
        showToast((err as ApiError).message || 'Failed to load jobs.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [category, date, duration, location, maxWage, minWage, queryText, showToast, sortBy, urgentOnly]
  );

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleApply = async (jobId: number) => {
    if (!user) {
      showToast('Please log in as a worker to apply for jobs.', 'error');
      navigate('/worker/auth');
      return;
    }
    if (user.role === 'employer') {
      showToast(
        'Employer-only accounts cannot apply for jobs. Activate a worker profile in your profile settings if needed.',
        'error'
      );
      return;
    }
    setApplyingJobId(jobId);
    try {
      await apiRequest('/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId }),
      });
      showToast('Application submitted successfully!');
      await fetchJobs();
    } catch (err) {
      showToast((err as ApiError).message || 'Could not submit application.', 'error');
    } finally {
      setApplyingJobId(null);
    }
  };

  const clearFilters = () => {
    setQueryText('');
    setCategory('all');
    setLocation('');
    setMinWage('');
    setMaxWage('');
    setDate('');
    setDuration('');
    setUrgentOnly(false);
    setSortBy('recommended');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#17324D] sm:text-3xl">{t.navJobs}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse verified, local, and demonstration daily-wage jobs across Bengaluru.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#17324D] lg:hidden"
        >
          <Filter className="h-4 w-4 text-[#16804A]" />
          <span>{t.filtersTitle}</span>
        </button>
      </div>

      {/* Voice + Text Search */}
      <VoiceSearchBar
        value={queryText}
        onChange={setQueryText}
        onSearch={(text) => fetchJobs(text)}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-4">
        {/* Filters Sidebar */}
        <aside
          className={`${
            showFilters ? 'block' : 'hidden'
          } rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:block h-fit`}
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-extrabold text-[#17324D]">{t.filtersTitle}</h2>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#16804A] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.clearFilters}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="f-category" className="block text-xs font-bold uppercase text-slate-600">
                Category
              </label>
              <select
                id="f-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="all">{t.allCategories}</option>
                {JOB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat] || cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-location" className="block text-xs font-bold uppercase text-slate-600">
                {t.locationFilter}
              </label>
              <input
                id="f-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Whitefield, Koramangala"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="f-min-wage" className="block text-xs font-bold uppercase text-slate-600">
                  {t.minWageFilter}
                </label>
                <input
                  id="f-min-wage"
                  type="number"
                  min={0}
                  value={minWage}
                  onChange={(e) => setMinWage(e.target.value)}
                  placeholder="600"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="f-max-wage" className="block text-xs font-bold uppercase text-slate-600">
                  {t.maxWageFilter}
                </label>
                <input
                  id="f-max-wage"
                  type="number"
                  min={0}
                  value={maxWage}
                  onChange={(e) => setMaxWage(e.target.value)}
                  placeholder="1500"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="f-date" className="block text-xs font-bold uppercase text-slate-600">
                {t.dateFilter}
              </label>
              <input
                id="f-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="f-duration" className="block text-xs font-bold uppercase text-slate-600">
                {t.durationFilter}
              </label>
              <input
                id="f-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 1 day, 3 days"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="f-sort" className="block text-xs font-bold uppercase text-slate-600">
                Sort By
              </label>
              <select
                id="f-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="recommended">Best Match & Relevance</option>
                <option value="wage_high">Highest Daily Wage</option>
                <option value="recent">Most Recent</option>
              </select>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F5F8F6] px-3 py-2">
              <input
                type="checkbox"
                checked={urgentOnly}
                onChange={(e) => setUrgentOnly(e.target.checked)}
                className="h-4 w-4 accent-[#16804A]"
              />
              <span className="text-sm font-bold text-[#17324D]">{t.urgentOnly}</span>
            </label>
          </div>
        </aside>

        {/* Job Results */}
        <div className="lg:col-span-3">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <p className="text-lg font-bold text-[#17324D]">{t.noJobsFound}</p>
              <p className="mt-2 text-sm text-slate-600">{t.noJobsHint}</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 min-h-[44px] rounded-xl bg-[#16804A] px-5 py-2.5 text-sm font-bold text-white"
              >
                {t.clearFilters}
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  onApply={handleApply}
                  applying={applyingJobId === job.id}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
