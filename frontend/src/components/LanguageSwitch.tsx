import { chooseLanguage, useLanguage } from "../language";

/** Offers the other language, in its own words, because its reader may not know this one. */
export function LanguageSwitch() {
  const greek = useLanguage() === "el";
  return (
    <button
      type="button"
      lang={greek ? "en" : "el"}
      aria-label={greek ? "EN, show Meltemi in English" : "ΕΛ, δείτε το Meltemi στα ελληνικά"}
      onClick={() => void chooseLanguage(greek ? "en" : "el")}
      className="flex size-11 items-center justify-center rounded-full font-semibold hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean"
    >
      {greek ? "EN" : "ΕΛ"}
    </button>
  );
}
