import { useEffect, useId, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  getActiveSpeakerId,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
  subscribeSpeechState,
} from '../lib/speech';

export function SpeakButton({
  text,
  fallbackEnglishText,
  label,
  stopLabel,
  className = '',
  compact = false,
}: {
  text: string;
  fallbackEnglishText?: string;
  label?: string;
  stopLabel?: string;
  className?: string;
  compact?: boolean;
}) {
  const speakerId = useId();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const [activeId, setActiveId] = useState<string | null>(null);

  const isSpeaking = activeId === speakerId;
  const supported = isSpeechSynthesisSupported();

  useEffect(() => {
    const unsubscribe = subscribeSpeechState(setActiveId);
    return () => {
      unsubscribe();
      if (getActiveSpeakerId() === speakerId) {
        stopSpeaking();
      }
    };
  }, [speakerId]);

  const handleClick = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }

    speakText({
      speakerId,
      text,
      language,
      fallbackEnglishText,
      onNotice: (msg) => showToast(msg, 'success'),
      onError: (msg) => showToast(msg, 'error'),
    });
  };

  const idleText = label || t.speakButton;
  const activeText = stopLabel || t.stopSpeakingButton;

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isSpeaking}
      aria-label={isSpeaking ? activeText : idleText}
      title={supported ? (isSpeaking ? activeText : idleText) : t.speechUnsupported}
      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
        isSpeaking
          ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
          : 'border-[#17324D]/25 bg-[#F5F8F6] text-[#17324D] hover:border-[#16804A] hover:text-[#16804A]'
      } ${compact ? 'px-3 text-xs' : ''} ${className}`}
    >
      {isSpeaking ? (
        <>
          <Square className="h-4 w-4 fill-current" />
          <span>{activeText}</span>
        </>
      ) : (
        <>
          <Volume2 className="h-4 w-4 text-[#16804A]" />
          <span>{idleText}</span>
        </>
      )}
    </button>
  );
}
