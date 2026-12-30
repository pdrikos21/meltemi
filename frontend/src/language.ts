import i18next, { t } from "i18next";
import { useSyncExternalStore } from "react";
import type greek from "./el";

/** Every text of the app. A text without a Greek translation does not compile. */
export type Words = keyof typeof greek;
export type Language = "en" | "el";

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof greek };
    // The keys are sentences, so their dots and colons mean nothing special
    keySeparator: false;
    nsSeparator: false;
  }
}

const STORAGE_KEY = "meltemi.language";

void i18next.init({
  lng: "en",
  keySeparator: false,
  nsSeparator: false,
  // English needs no list, because a key without a translation is shown as it is
  resources: {},
  // React already makes every text safe
  interpolation: { escapeValue: false },
  initAsync: false,
});
// "Rhodes" ends differently after a preposition. The other cities keep their form
i18next.services.formatter?.add("accusative", (city: string) => city.replace(/ος$/, "ο"));

export const language = () => i18next.language as Language;

/** Marks a text that is translated later, when somebody sees it. The language can still change until then. */
export const words = (text: Words) => text;

/** Shows the app in this language. The Greek texts arrive only when somebody needs them. */
export async function speak(next: Language) {
  if (next === "el" && !i18next.hasResourceBundle("el", "translation")) {
    i18next.addResourceBundle("el", "translation", (await import("./el")).default);
  }
  await i18next.changeLanguage(next);
  document.documentElement.lang = next;
}

export async function chooseLanguage(next: Language) {
  await speak(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Without storage, the choice lasts until the page closes
  }
}

/** The earlier choice of the person, or else the language of the browser. */
export function preferredLanguage(): Language {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // The browser does not let us read it
  }
  return (saved ?? navigator.language).startsWith("el") ? "el" : "en";
}

function subscribe(onChange: () => void) {
  i18next.on("languageChanged", onChange);
  return () => i18next.off("languageChanged", onChange);
}

/** Draws the calling component again when the language changes. App does it for the whole tree. */
export const useLanguage = () => useSyncExternalStore(subscribe, language);

export { t };
