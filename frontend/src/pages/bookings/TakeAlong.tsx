import { useMutation } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { useCity } from "../../airports";
import type { Booking } from "../../api";
import { Button } from "../../components/Button";
import { FormMessage } from "../../components/FormMessage";
import { t } from "../../language";

/** Two ways to take tickets along. The PDF has one page for each of them. */
export function TakeAlong({ tickets }: { tickets: Booking[] }) {
  const city = useCity();
  const download = useMutation({
    // The code that writes PDF files is large, so it arrives with the first click
    mutationFn: async () => (await import("./ticketPdf")).downloadTickets(tickets, city),
  });
  return (
    <>
      <Button onClick={() => download.mutate()} disabled={download.isPending}>
        <Download className="size-5" aria-hidden="true" />
        {download.isPending ? t("Preparing...") : t("Download PDF")}
      </Button>
      <Button secondary onClick={() => window.print()}>
        <Printer className="size-5" aria-hidden="true" />
        {t("Print")}
      </Button>
      {download.isError && (
        <div className="basis-full">
          <FormMessage>{t("The PDF could not be made. Try again, or print the page.")}</FormMessage>
        </div>
      )}
    </>
  );
}
