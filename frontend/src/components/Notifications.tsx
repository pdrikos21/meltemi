import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CircleCheck, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useCity } from "../airports";
import { fetchNotifications, type Notification, readNotifications } from "../api";
import { formatMoment, formatPrice } from "../format";
import { t } from "../language";
import { useMenu } from "./useMenu";

const KEY = ["notifications"];
const REFRESH_MS = 10_000;

function Line({ news, isNew }: { news: Notification; isNew: boolean }) {
  const city = useCity();
  const confirmed = news.type === "BOOKING_CONFIRMED";
  const Icon = confirmed ? CircleCheck : Undo2;
  return (
    <li>
      <Link
        to={`/bookings/${news.bookingCode}`}
        className={`flex gap-3 rounded-lg px-3 py-3 hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean ${isNew ? "bg-foam" : ""}`}
      >
        <Icon className={`mt-0.5 size-5 shrink-0 ${confirmed ? "text-emerald-700" : "text-aegean"}`} aria-hidden="true" />
        <span>
          <span className="block font-semibold">
            {confirmed
              ? t("Your ticket to {{city}} is ready", { city: city(news.destination) })
              : t("Your ticket to {{city}} was cancelled", { city: city(news.destination) })}
          </span>
          <span className="block text-sm">
            {confirmed
              ? `${t("Seat {{seat}}", { seat: news.seat })}, ${news.bookingCode}`
              : t("{{price}} went back to your card", { price: formatPrice(news.priceCents) })}
          </span>
          <span className="block text-sm text-deep/75">{formatMoment(news.createdAt)}</span>
        </span>
      </Link>
    </li>
  );
}

/** The bell of the header. What a passenger has seen is read, so the number tells only about the rest. */
export function Notifications() {
  const queryClient = useQueryClient();
  const { open, setOpen, box, button } = useMenu();
  // They stay marked while the list is open, although the API already knows that somebody has seen them
  const [marked, setMarked] = useState<string[]>([]);
  const { data: all, isError } = useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => fetchNotifications(signal),
    refetchInterval: REFRESH_MS,
  });
  const read = useMutation({
    mutationFn: readNotifications,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const unread = (all ?? []).filter((news) => !news.read).map((news) => news.id);

  function toggle() {
    if (!open) {
      setMarked(unread);
      if (unread.length > 0) read.mutate(unread);
    }
    setOpen(!open);
  }

  return (
    <div ref={box} className="sm:relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={unread.length > 0 ? t("Notifications, {{number}} new", { number: unread.length }) : t("Notifications")}
        onClick={toggle}
        className="relative flex size-11 items-center justify-center rounded-full hover:bg-foam focus-visible:outline-2 focus-visible:outline-aegean"
      >
        <Bell className="size-6" aria-hidden="true" />
        {unread.length > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1 text-xs font-bold text-white"
          >
            {unread.length}
          </span>
        )}
      </button>
      {open && (
        <div className="appear absolute right-4 z-30 mt-2 max-h-[70vh] w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-xl shadow-deep/15 sm:right-0 sm:w-96">
          <p className="px-3 pt-2 pb-2 font-semibold">{t("Notifications")}</p>
          {all && all.length > 0 ? (
            <ul className="grid gap-1">
              {all.map((news) => (
                <Line key={news.id} news={news} isNew={marked.includes(news.id)} />
              ))}
            </ul>
          ) : (
            <p className="px-3 pb-3 text-deep/75">
              {isError ? t("Your notifications could not be loaded.") : t("Nothing yet. Your tickets will appear here.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
