/** Every photo that exists, by name. Vite looks in the folder, so a missing photo is never requested. */
const FILES = import.meta.glob<string>("../assets/photos/*.webp", { eager: true, query: "?url", import: "default" });

export const photoUrl = (name: string, ending: "" | "-small" = "") =>
  FILES[`../assets/photos/${name.toLowerCase()}${ending}.webp`];

type Props = {
  /** the code of an airport, or "hero" */
  name: string;
  /** true for a picture as wide as the page. The others load the small file */
  wide?: boolean;
  className?: string;
};

/** Fills its parent. It is decoration, because the text beside it always says the same. */
export function Photo({ name, wide = false, className = "" }: Props) {
  const small = photoUrl(name, "-small");
  const large = photoUrl(name);
  return (
    <div aria-hidden="true" className={`absolute inset-0 bg-aegean/20 ${className}`}>
      {small && (
        <img
          srcSet={wide ? `${small} 960w, ${large} 1600w` : undefined}
          sizes={wide ? "100vw" : undefined}
          src={small}
          alt=""
          // A card far below arrives when somebody scrolls to it
          loading={wide ? "eager" : "lazy"}
          decoding="async"
          className="size-full object-cover"
          style={{ objectPosition: FOCUS[name] }}
        />
      )}
    </div>
  );
}

/** Where the important part of a photo is, when a wide and low place would cut it off. The others show their middle. */
const FOCUS: Record<string, string> = {
  BEG: "50% 20%",
  BER: "50% 25%",
  BKK: "50% 25%",
  CDG: "70% 50%",
  CHQ: "50% 35%",
  DEL: "50% 25%",
  FCO: "50% 30%",
  GIG: "50% 20%",
  HAV: "30% 25%",
  HND: "50% 35%",
  JMK: "50% 75%",
  JTR: "75% 45%",
  KEF: "20% 70%",
  LAX: "50% 30%",
  LHR: "50% 25%",
  LIS: "70% 25%",
  MEL: "40% 25%",
  MEX: "50% 30%",
  MLE: "50% 70%",
  MUC: "25% 20%",
  MXP: "50% 25%",
  NBO: "50% 30%",
  PEK: "50% 40%",
  PRG: "50% 30%",
  RAK: "70% 20%",
  SFO: "50% 35%",
  SIN: "50% 25%",
  SKG: "65% 40%",
  SOF: "50% 25%",
  ZTH: "50% 65%",
};
