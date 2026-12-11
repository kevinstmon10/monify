"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { translate, type Translator } from "@core/i18n";
import type { Locale } from "@core/types/finance";

const STORAGE_KEY = "monify.locale";

interface Preferences {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: Translator;
}

const Ctx = createContext<Preferences | null>(null);

/**
 * Idioma de la interfaz. Se guarda en localStorage para que el login ya salga
 * en el idioma correcto; cuando carga el perfil de Firestore, este manda.
 */
export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "es" || saved === "en") setLocaleState(saved);
    else if (navigator.language.startsWith("en")) setLocaleState("en");
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLocaleState(l);
  }, []);

  const t = useCallback<Translator>((key, vars) => translate(locale, key, vars), [locale]);
  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePreferences(): Preferences {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePreferences debe usarse dentro de <PreferencesProvider>");
  return ctx;
}

export const useT = () => usePreferences().t;
