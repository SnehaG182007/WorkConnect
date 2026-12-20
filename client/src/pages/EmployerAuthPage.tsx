import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import { BENGALURU_LOCATIONS } from '../lib/locations';
import { employerRegisterSchema, loginSchema } from '../lib/validation';
import type { EmployerProfile, Language, User, WorkerProfile } from '../types';

export function EmployerAuthPage() {
  const { setAuthData } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Login
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(language);
  const [employerName, setEmployerName] = useState('');
  const [employerType, setEmployerType] = useState<'individual' | 'business' | 'contractor'>('individual');
  const [location, setLocation] = useState('Koramangala, Bengaluru');
  const [contactInformation, setContactInformation] = useState('');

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
      showToast('Logged in successfully!');
      navigate(res.user.role === 'worker' ? '/worker/dashboard' : '/employer/dashboard');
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

    const parsed = employerRegisterSchema.safeParse({
      fullName,
      phoneNumber,
      email,
      password,
      employerName,
      employerType,
      location,
      contactInformation,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setFieldErrors(errs);
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check the form fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        token?: string;
        user: User;
        workerProfile: WorkerProfile | null;
        employerProfile: EmployerProfile | null;
      }>('/auth/register/employer', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          email: email.trim(),
          password,
          preferredLanguage,
          employerName: employerName.trim(),
          employerType,
          location: location.trim(),
          contactInformation: contactInformation.trim(),
        }),
      });
      setAuthData(res);
      await setLanguage(preferredLanguage);
      showToast('Employer account created! You can now post daily-wage jobs.');
      navigate('/employer/dashboard');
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
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#17324D]">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#17324D]">{t.forEmployers}</h1>
            <p className="text-sm text-slate-600">{t.hireWorkers}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-[#F5F8F6] p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setFieldErrors({});
            }}
            className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
              mode === 'login' ? 'bg-white text-[#17324D] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.navEmployerLogin}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
              setFieldErrors({});
            }}
            className={`min-h-[44px] rounded-lg text-sm font-bold transition ${
              mode === 'register' ? 'bg-white text-[#17324D] shadow-sm' : 'text-slate-600'
            }`}
          >
            New Employer Registration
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
              <label htmlFor="emp-login-phone" className="block text-sm font-bold text-[#17324D]">
                Mobile Number (10 digits)
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="emp-login-phone"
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
              <label htmlFor="emp-login-password" className="block text-sm font-bold text-[#17324D]">
                Password
              </label>
              <input
                id="emp-login-password"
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
              className="min-h-[52px] w-full rounded-xl bg-[#17324D] px-6 py-3 text-base font-bold text-white hover:bg-[#0F2235] disabled:opacity-60"
            >
              {submitting ? t.loading : t.navEmployerLogin}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="e-fullname" className="block text-sm font-bold text-[#17324D]">
                  Your Full Name *
                </label>
                <input
                  id="e-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Anitha Rao"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="e-phone" className="block text-sm font-bold text-[#17324D]">
                  Mobile Number *
                </label>
                <input
                  id="e-phone"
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
                <label htmlFor="e-email" className="block text-sm font-bold text-[#17324D]">
                  Email (Optional)
                </label>
                <input
                  id="e-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="e-password" className="block text-sm font-bold text-[#17324D]">
                  Password *
                </label>
                <input
                  id="e-password"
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="e-name" className="block text-sm font-bold text-[#17324D]">
                  Business or Employer Name *
                </label>
                <input
                  id="e-name"
                  type="text"
                  value={employerName}
                  onChange={(e) => setEmployerName(e.target.value)}
                  placeholder="e.g. Sri Sai Builders / Household"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                {fieldErrors.employerName && (
                  <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.employerName}</p>
                )}
              </div>

              <div>
                <label htmlFor="e-type" className="block text-sm font-bold text-[#17324D]">
                  Employer Type *
                </label>
                <select
                  id="e-type"
                  value={employerType}
                  onChange={(e) => setEmployerType(e.target.value as 'individual' | 'business' | 'contractor')}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base"
                >
                  <option value="individual">Individual / Household</option>
                  <option value="business">Small Business / Shop</option>
                  <option value="contractor">Contractor / Site Supervisor</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="e-loc" className="block text-sm font-bold text-[#17324D]">
                  Address / Area *
                </label>
                <input
                  id="e-loc"
                  list="emp-bengaluru-areas"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                  required
                />
                <datalist id="emp-bengaluru-areas">
                  {BENGALURU_LOCATIONS.map((loc) => (
                    <option key={loc.name} value={loc.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="e-lang" className="block text-sm font-bold text-[#17324D]">
                  {t.preferredLanguageLabel}
                </label>
                <select
                  id="e-lang"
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
              <label htmlFor="e-contact" className="block text-sm font-bold text-[#17324D]">
                Contact Details for Accepted Workers *
              </label>
              <input
                id="e-contact"
                type="text"
                value={contactInformation}
                onChange={(e) => setContactInformation(e.target.value)}
                placeholder="e.g. Call 9876543210 (9 AM - 6 PM), 4th Cross Koramangala"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base"
                required
              />
              <p className="mt-1 text-xs text-slate-600">
                Kept private and shared ONLY with workers whose applications you accept.
              </p>
              {fieldErrors.contactInformation && (
                <p className="mt-1 text-xs font-semibold text-red-600">{fieldErrors.contactInformation}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[52px] w-full rounded-xl bg-[#17324D] px-6 py-3 text-base font-bold text-white hover:bg-[#0F2235] disabled:opacity-60"
            >
              {submitting ? t.saving : 'Create Employer Account'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Looking for daily-wage work?{' '}
          <Link to="/worker/auth" className="font-bold text-[#16804A] underline">
            Go to Worker Portal
          </Link>
        </p>
      </div>
    </div>
  );
}
