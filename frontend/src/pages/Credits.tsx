import credits from "../assets/photos/credits.json";
import { Photo } from "../art/Photo";
import { useTitle } from "../components/Page";
import { language, t, type Words } from "../language";

const LINK = "underline underline-offset-4 hover:text-aegean focus-visible:outline-2 focus-visible:outline-aegean";

/** Names the photographers. Their licences ask for a name, a link to the licence and a word about changes. */
export function Credits() {
  useTitle(t("Photo credits"));
  const photos = Object.entries(credits)
    .map(([name, credit]) => ({ ...credit, name, place: t(credit.place as Words) }))
    .toSorted((a, b) => a.place.localeCompare(b.place, language()));
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
      <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">{t("Photo credits")}</h1>
      <p className="mt-3 max-w-2xl text-lg text-deep/75">
        {t("Every photo comes from Wikimedia Commons. Thank you to the people who share their work there.")}
      </p>
      <p className="mt-2 max-w-2xl text-deep/75">
        {t("We made the photos smaller, and a screen often shows only a part of them. The smaller copies keep the licence of the original.")}
      </p>
      <p className="mt-2 max-w-2xl text-deep/75">
        {t("The pictures of the earth on the globe are by NASA: Blue Marble for the day and Black Marble for the night.")}
      </p>
      <ul className="appear mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {photos.map(({ name, place, title, author, licence, licenceUrl, source }) => (
          <li key={name} className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-lg shadow-aegean/10">
            <div className="relative aspect-video">
              <Photo name={name} />
            </div>
            <div className="flex flex-1 flex-col gap-1 p-5 text-sm wrap-anywhere">
              <h2 className="text-lg font-bold tracking-tight">{place}</h2>
              <a href={source} className={LINK}>
                {title}
              </a>
              <p className="mt-auto pt-2">{t("Photo: {{author}}", { author })}</p>
              <p>
                {t("Licence:")}{" "}
                <a href={licenceUrl} className={LINK}>
                  {licence}
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
