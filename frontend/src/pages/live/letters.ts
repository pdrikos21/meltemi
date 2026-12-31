/** The letters on the wheel of every place of the board, in the order in which they turn. */
const WHEEL = " ABCDEFGHIJKLMNOPQRSTUVWXYZΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ0123456789:-";
/** How many letters pass before the first place stops. The places after it stop later, from left to right */
const TURNS = 5;

/** Writes a text as a board can show it: capital letters without accents, and exactly this many places. */
export const boardText = (text: string, places: number) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .slice(0, places)
    .padEnd(places);

/**
 * What a board shows while it turns from one text to another. Both have the same length.
 * Every place turns forward through the last letters before its own, and a place that stays the same does not move.
 */
export function turning(from: string, to: string, tick: number): string {
  return [...to]
    .map((letter, place) => {
      const left = TURNS + Math.floor(place / 2) - tick;
      const position = WHEEL.indexOf(letter);
      if (from[place] === letter || left <= 0 || position === -1) return letter;
      return WHEEL[(position - left + WHEEL.length * 2) % WHEEL.length];
    })
    .join("");
}
