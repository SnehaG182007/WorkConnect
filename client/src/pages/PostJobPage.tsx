import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { BENGALURU_LOCATIONS, COMMON_SKILLS, JOB_CATEGORIES, matchLocationPreset } from '../lib/locations';
import { jobPostSchema } from '../lib/validation';
import type { Job } from '../types';

export function PostJobPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(JOB_CATEGORIES[0]);
  const [requiredSkills, setRequiredSkills] = useState<string[]>(['Site Helper']);
  const [customSkill, setCustomSkill] = useState('');
  const [jobLocation, setJobLocation] = useState('Whitefield, Bengaluru');
  const [dailyWageMin, setDailyWageMin] = useState('800');
  const [dailyWageMax, setDailyWageMax] = useState('1000');
  const [workingHours, setWorkingHours] = useState('9:00 AM - 5:30 PM');
  const [workersRequired, setWorkersRequired] = useState('1');
  const [jobDate, setJobDate] = useState(tomorrow);
  const [duration, setDuration] = useState('1 day');
  const [isUrgent, setIsUrgent] = useState(false);

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isEdit || !id) return;
    apiRequest<{ job: Job }>(`/jobs/${id}`)
      .then((res) => {
        const j = res.job;
        setTitle(j.title);
        setDescription(j.description);
        setCategory(j.category);
        setRequiredSkills(j.requiredSkills);
        setJobLocation(j.jobLocation);
        setDailyWageMin(String(j.dailyWageMin));
        setDailyWageMax(String(j.dailyWageMax));
        setWorkingHours(j.workingHours);
        setWorkersRequired(String(j.workersRequired));
        setJobDate(j.jobDate);
        setDuration(j.duration);
        setIsUrgent(j.isUrgent);
      })
      .catch((err) => {
        setErrorMsg((err as ApiError).message || 'Could not load job.');
      })
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const toggleSkill = (skill: string) => {
    setRequiredSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !requiredSkills.includes(trimmed)) {
      setRequiredSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkill('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});

    const parsed = jobPostSchema.safeParse({
      title,
      description,
      category,
      requiredSkills,
      jobLocation,
      dailyWageMin,
      dailyWageMax,
      workingHours,
      workersRequired,
      jobDate,
      duration,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setFieldErrors(errs);
      setErrorMsg(parsed.error.issues[0]?.message || 'Please fix the form errors.');
      return;
    }

    const preset = matchLocationPreset(jobLocation);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        requiredSkills,
        jobLocation: jobLocation.trim(),
        latitude: preset?.latitude ?? null,
        longitude: preset?.longitude ?? null,
        dailyWageMin: Number(dailyWageMin),
        dailyWageMax: Number(dailyWageMax),
        workingHours: workingHours.trim(),
        workersRequired: Number(workersRequired),
        jobDate,
        duration: duration.trim(),
        isUrgent,
      };

      if (isEdit && id) {
        await apiRequest(`/jobs/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Job updated in database!');
      } else {
        await apiRequest('/jobs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Job posted successfully!');
      }
      navigate('/employer/dashboard');
    } catch (err) {
      const apiErr = err as ApiError;
      setErrorMsg(apiErr.message || 'Could not save job.');
      if (apiErr.fieldErrors) setFieldErrors(apiErr.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold text-[#17324D]">
          {isEdit ? t.editJob : t.postNewJob}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Provide clear daily wages in Indian Rupees (₹), working hours, and exact worker requirements.
        </p>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="j-title" className="block text-sm font-bold text-[#17324D]">
              Job Title *
            </label>
            <input
              id="j-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Exterior Wall Painter for 2 Days"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
              required
            />
            {fieldErrors.title && <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.title}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="j-category" className="block text-sm font-bold text-[#17324D]">
                Category *
              </label>
              <select
                id="j-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base"
              >
                {JOB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat] || cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="j-location" className="block text-sm font-bold text-[#17324D]">
                Job Location *
              </label>
              <input
                id="j-location"
                list="post-bengaluru-areas"
                value={jobLocation}
                onChange={(e) => setJobLocation(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              <datalist id="post-bengaluru-areas">
                {BENGALURU_LOCATIONS.map((loc) => (
                  <option key={loc.name} value={loc.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="j-desc" className="block text-sm font-bold text-[#17324D]">
              Work Description & Instructions *
            </label>
            <textarea
              id="j-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the work clearly, whether tools or meals are provided, and reporting instructions."
              className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-base"
              required
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.description}</p>
            )}
          </div>

          <div>
            <span className="block text-sm font-bold text-[#17324D]">Required Skills *</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {COMMON_SKILLS.map((skill) => {
                const active = requiredSkills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold ${
                      active
                        ? 'bg-[#16804A] text-white'
                        : 'border border-slate-300 bg-[#F5F8F6] text-[#17324D]'
                    }`}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                placeholder="Add custom skill..."
                className="min-h-[42px] flex-1 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <button
                type="button"
                onClick={addCustomSkill}
                className="rounded-xl border border-[#16804A] px-4 text-sm font-bold text-[#16804A]"
              >
                Add
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="j-wage-min" className="block text-sm font-bold text-[#17324D]">
                Min Daily Wage (₹ per day) *
              </label>
              <input
                id="j-wage-min"
                type="number"
                min={100}
                value={dailyWageMin}
                onChange={(e) => setDailyWageMin(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              {fieldErrors.dailyWageMin && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.dailyWageMin}</p>
              )}
            </div>

            <div>
              <label htmlFor="j-wage-max" className="block text-sm font-bold text-[#17324D]">
                Max Daily Wage (₹ per day) *
              </label>
              <input
                id="j-wage-max"
                type="number"
                min={100}
                value={dailyWageMax}
                onChange={(e) => setDailyWageMax(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              {fieldErrors.dailyWageMax && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.dailyWageMax}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="j-hours" className="block text-sm font-bold text-[#17324D]">
                Working Hours *
              </label>
              <input
                id="j-hours"
                type="text"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder="9:00 AM - 5:30 PM"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>

            <div>
              <label htmlFor="j-workers" className="block text-sm font-bold text-[#17324D]">
                Number of Workers Required *
              </label>
              <input
                id="j-workers"
                type="number"
                min={1}
                max={100}
                value={workersRequired}
                onChange={(e) => setWorkersRequired(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="j-date" className="block text-sm font-bold text-[#17324D]">
                Job Date *
              </label>
              <input
                id="j-date"
                type="date"
                value={jobDate}
                onChange={(e) => setJobDate(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              {fieldErrors.jobDate && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.jobDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="j-duration" className="block text-sm font-bold text-[#17324D]">
                Duration *
              </label>
              <input
                id="j-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 1 day, 3 days, 1 week"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-red-200 bg-red-50/50 px-4 py-3">
            <input
              type="checkbox"
              checked={isUrgent}
              onChange={(e) => setIsUrgent(e.target.checked)}
              className="h-5 w-5 accent-red-600"
            />
            <span className="text-sm font-bold text-[#17324D]">
              Mark as Urgent Requirement (needs worker today or tomorrow)
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[52px] w-full rounded-xl bg-[#16804A] px-6 py-3 text-base font-bold text-white hover:bg-[#11663B] disabled:opacity-60"
          >
            {submitting ? t.saving : isEdit ? 'Save Job Changes' : 'Publish Daily-Wage Job'}
          </button>
        </form>
      </div>
    </div>
  );
}
