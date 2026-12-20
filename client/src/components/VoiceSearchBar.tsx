import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Search, Volume2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { stopSpeaking } from '../lib/speech';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export function VoiceSearchBar({
  value,
  onChange,
  onSearch,
}: {
  value: string;
  onChange: (val: string) => void;
  onSearch: (queryText: string) => void;
}) {
  const { language, t } = useLanguage();
  const [isListening, setIsListening] = useState(false);
  const [voiceCaptured, setVoiceCaptured] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
  const isSupported = Boolean(SpeechRecognitionCtor);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const startListening = () => {
    setVoiceNotice(null);
    stopSpeaking();

    if (!SpeechRecognitionCtor) {
      setVoiceNotice(t.voiceUnsupported);
      return;
    }

    try {
      recognitionRef.current?.stop();
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0]?.transcript || '';
        }
        if (transcript.trim()) {
          onChange(transcript.trim());
          setVoiceCaptured(true);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice(t.voiceDenied);
        } else if (event.error === 'no-speech') {
          setVoiceNotice(t.voiceNoSpeech);
        } else if (event.error === 'audio-capture') {
          setVoiceNotice(t.voiceNoMic);
        } else if (event.error !== 'aborted') {
          setVoiceNotice(t.voiceUnsupported);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceNotice(t.voiceUnsupported);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setVoiceCaptured(false);
        onSearch(value);
      }}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label={t.searchPlaceholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-[#F5F8F6] pl-11 pr-4 text-base text-[#17324D] placeholder:text-slate-500 focus:border-[#16804A] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {!isListening ? (
            <button
              type="button"
              onClick={startListening}
              aria-label={t.voiceMicStart}
              title={isSupported ? t.voiceMicStart : t.voiceUnsupported}
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#16804A] bg-emerald-50 px-4 py-2.5 text-sm font-bold text-[#16804A] hover:bg-emerald-100 sm:flex-none"
            >
              <Mic className="h-5 w-5" />
              <span>{t.voiceMicStart}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopListening}
              className="inline-flex min-h-[52px] flex-1 animate-pulse items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 sm:flex-none"
            >
              <MicOff className="h-5 w-5" />
              <span>{t.voiceMicStop}</span>
            </button>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-xl bg-[#16804A] px-6 py-2.5 text-base font-bold text-white hover:bg-[#11663B] sm:flex-none"
          >
            {t.searchButton}
          </button>
        </div>
      </div>

      {isListening && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-[#16804A]"
        >
          <Volume2 className="h-5 w-5 animate-bounce" />
          <span>{t.voiceListening}</span>
        </div>
      )}

      {voiceCaptured && !isListening && (
        <p className="mt-2 text-xs font-semibold text-[#16804A]">{t.voiceEditableHint}</p>
      )}

      {(!isSupported || voiceNotice) && (
        <p className="mt-2 text-xs text-slate-600">{voiceNotice || t.voiceUnsupported}</p>
      )}
    </form>
  );
}
