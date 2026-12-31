import { Coffee, Toilet } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../../language";

// The same light falls on every part of the plane, so the parts look like one body
const BODY = "bg-[linear-gradient(to_right,#b9c9de,#f3f7fc_7%,#fff_20%,#fff_80%,#f3f7fc_93%,#b9c9de)]";

/** The gradient of the body, for the parts that are drawn */
function BodyLight({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#b9c9de" />
      <stop offset="0.07" stopColor="#f3f7fc" />
      <stop offset="0.2" stopColor="#fff" />
      <stop offset="0.8" stopColor="#fff" />
      <stop offset="0.93" stopColor="#f3f7fc" />
      <stop offset="1" stopColor="#b9c9de" />
    </linearGradient>
  );
}

function Nose() {
  return (
    <svg viewBox="0 0 400 250" className="block w-full">
      <defs>
        <BodyLight id="nose-light" />
      </defs>
      <path fill="url(#nose-light)" d="M0 251C0 112 104 4 200 4s200 108 200 247z" />
      <path fill="none" stroke="#c6d3e4" strokeWidth="2" d="M58 128c40-44 88-66 142-66s102 22 142 66" />
      <g fill="#24364f">
        <path d="M196 76v38l-46 7 9-36c12-5 24-8 37-9zM204 76v38l46 7-9-36c-12-5-24-8-37-9z" />
        <path d="M151 88l-9 36-32 16c7-20 20-39 41-52zM249 88l9 36 32 16c-7-20-20-39-41-52z" />
      </g>
      <g fill="#fff" opacity="0.22">
        <path d="M190 78l-20 38-14 2 8-32zM236 84l-14 32-8-1 12-34z" />
      </g>
      <path fill="none" stroke="#d3deec" strokeWidth="2" d="M22 188c50-20 306-20 356 0" />
    </svg>
  );
}

function Tail() {
  return (
    <div className="relative">
      {["right-1/2 origin-right", "left-1/2 -scale-x-100"].map((side) => (
        <svg key={side} viewBox="0 0 320 170" className={`absolute top-16 w-80 ${side}`}>
          <path fill="#c3d2e6" d="M320 0L20 96c-12 4-18 12-18 22v16l318 14z" />
          <path fill="#dfe8f4" d="M320 12L34 104c-8 3-12 7-12 13v4l298-4z" />
        </svg>
      ))}
      <svg viewBox="0 0 400 270" className="relative block w-full">
        <defs>
          <BodyLight id="tail-light" />
        </defs>
        <path fill="url(#tail-light)" d="M0 0h400c-6 110-120 180-170 254-14 20-46 20-60 0C120 180 6 110 0 0z" />
        <path fill="#0a50f0" d="M194 70c2-8 10-8 12 0l8 176c0 14-28 14-28 0z" />
        <path fill="#0638ad" d="M200 64c3 0 5 2 6 6l8 176c0 7-7 10-14 10z" />
      </svg>
    </div>
  );
}

/** Swept back like the wings of a passenger jet. The panel cuts off what does not fit. */
function Wing({ right }: { right?: boolean }) {
  return (
    <svg
      viewBox="0 0 300 640"
      className={`absolute top-[31%] w-75 ${right ? "left-[calc(100%-6px)] -scale-x-100" : "right-[calc(100%-6px)]"}`}
    >
      <path fill="#b3c5dc" d="M300 0L0 330v90l300 90z" />
      <path fill="#dbe5f1" d="M300 14L0 344v52l300 70z" />
      <path fill="none" stroke="#b3c5dc" strokeWidth="3" d="M300 390L0 380M300 120L0 366" />
      <path fill="#eef3f9" stroke="#b3c5dc" strokeWidth="2" d="M150 92c0-22 12-34 30-34s30 12 30 34v96l-60 66z" />
      <path fill="#24364f" d="M154 84c2-16 12-24 26-24s24 8 26 24z" />
    </svg>
  );
}

const WINDOWS =
  "absolute top-6 bottom-2 w-1 rounded-full bg-[repeating-linear-gradient(to_bottom,#7f97b8_0_1.25rem,transparent_1.25rem_3rem)]";

/** The marks of an emergency exit, on both sides of the cabin, with what is special about the row behind it. */
export function Exits({ children }: { children?: ReactNode }) {
  return (
    <div aria-hidden="true" className="flex items-center justify-between text-[0.625rem] font-bold tracking-wider text-red-700">
      <span>&laquo; {t("EXIT")}</span>
      {children}
      <span>{t("EXIT")} &raquo;</span>
    </div>
  );
}

/**
 * A passenger jet from above, around the seats. Everything here is decoration except its children.
 *
 * @param wide true for the aircraft with two aisles
 */
export function Aircraft({ wide, children }: { wide: boolean; children: ReactNode }) {
  const room = "flex h-14 w-20 items-center justify-center rounded-lg border-2 border-line bg-foam text-deep/70";
  return (
    <div className="overflow-hidden bg-linear-to-b from-[#b7d8fa] to-[#dcecfd] px-1 pt-8 pb-10 sm:rounded-3xl">
      <div className={`relative mx-auto w-full ${wide ? "max-w-[30rem]" : "max-w-[23.5rem]"}`}>
        <div aria-hidden="true">
          <Wing />
          <Wing right />
          <Nose />
        </div>
        <div className={`relative -mt-px pb-4 ${wide ? "px-2.5 sm:px-3" : "px-3"} ${BODY}`}>
          <span aria-hidden="true" className={`${WINDOWS} left-1`} />
          <span aria-hidden="true" className={`${WINDOWS} right-1`} />
          <div aria-hidden="true" className="-mt-10 mb-4 flex justify-between px-4">
            <span className={room}>
              <Toilet className="size-6" />
            </span>
            <span className={room}>
              <Coffee className="size-6" />
            </span>
          </div>
          <Exits />
          {children}
          <Exits />
        </div>
        <div aria-hidden="true" className="-mt-px">
          <Tail />
        </div>
      </div>
    </div>
  );
}
