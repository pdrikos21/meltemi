import type { ReactNode } from "react";

/** Every photo that exists, by name. Vite looks in the folder, so a missing photo is never requested. */
const PHOTOS = import.meta.glob<string>("../assets/photos/*.webp", { eager: true, query: "?url", import: "default" });

export const photoUrl = (name: string) => PHOTOS[`../assets/photos/${name.toLowerCase()}.webp`];

type Props = {
  name: string;
  /** the drawing that stands in until there is a photo */
  children: ReactNode;
  className?: string;
};

/** Fills its parent. It is decoration, because the text beside it always says the same. */
export function Photo({ name, children, className = "" }: Props) {
  const url = photoUrl(name);
  return (
    <div aria-hidden="true" className={`absolute inset-0 ${className}`}>
      {url ? <img src={url} alt="" className="size-full object-cover" /> : children}
    </div>
  );
}
