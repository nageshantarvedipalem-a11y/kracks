"use client";

import { createContext, useContext, useEffect, useState } from "react";

const dictionaries = {
  en: {
    shop: "Shop",
    search: "Search kitchen hacks, organizers, daily essentials",
    cart: "Cart",
    account: "Account",
    sell: "Sell on KRACS",
    hero: "Smart kitchen solutions.",
    heroBody: "Kitchen hacks and life hacks from KRACS and trusted kitchen sellers.",
    browse: "Browse the floor",
    fresh: "Just arrived",
    popular: "Often chosen",
  },
  hi: {
    shop: "दुकान",
    search: "किचन हैक्स, ऑर्गनाइज़र, रोज़मर्रा की चीज़ें खोजें",
    cart: "कार्ट",
    account: "खाता",
    sell: "KRACS पर बेचें",
    hero: "स्मार्ट किचन समाधान।",
    heroBody: "KRACS और भरोसेमंद किचन विक्रेताओं से किचन हैक्स और लाइफ हैक्स।",
    browse: "फर्श देखें",
    fresh: "नया आया",
    popular: "अक्सर चुना गया",
  },
} as const;

type Locale = keyof typeof dictionaries;

const I18nContext = createContext<{ locale: Locale; t: { readonly [K in keyof (typeof dictionaries)["en"]]: string }; setLocale: (locale: Locale) => void }>({
  locale: "en",
  t: dictionaries.en,
  setLocale: () => undefined,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  useEffect(() => {
    const saved = window.localStorage.getItem("kracs_lang");
    if (saved === "hi" || saved === "en") setLocaleState(saved);
  }, []);
  const setLocale = (next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem("kracs_lang", next);
  };
  return <I18nContext.Provider value={{ locale, t: dictionaries[locale], setLocale }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
