package io.github.pdrikos21.meltemi.bookings;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.github.pdrikos21.meltemi.inventory.HeldSeats;

/** Confirms all the holds of one payment together, and says who flies on each seat. */
public record BookingRequest(@NotNull String paymentId,
        @NotEmpty @Size(max = HeldSeats.MOST_AT_ONCE) List<@NotNull @Valid Ticket> tickets) {

    public record Ticket(@NotNull String holdId, @NotNull @Valid Passenger passenger) {
    }

    List<String> holdIds() {
        return tickets.stream().map(Ticket::holdId).toList();
    }
}
