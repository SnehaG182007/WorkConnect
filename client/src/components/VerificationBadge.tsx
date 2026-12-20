import { AlertTriangle, Clock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { VerificationStatus } from '../types';

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { t } = useLanguage();

  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#16804A] border border-[#16804A]/25">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t.verified}
      </span>
    );
  }

  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 border border-amber-300">
        <Clock className="h-3.5 w-3.5" />
        {t.verificationPending}
      </span>
    );
  }

  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 border border-red-200">
        <AlertTriangle className="h-3.5 w-3.5" />
        {t.verificationRejected}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
      <ShieldAlert className="h-3.5 w-3.5" />
      {t.unverified}
    </span>
  );
}
