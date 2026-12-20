import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function AboutContactPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-extrabold text-[#17324D]">{t.aboutUs}</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-700">
          WorkConnect (“{t.tagline}”) helps daily-wage workers in construction, painting, plumbing, electrical work,
          farming, cleaning, driving, cooking, and housekeeping connect directly with nearby employers for transparent,
          short-term and daily-wage work.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[#F5F8F6] p-4">
            <h2 className="font-bold text-[#16804A]">Fair & Transparent Wages</h2>
            <p className="mt-1 text-sm text-slate-600">
              All wages are listed upfront in Indian Rupees (₹) as daily rates alongside working hours and duration.
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F8F6] p-4">
            <h2 className="font-bold text-[#17324D]">Accessible in English & ಕನ್ನಡ</h2>
            <p className="mt-1 text-sm text-slate-600">
              Designed for mobile-first users with clear buttons, simple labels, and voice-assisted search.
            </p>
          </div>
        </div>
      </section>

      <section id="contact" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-extrabold text-[#17324D]">{t.contactUs}</h2>
        <p className="mt-2 text-sm text-slate-600">
          Need help with employer verification, reporting a misleading post, or account support? Reach our support desk:
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
            <Mail className="h-5 w-5 text-[#16804A]" />
            <div className="text-sm">
              <p className="font-bold text-[#17324D]">Support Email</p>
              <p className="text-slate-600">support@workconnect.example</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
            <Phone className="h-5 w-5 text-[#16804A]" />
            <div className="text-sm">
              <p className="font-bold text-[#17324D]">Helpline (Demo)</p>
              <p className="text-slate-600">Mon–Sat, 9 AM – 6 PM IST</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
            <MapPin className="h-5 w-5 text-[#16804A]" />
            <div className="text-sm">
              <p className="font-bold text-[#17324D]">Region</p>
              <p className="text-slate-600">Bengaluru, Karnataka</p>
            </div>
          </div>
        </div>
      </section>

      <section id="privacy" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#16804A]" />
          <h2 className="text-2xl font-extrabold text-[#17324D]">{t.privacyPolicy}</h2>
        </div>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>Employer phone and address details remain hidden until a worker’s application is explicitly accepted.</li>
          <li>Worker phone numbers remain hidden from employers until the application is accepted.</li>
          <li>Precise worker GPS coordinates are optional, require explicit consent, and are never exposed to employers.</li>
        </ul>
      </section>

      <section id="terms" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-extrabold text-[#17324D]">{t.termsOfUse}</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>Jobs labeled “DEMO DATA — NOT A LIVE JOB” are sample listings for demonstration only.</li>
          <li>Employers must state honest daily wages in ₹, accurate working hours, and safe working conditions.</li>
          <li>Reviews may only be submitted by participants after a job application is marked completed.</li>
        </ul>
      </section>
    </div>
  );
}
