import { CircleCheck, CircleX, Clock, type LucideIcon } from "lucide-react";
import type { BoardingAnswer, BoardingResult } from "../../api";
import { timeOf } from "../../format";
import { t, type Words } from "../../language";

const GO = { icon: CircleCheck, style: "bg-emerald-700 text-white" };
const WAIT = { icon: Clock, style: "bg-amber-100 text-amber-900" };
const STOP = { icon: CircleX, style: "bg-red-700 text-white" };

type Look = { title: Words; icon: LucideIcon; style: string };

const LOOKS: Record<BoardingAnswer, Look> = {
  BOARDED: { title: "Welcome on board", ...GO },
  ALREADY_BOARDED: { title: "This ticket has been used", ...STOP },
  NOT_CHECKED_IN: { title: "The check-in is missing", ...WAIT },
  WRONG_FLIGHT: { title: "This ticket is for another flight", ...STOP },
  CANCELLED: { title: "This ticket was cancelled", ...STOP },
  BOARDING_NOT_OPEN: { title: "The boarding has not started", ...WAIT },
  GATE_CLOSED: { title: "The gate has closed", ...STOP },
};

function detailOf({ result, flightCode, boardedAt }: BoardingResult): string | undefined {
  if (result === "ALREADY_BOARDED" && boardedAt) return t("It passed the gate at {{time}}.", { time: timeOf(boardedAt) });
  if (result === "NOT_CHECKED_IN") return t("The passenger can check in now, on the page of the ticket.");
  if (result === "WRONG_FLIGHT") return flightCode;
  return undefined;
}

/** The answer of the gate, large enough to be read from two steps away. */
export function ScanResult({ answer }: { answer: BoardingResult }) {
  const { title, icon: Icon, style } = LOOKS[answer.result];
  const detail = detailOf(answer);
  return (
    <div className={`appear flex items-center gap-5 rounded-2xl p-6 ${style}`}>
      <Icon className="size-16 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-2xl font-bold sm:text-3xl">{t(title)}</p>
        <p className="mt-1 text-lg">
          {answer.passenger}, {t("Seat {{seat}}", { seat: answer.seat })}
        </p>
        {detail && <p>{detail}</p>}
      </div>
    </div>
  );
}
