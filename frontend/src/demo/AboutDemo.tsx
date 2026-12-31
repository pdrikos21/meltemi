import { Page } from "../components/Page";
import { t, type Words, words } from "../language";
import { CODE, DOCS } from "./links";

const SAME: Words[] = [
  words("Every screen: search, 3D cabin, payment, boarding pass, map, globe, gate and control room."),
  words("The rules: one passenger for each seat, ten minutes for a hold, all the tickets of a trip or none."),
  words("The timetable, the prices, the delays and the gates."),
];

const DIFFERENT: Words[] = [
  words("The Java API, MongoDB, RabbitMQ and Redis do not run here. A small copy of the rules in TypeScript answers instead."),
  words("What you do stays in this browser. Another computer sees other seats, and the QR code of a ticket works only here."),
  words("The other passengers are invented. They take a seat from time to time, so you can see the cabin change."),
  words("The simulation plays its scenarios with the same rules, but it measures no speed."),
];

const LINK = "font-medium text-aegean underline underline-offset-4";

function List({ title, texts }: { title: string; texts: Words[] }) {
  return (
    <section className="mb-8">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <ul className="mt-3 grid list-disc gap-2 pl-5">
        {texts.map((text) => (
          <li key={text}>{t(text)}</li>
        ))}
      </ul>
    </section>
  );
}

/** Takes the place of the system status, because the demo has no servers that could be up or down. */
export function AboutDemo() {
  return (
    <Page title={t("About this demo")} intro={t("Meltemi is a complete booking system. This page shows it without its servers.")}>
      <List title={t("The same as in the real Meltemi")} texts={SAME} />
      <List title={t("Different in the demo")} texts={DIFFERENT} />
      <section className="mb-8">
        <h2 className="text-2xl font-bold tracking-tight">{t("Try to take the same seat twice")}</h2>
        <p className="mt-3">
          {t("Open Meltemi in a second tab, sign out there and create another account. Choose the same flight in both tabs and press the same seat. Only one of them gets it, and the other tab sees it at once.")}
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-bold tracking-tight">{t("The real one")}</h2>
        <p className="mt-3">
          {t("It starts with one command in Docker, with two instances of the API behind Nginx.")}{" "}
          <a href={CODE} className={LINK}>
            {t("The code on GitHub")}
          </a>
          {" \u00b7 "}
          <a href={`${DOCS}/test-report.md`} className={LINK}>
            {t("What was tested, and the results")}
          </a>
          {" \u00b7 "}
          <a href={`${DOCS}/last-seat.md`} className={LINK}>
            {t("What happens when two people want the last seat")}
          </a>
        </p>
      </section>
    </Page>
  );
}
