import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Star, UserPlus } from 'lucide-react';
import { VerificationBadge } from '../components/VerificationBadge';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { BENGALURU_LOCATIONS, COMMON_SKILLS } from '../lib/locations';
import type { Language, ReviewItem } from '../types';

export function EmployerProfilePage() {
  const { user, employerProfile, refreshAuth } = useAuth();
  const { setLanguage, t } = useLanguage();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(user?.preferredLanguage || 'en');
  const [employerName, setEmployerName] = useState(employerProfile?.employerName || '');
  const [employerType, setEmployerType] = useState<'individual' | 'business' | 'contractor'>(
    employerProfile?.employerType || 'individual'
  );
  const [location, setLocation] = useState(employerProfile?.location || '');
  const [contactInformation, setContactInformation] = useState(employerProfile?.contactInformation || '');
  const [saving, setSaving] = useState(false);

  // Verification request state
  const [documentType, setDocumentType] = useState('local_business_ref');
  const [referenceNote, setReferenceNote] = useState('');
  const [submittingVerify, setSubmittingVerify] = useState(false);

  // Dual-role worker profile activation
  const [showActivateWorker, setShowActivateWorker] = useState(false);
  const [wLocation, setWLocation] = useState(employerProfile?.location || 'Koramangala, Bengaluru');
  const [wWage, setWWage] = useState('800');
  const [wSkills, setWSkills] = useState<string[]>(['Site Helper']);
  const [activatingWorker, setActivatingWorker] = useState(false);

  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ reviews: ReviewItem[] }>(`/reviews/user/${user.id}`)
      .then((res) => setReviews(res.reviews))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (user && employerProfile) {
      setFullName(user.fullName);
      setPreferredLanguage(user.preferredLanguage);
      setEmployerName(employerProfile.employerName);
      setEmployerType(employerProfile.employerType);
      setLocation(employerProfile.location);
      setContactInformation(employerProfile.contactInformation);
    }
  }, [user, employerProfile]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/profiles/employer', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          preferredLanguage,
          employerName: employerName.trim(),
          employerType,
          location: location.trim(),
          contactInformation: contactInformation.trim(),
        }),
      });
      await setLanguage(preferredLanguage);
      await refreshAuth();
      showToast('Employer profile updated.');
    } catch (err) {
      showToast((err as ApiError).message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerificationRequest = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingVerify(true);
    try {
      await apiRequest('/profiles/employer/verification-request', {
        method: 'POST',
        body: JSON.stringify({ documentType, referenceNote }),
      });
      await refreshAuth();
      setReferenceNote('');
      showToast('Verification request submitted! Status is now pending review.');
    } catch (err) {
      showToast((err as ApiError).message || 'Could not submit verification request.', 'error');
    } finally {
      setSubmittingVerify(false);
    }
  };

  const handleActivateWorker = async (e: FormEvent) => {
    e.preventDefault();
    setActivatingWorker(true);
    try {
      await apiRequest('/auth/activate-worker-profile', {
        method: 'POST',
        body: JSON.stringify({
          locationName: wLocation,
          skills: wSkills,
          expectedDailyWage: Number(wWage),
          availability: 'available_now',
        }),
      });
      await refreshAuth();
      setShowActivateWorker(false);
      showToast('Separate worker profile activated! You can now also browse and apply for jobs.');
    } catch (err) {
      showToast((err as ApiError).message || 'Failed to activate worker profile.', 'error');
    } finally {
      setActivatingWorker(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      {/* Profile Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#17324D]">Employer Profile</h1>
            <p className="text-sm text-slate-600">Mobile: {user?.phoneNumber}</p>
          </div>
          {employerProfile && <VerificationBadge status={employerProfile.verificationStatus} />}
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ep-fullname" className="block text-sm font-bold text-[#17324D]">
                Your Full Name *
              </label>
              <input
                id="ep-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>

            <div>
              <label htmlFor="ep-lang" className="block text-sm font-bold text-[#17324D]">
                {t.preferredLanguageLabel}
              </label>
              <select
                id="ep-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ep-name" className="block text-sm font-bold text-[#17324D]">
                Business / Employer Name *
              </label>
              <input
                id="ep-name"
                type="text"
                value={employerName}
                onChange={(e) => setEmployerName(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
            </div>

            <div>
              <label htmlFor="ep-type" className="block text-sm font-bold text-[#17324D]">
                Employer Type
              </label>
              <select
                id="ep-type"
                value={employerType}
                onChange={(e) => setEmployerType(e.target.value as 'individual' | 'business' | 'contractor')}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base"
              >
                <option value="individual">Individual / Household</option>
                <option value="business">Small Business / Shop</option>
                <option value="contractor">Contractor</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ep-loc" className="block text-sm font-bold text-[#17324D]">
              Location / Address *
            </label>
            <input
              id="ep-loc"
              list="ep-bengaluru-areas"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
              required
            />
            <datalist id="ep-bengaluru-areas">
              {BENGALURU_LOCATIONS.map((loc) => (
                <option key={loc.name} value={loc.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="ep-contact" className="block text-sm font-bold text-[#17324D]">
              Private Contact Information (shown only to accepted workers) *
            </label>
            <input
              id="ep-contact"
              type="text"
              value={contactInformation}
              onChange={(e) => setContactInformation(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
              required
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[52px] w-full rounded-xl bg-[#17324D] px-6 py-3 text-base font-bold text-white hover:bg-[#0F2235] disabled:opacity-60"
          >
            {saving ? t.saving : 'Save Employer Profile'}
          </button>
        </form>
      </section>

      {/* Verification Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#16804A]" />
          <h2 className="text-xl font-extrabold text-[#17324D]">Employer Verification</h2>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Current Status: <strong className="uppercase">{employerProfile?.verificationStatus}</strong>. Only an
          authorized verification review can mark an employer as verified.
        </p>

        {(employerProfile?.verificationStatus === 'unverified' ||
          employerProfile?.verificationStatus === 'rejected') && (
          <form onSubmit={handleVerificationRequest} className="mt-4 space-y-3 rounded-xl bg-[#F5F8F6] p-4">
            <div>
              <label htmlFor="ver-type" className="block text-sm font-bold text-[#17324D]">
                Document Type
              </label>
              <select
                id="ver-type"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="local_business_ref">Local Shop / Business Reference</option>
                <option value="gst_registration">GST / Udyam Reference</option>
                <option value="shop_establishment">Shop & Establishment Registration</option>
                <option value="govt_id_masked">Masked Govt ID Reference (last 4 digits only)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ver-note" className="block text-sm font-bold text-[#17324D]">
                Reference Note (Do not enter full sensitive ID numbers)
              </label>
              <input
                id="ver-note"
                type="text"
                value={referenceNote}
                onChange={(e) => setReferenceNote(e.target.value)}
                placeholder="e.g. Udyam reg ending 4821, Whitefield Hardware"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                required
              />
            </div>
            <button
              type="submit"
              disabled={submittingVerify}
              className="min-h-[44px] rounded-xl bg-[#16804A] px-5 text-sm font-bold text-white"
            >
              {submittingVerify ? t.saving : 'Submit for Verification'}
            </button>
          </form>
        )}
      </section>

      {/* Dual Role Opt-in */}
      {user?.role === 'employer' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#17324D]">
                <UserPlus className="h-5 w-5 text-[#16804A]" />
                <span>Need to also find daily-wage work?</span>
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Employer-only accounts cannot apply for jobs. Explicitly activate a separate worker profile below.
              </p>
            </div>
            {!showActivateWorker && (
              <button
                type="button"
                onClick={() => setShowActivateWorker(true)}
                className="min-h-[44px] rounded-xl border border-[#16804A] px-4 text-sm font-bold text-[#16804A]"
              >
                Activate Worker Profile
              </button>
            )}
          </div>

          {showActivateWorker && (
            <form onSubmit={handleActivateWorker} className="mt-4 space-y-4 border-t border-slate-100 pt-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600">Work Area</label>
                  <input
                    type="text"
                    value={wLocation}
                    onChange={(e) => setWLocation(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600">Expected Daily Wage (₹)</label>
                  <input
                    type="number"
                    min={100}
                    value={wWage}
                    onChange={(e) => setWWage(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                    required
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_SKILLS.slice(0, 10).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      setWSkills((prev) =>
                        prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                      wSkills.includes(s) ? 'bg-[#16804A] text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={activatingWorker}
                  className="min-h-[44px] rounded-xl bg-[#16804A] px-5 text-sm font-bold text-white"
                >
                  {activatingWorker ? t.saving : 'Confirm Activation'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowActivateWorker(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm font-bold"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Reviews */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#17324D]">
          <Star className="h-5 w-5 text-amber-500" />
          <span>
            Employer Reviews ({employerProfile?.reviewCount ?? 0} • Avg{' '}
            {(employerProfile?.averageRating ?? 0).toFixed(1)}/5)
          </span>
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No worker reviews yet.</p>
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
