import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getTranslations, type TranslationDict } from '../lib/i18n';
import type { Language } from '../types';
import { useAuth } from './AuthContext';

interface LanguageState {
  language: Language;
  t: TranslationDict;
  setLanguage: (lang: Language) => Promise<void>;
}

const LanguageContext = createContext<LanguageState | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user, updateLanguagePreference } = useAuth();
  const [language, setLocalLanguage] = useState<Language>('en');

  useEffect(() => {
    if (user?.preferredLanguage) {
      setLocalLanguage(user.preferredLanguage);
    }
  }, [user?.preferredLanguage]);

  const setLanguage = async (lang: Language) => {
    setLocalLanguage(lang);
    if (user) {
      try {
        await updateLanguagePreference(lang);
      } catch {
        // Ignore network error for UI switch if user offline
      }
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        t: getTranslations(language),
        setLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
