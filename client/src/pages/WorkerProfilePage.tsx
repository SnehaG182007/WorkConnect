import { useEffect, useState, type FormEvent } from 'react';
import { Navigation, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { BENGALURU_LOCATIONS, COMMON_SKILLS, matchLocationPreset } from '../lib/locations';
import type { AvailabilityStatus, Language, ReviewItem } from '../types';

export function WorkerProfilePage() {
  const { user, workerProfile, refreshAuth } = useAuth();
  const { setLanguage, t } = useLanguage();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(user?.preferredLanguage || 'en');
  const [locationName, setLocationName] = useState(workerProfile?.locationName || '');
  const [latitude, setLatitude] = useState<number | null>(workerProfile?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(workerProfile?.longitude ?? null);
  const [locationConsent, setLocationConsent] = useState<boolean>(workerProfile?.locationConsent ?? false);
  const [skills, setSkills] = useState<string[]>(workerProfile?.skills || []);
  const [customSkill, setCustomSkill] = useState('');
  const [expectedDailyWage, setExpectedDailyWage] = useState(
    workerProfile?.expectedDailyWage ? String(workerProfile.expectedDailyWage) : '800'
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    workerProfile?.availability || 'available_now'
  );
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ reviews: ReviewItem[] }>(`/reviews/user/${user.id}`)
      .then((res) => setReviews(res.reviews))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (user && workerProfile) {
      setFullName(user.fullName);
      setPreferredLanguage(user.preferredLanguage);
      setLocationName(workerProfile.locationName);
      setLatitude(workerProfile.latitude);
      setLongitude(workerProfile.longitude);
      setLocationConsent(workerProfile.locationConsent);
      setSkills(workerProfile.skills);
      setExpectedDailyWage(String(workerProfile.expectedDailyWage || 800));
      setAvailability(workerProfile.availability);
    }
  }, [user, workerProfile]);

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkill('');
  };

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      showToast('GPS is not supported in this browser.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setLocationConsent(true);
        showToast('GPS location captured with your consent.');
      },
      () => {
        showToast('Location permission declined.', 'error');
      }
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (skills.length === 0) {
      showToast('Select at least one skill.', 'error');
      return;
    }

    setSaving(true);
    try {
      const preset = matchLocationPreset(locationName);
      const finalLat = locationConsent ? latitude ?? preset?.latitude ?? null : null;
      const finalLon = locationConsent ? longitude ?? preset?.longitude ?? null : null;

      await apiRequest('/profiles/worker', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          preferredLanguage,
          locationName: locationName.trim(),
          latitude: finalLat,
          longitude: finalLon,
          locationConsent,
          skills,
          expectedDailyWage: Number(expectedDailyWage),
          availability,
        }),
      });
      await setLanguage(preferredLanguage);
      await refreshAuth();
      showToast('Worker profile saved!');
    } catch (err) {
      showToast((err as ApiError).message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold text-[#17324D]">Worker Profile</h1>
            <p className="text-sm text-slate-600">Mobile: {user?.phoneNumber}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 px-4 py-2 text-right">
            <p className="text-xs font-bold text-slate-600">{t.profileCompletion}</p>
            <p className="text-lg font-extrabold text-[#16804A]">{workerProfile?.profileCompletion ?? 0}%</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wp-name" className="block text-sm font-bold text-[#17324D]">
                Full Name *
              </label>
              <input
                id="wp-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>

            <div>
              <label htmlFor="wp-lang" className="block text-sm font-bold text-[#17324D]">
                {t.preferredLanguageLabel}
              </label>
              <select
                id="wp-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="wp-loc" className="block text-sm font-bold text-[#17324D]">
              Area / Location *
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="wp-loc"
                list="wp-bengaluru-areas"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              <datalist id="wp-bengaluru-areas">
                {BENGALURU_LOCATIONS.map((loc) => (
                  <option key={loc.name} value={loc.name} />
                ))}
              </datalist>
              <button
                type="button"
                onClick={handleRequestGps}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-[#F5F8F6] px-4 text-sm font-bold"
              >
                <Navigation className="h-4 w-4 text-[#16804A]" />
                Use GPS
              </button>
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={locationConsent}
                onChange={(e) => setLocationConsent(e.target.checked)}
                className="h-4 w-4 accent-[#16804A]"
              />
              <span>Allow distance calculation using coordinates (never exposed to employers).</span>
            </label>
          </div>

          <div>
            <span className="block text-sm font-bold text-[#17324D]">Skills *</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {COMMON_SKILLS.map((skill) => {
                const active = skills.includes(skill);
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
                placeholder="Add another skill..."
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
              <label htmlFor="wp-wage" className="block text-sm font-bold text-[#17324D]">
                Expected Daily Wage (₹) *
              </label>
              <input
                id="wp-wage"
                type="number"
                min={100}
                max={25000}
                value={expectedDailyWage}
                onChange={(e) => setExpectedDailyWage(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>

            <div>
              <label htmlFor="wp-avail" className="block text-sm font-bold text-[#17324D]">
                {t.availabilityLabel}
              </label>
              <select
                id="wp-avail"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base"
              >
                <option value="available_now">{t.avail_available_now}</option>
                <option value="weekdays">{t.avail_weekdays}</option>
                <option value="weekends">{t.avail_weekends}</option>
                <option value="unavailable">{t.avail_unavailable}</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[52px] w-full rounded-xl bg-[#16804A] px-6 py-3 text-base font-bold text-white hover:bg-[#11663B] disabled:opacity-60"
          >
            {saving ? t.saving : 'Save Worker Profile'}
          </button>
        </form>
      </section>

      {/* Reviews Received */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#17324D]">
          <Star className="h-5 w-5 text-amber-500" />
          <span>
            Ratings & Reviews ({workerProfile?.reviewCount ?? 0} • Avg{' '}
            {(workerProfile?.averageRating ?? 0).toFixed(1)}/5)
          </span>
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No reviews yet. Complete jobs to receive feedback.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl bg-[#F5F8F6] p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#17324D]">{rev.reviewerName}</span>
                  <span className="font-extrabold text-amber-700">{rev.rating}/5 ★</span>
                </div>
                <p className="text-xs text-slate-500">{rev.jobTitle}</p>
                {rev.comment && <p className="mt-1.5 text-slate-700">{rev.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
