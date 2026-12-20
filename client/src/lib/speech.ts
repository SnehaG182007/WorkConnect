import type { Language } from '../types';

type StateListener = (activeSpeakerId: string | null) => void;

let activeSpeakerId: string | null = null;
let generationCounter = 0;
let startWatchdog: number | null = null;
const listeners = new Set<StateListener>();

function notifyListeners() {
  for (const listener of listeners) {
    listener(activeSpeakerId);
  }
}

function clearWatchdog() {
  if (startWatchdog !== null && typeof window !== 'undefined') {
    window.clearTimeout(startWatchdog);
    startWatchdog = null;
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function subscribeSpeechState(listener: StateListener): () => void {
  listeners.add(listener);
  listener(activeSpeakerId);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveSpeakerId(): string | null {
  return activeSpeakerId;
}

export function stopSpeaking(): void {
  generationCounter += 1;
  clearWatchdog();
  activeSpeakerId = null;
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
  notifyListeners();
}

async function loadVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSynthesisSupported()) return [];
  const synth = window.speechSynthesis;
  const immediate = synth.getVoices();
  if (immediate.length > 0) return immediate;

  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', onVoicesChanged);
      resolve(synth.getVoices());
    };
    const onVoicesChanged = () => finish();
    synth.addEventListener?.('voiceschanged', onVoicesChanged);
    window.setTimeout(finish, 450);
  });
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: Language): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const targetPrefixes = lang === 'kn' ? ['kn-in', 'kn'] : ['en-in', 'en-gb', 'en-us', 'en'];
  for (const prefix of targetPrefixes) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) return match;
  }
  return null;
}

export interface SpeakOptions {
  speakerId: string;
  text: string;
  language: Language;
  fallbackEnglishText?: string;
  onError?: (message: string) => void;
  onNotice?: (message: string) => void;
}

export async function speakText(options: SpeakOptions): Promise<void> {
  const { speakerId, text, language, fallbackEnglishText, onError, onNotice } = options;

  if (!isSpeechSynthesisSupported()) {
    onError?.('Text-to-speech is not supported in this browser.');
    return;
  }

  const trimmed = text.trim();
  if (!trimmed) {
    onError?.('There is no text available to read aloud.');
    return;
  }

  // Cancel any existing speech first to prevent overlap
  generationCounter += 1;
  const myGeneration = generationCounter;
  clearWatchdog();

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
    if (synth.paused) {
      synth.resume();
    }
  } catch {
    // ignore pre-speak reset error
  }

  activeSpeakerId = speakerId;
  notifyListeners();

  const voices = await loadVoicesAsync();
  // User clicked Stop or another Speak button while voices were loading
  if (myGeneration !== generationCounter) {
    return;
  }

  let textToSpeak = trimmed;
  let chosenLang = language === 'kn' ? 'kn-IN' : 'en-IN';
  let chosenVoice = pickVoice(voices, language);

  if (language === 'kn' && !chosenVoice && fallbackEnglishText?.trim()) {
    const enVoice = pickVoice(voices, 'en');
    if (enVoice) {
      chosenVoice = enVoice;
      chosenLang = enVoice.lang || 'en-IN';
      textToSpeak = fallbackEnglishText.trim();
      onNotice?.('Kannada voice is unavailable on this device; reading summary in English.');
    }
  } else if (!chosenVoice && voices.length > 0) {
    chosenVoice = voices.find((v) => v.default) || voices[0];
  }

  try {
    const utterance = new window.SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = chosenLang;
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }
    utterance.rate = 0.96;
    utterance.pitch = 1;

    let started = false;

    utterance.onstart = () => {
      if (myGeneration !== generationCounter) return;
      started = true;
      clearWatchdog();
    };

    utterance.onend = () => {
      if (myGeneration !== generationCounter) return;
      clearWatchdog();
      activeSpeakerId = null;
      notifyListeners();
    };

    utterance.onerror = (event) => {
      if (myGeneration !== generationCounter) return;
      clearWatchdog();
      activeSpeakerId = null;
      notifyListeners();
      const errCode = event?.error || 'unknown';
      if (errCode === 'canceled' || errCode === 'interrupted') {
        return;
      }
      if (errCode === 'not-allowed') {
        onError?.('Audio playback was blocked by the browser. Please allow sound and try again.');
      } else if (errCode === 'synthesis-unavailable' || errCode === 'voice-unavailable') {
        onError?.('No compatible speech synthesis voice is available on this device.');
      } else {
        onError?.(`Unable to read text aloud (${errCode}).`);
      }
    };

    // Guard against browsers where speak() silently fails without firing onstart/onerror
    startWatchdog = window.setTimeout(() => {
      if (myGeneration !== generationCounter) return;
      if (!started && !synth.speaking && !synth.pending) {
        activeSpeakerId = null;
        notifyListeners();
        onError?.(
          voices.length === 0
            ? 'No text-to-speech voices are available in this browser.'
            : 'Speech playback could not start. Check your browser audio permissions.'
        );
      }
    }, 1800);

    synth.speak(utterance);
  } catch {
    if (myGeneration === generationCounter) {
      clearWatchdog();
      activeSpeakerId = null;
      notifyListeners();
      onError?.('Failed to start text-to-speech playback.');
    }
  }
}
