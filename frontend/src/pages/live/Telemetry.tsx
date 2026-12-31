import type { Airport, FlightCourse } from "../../api";
import { formatDuration, formatNumber } from "../../format";
import { t } from "../../language";
import { useWorldTime } from "../../world";
import { flyingAt } from "./flying";

const round = (value: number, step: number) => formatNumber(Math.round(value / step) * step);

type Props = { course: FlightCourse; from: Airport; to: Airport };

/** How high and how fast a flight is. It draws itself every second. */
export function Telemetry({ course, from, to }: Props) {
  const time = useWorldTime();
  const { altitudeM, speedKmh, remainingKm } = flyingAt(course.starts, from, to, time);
  const minutes = Math.max(0, Math.ceil((Date.parse(course.starts.LANDED) - time) / 60_000));
  const values = [
    { name: t("Altitude"), value: t("{{number}} m", { number: round(altitudeM, 100) }) },
    { name: t("Speed"), value: t("{{number}} km/h", { number: round(speedKmh, 10) }) },
    { name: t("Distance left"), value: t("{{number}} km", { number: round(remainingKm, remainingKm < 100 ? 1 : 10) }) },
    { name: t("Lands in"), value: minutes > 0 ? formatDuration(minutes) : t("now") },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
      {values.map(({ name, value }) => (
        <div key={name}>
          <dt className="text-sm text-deep/75">{name}</dt>
          <dd className="text-lg font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
