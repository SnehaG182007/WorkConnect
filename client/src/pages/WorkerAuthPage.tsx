import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Navigation, Phone, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { BENGALURU_LOCATIONS, COMMON_SKILLS, matchLocationPreset } from '../lib/locations';
import { loginSchema, workerRegisterSchema } from '../lib/validation';
import type { AvailabilityStatus, EmployerProfile, Language, User, WorkerProfile } from '../types';

export function WorkerAuthPage() {
  const { setAuthData } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(language);
  const [locationName, setLocationName] = useState('Whitefield, Bengaluru');
  const [latitude, setLatitude] = useState<number | null>(12.9698);
  const [longitude, setLongitude] = useState<number | null>(77.75);
  const [locationConsent, setLocationConsent] = useState(false);
  const [skills, setSkills] = useState<string[]>(['Masonry']);
  const [customSkill, setCustomSkill] = useState('');
  const [expectedDailyWage, setExpectedDailyWage] = useState('800');
  const [availability, setAvailability] = useState<AvailabilityStatus>('available_now');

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

  const handleSelectLocationPreset = (val: string) => {
    setLocationName(val);
    const preset = matchLocationPreset(val);
    if (preset && locationConsent) {
      setLatitude(preset.latitude);
      setLongitude(preset.longitude);
    }
  };

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      showToast('GPS is not supported in this browser. Using manual location.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setLocationConsent(true);
        showToast('Location coordinates added with your consent.');
      },
      () => {
        showToast('Location permission declined. You can select your area manually.', 'error');
      }
    );
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ phoneNumber: loginPhone, password: loginPassword });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        token?: string;
        user: User;
        workerProfile: WorkerProfile | null;
        employerProfile: EmployerProfile | null;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: loginPhone, password: loginPassword }),
      });
      setAuthData(res);
      setLanguage(res.user.preferredLanguage);
      showToast('Welcome back!');
      navigate(res.user.role === 'employer' ? '/employer/dashboard' : '/worker/dashboard');
    } catch (err) {
      const apiErr = err as ApiError;
      setErrorMsg(apiErr.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});

    const parsed = workerRegisterSchema.safeParse({
      fullName,
      phoneNumber,
      password,
      locationName,
      skills,
      expectedDailyWage,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setFieldErrors(errs);
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      const preset = matchLocationPreset(locationName);
      const finalLat = locationConsent ? latitude ?? preset?.latitude ?? null : null;
      const finalLon = locationConsent ? longitude ?? preset?.longitude ?? null : null;

      const res = await apiRequest<{
        token?: string;
        user: User;
        workerProfile: WorkerProfile | null;
        employerProfile: EmployerProfile | null;
      }>('/auth/register/worker', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          password,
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
      setAuthData(res);
      await setLanguage(preferredLanguage);
      showToast('Worker profile created! Redirecting to your dashboard.');
      navigate('/worker/dashboard');
    } catch (err) {
      const apiErr = err as ApiError;
      setErrorMsg(apiErr.message || 'Registration failed.');
      if (apiErr.fieldErrors) setFieldErrors(apiErr.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16804A]">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#17324D]">{t.forWorkers}</h1>
            <p className="text-sm text-slate-600">{t.findDailyWork}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-[#F5F8F6] p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setFieldErrors({});
            }}
            className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
              mode === 'login' ? 'bg-white text-[#16804A] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.navWorkerLogin}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
              setFieldErrors({});
            }}
            className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
              mode === 'register' ? 'bg-white text-[#16804A] shadow-sm' : 'text-slate-600'
            }`}
          >
            New Worker Registration
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="worker-login-phone" className="block text-sm font-bold text-[#17324D]">
                Mobile Number (10 digits)
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="worker-login-phone"
                  type="tel"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="9876543210"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 pl-10 pr-4 text-base"
                  required
                />
              </div>
              {fieldErrors.phoneNumber && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.phoneNumber}</p>
              )}
            </div>

            <div>
              <label htmlFor="worker-login-password" className="block text-sm font-bold text-[#17324D]">
                Password / PIN
              </label>
              <input
                id="worker-login-password"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              {fieldErrors.password && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[52px] w-full rounded-xl bg-[#16804A] px-6 py-3 text-base font-bold text-white hover:bg-[#11663B] disabled:opacity-60"
            >
              {submitting ? t.loading : t.navWorkerLogin}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="w-fullname" className="block text-sm font-bold text-[#17324D]">
                  Full Name *
                </label>
                <input
                  id="w-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="w-phone" className="block text-sm font-bold text-[#17324D]">
                  Mobile Number *
                </label>
                <input
                  id="w-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="9876543210"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                {fieldErrors.phoneNumber && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.phoneNumber}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="w-password" className="block text-sm font-bold text-[#17324D]">
                  Password / 6-digit PIN *
                </label>
                <input
                  id="w-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="w-lang" className="block text-sm font-bold text-[#17324D]">
                  {t.preferredLanguageLabel}
                </label>
                <select
                  id="w-lang"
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
              <label htmlFor="w-location" className="block text-sm font-bold text-[#17324D]">
                Your Work Area / Location *
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="w-location"
                    list="bengaluru-areas"
                    value={locationName}
                    onChange={(e) => handleSelectLocationPreset(e.target.value)}
                    placeholder="Select or type area (e.g. Whitefield, Bengaluru)"
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 pl-10 pr-4 text-base"
                    required
                  />
                  <datalist id="bengaluru-areas">
                    {BENGALURU_LOCATIONS.map((loc) => (
                      <option key={loc.name} value={loc.name} />
                    ))}
                  </datalist>
                </div>
                <button
                  type="button"
                  onClick={handleRequestGps}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-[#F5F8F6] px-4 text-sm font-bold text-[#17324D] hover:border-[#16804A]"
                >
                  <Navigation className="h-4 w-4 text-[#16804A]" />
                  <span>Use GPS (Optional)</span>
                </button>
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={locationConsent}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setLocationConsent(checked);
                    if (checked) {
                      const preset = matchLocationPreset(locationName);
                      if (preset) {
                        setLatitude(preset.latitude);
                        setLongitude(preset.longitude);
                      }
                    } else {
                      setLatitude(null);
                      setLongitude(null);
                    }
                  }}
                  className="h-4 w-4 rounded accent-[#16804A]"
                />
                <span>
                  I consent to use approximate area/GPS coordinates for job distance matching (never shared publicly).
                </span>
              </label>
              {fieldErrors.locationName && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.locationName}</p>
              )}
            </div>

            <div>
              <span className="block text-sm font-bold text-[#17324D]">Your Skills * (tap to select)</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {COMMON_SKILLS.map((skill) => {
                  const active = skills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'bg-[#16804A] text-white'
                          : 'border border-slate-300 bg-[#F5F8F6] text-[#17324D] hover:border-[#16804A]'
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
              {fieldErrors.skills && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.skills}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="w-wage" className="block text-sm font-bold text-[#17324D]">
                  Expected Daily Wage (₹) *
                </label>
                <input
                  id="w-wage"
                  type="number"
                  min={100}
                  max={25000}
                  value={expectedDailyWage}
                  onChange={(e) => setExpectedDailyWage(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                {fieldErrors.expectedDailyWage && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.expectedDailyWage}</p>
                )}
              </div>

              <div>
                <label htmlFor="w-avail" className="block text-sm font-bold text-[#17324D]">
                  {t.availabilityLabel}
                </label>
                <select
                  id="w-avail"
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
              disabled={submitting}
              className="min-h-[52px] w-full rounded-xl bg-[#16804A] px-6 py-3 text-base font-bold text-white hover:bg-[#11663B] disabled:opacity-60"
            >
              {submitting ? t.saving : 'Create Worker Account'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Looking to hire workers?{' '}
          <Link to="/employer/auth" className="font-bold text-[#17324D] underline">
            Go to Employer Portal
          </Link>
        </p>
      </div>
    </div>
  );
}
