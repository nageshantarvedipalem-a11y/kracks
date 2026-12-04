"use client";

import { createContext, useContext, useEffect, useState } from "react";

const dictionaries = {
  en: {
    shop: "Shop",
    search: "Search cloth, spice, clay",
    cart: "Cart",
    account: "Account",
    sell: "Sell on KRACS",
    hero: "Goods with a maker's name on them.",
    heroBody: "One checkout can hold work from many sellers. Each of them ships only their share.",
    browse: "Browse the floor",
    fresh: "Just arrived",
    popular: "Often chosen",
  },
  hi: {
    shop: "दुकान",
    search: "कपड़ा, मसाला, मिट्टी खोजें",
    cart: "कार्ट",
    account: "खाता",
    sell: "KRACS पर बेचें",
    hero: "जिन चीज़ों पर बनाने वाले का नाम हो।",
    heroBody: "एक चेकआउट में कई विक्रेताओं का सामान। हर विक्रेता सिर्फ अपना हिस्सा भेजता है।",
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
