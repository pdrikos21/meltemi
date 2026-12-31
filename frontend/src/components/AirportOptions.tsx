import { AREAS } from "../airports";
import type { Airport } from "../api";
import { t } from "../language";

/** The airports inside a select, by part of the world and then by name. */
export function AirportOptions({ airports }: { airports: Airport[] }) {
  return AREAS.map(({ area, text }) => {
    const inside = airports.filter((airport) => airport.area === area);
    return (
      inside.length > 0 && (
        <optgroup key={area} label={t(text)}>
          {inside.map((airport) => (
            <option key={airport.code} value={airport.code}>
              {airport.city} ({airport.code})
            </option>
          ))}
        </optgroup>
      )
    );
  });
}
