import * as React from 'react';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TRANSLATIONS, type Locale, type TranslationDictionary } from './translations';

export interface LocaleContextValue {
  readonly locale: Locale;
  readonly setLocale: (next: Locale) => void;
  readonly toggleLocale: () => void;
  readonly t: TranslationDictionary;
}

const STORAGE_KEY = 'fieldtwin_locale';

const LocaleContext = createContext<LocaleContextValue | null>(null);

export interface LocaleProviderProps {
  readonly children: React.ReactNode;
}

export const LocaleProvider: React.FC<LocaleProviderProps> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window === 'undefined') return 'en';
    const urlLang = new URLSearchParams(window.location.search).get('lang');
    if (urlLang === 'zh' || urlLang === 'en') return urlLang;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'zh' || saved === 'en' ? saved : 'en';
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === 'en' ? 'zh' : 'en'));
  }, []);

  const value: LocaleContextValue = {
    locale,
    setLocale,
    toggleLocale,
    t: TRANSLATIONS[locale],
  };

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
};

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used inside LocaleProvider');
  }
  return ctx;
}
