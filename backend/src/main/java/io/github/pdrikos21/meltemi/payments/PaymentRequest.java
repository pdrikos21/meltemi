package io.github.pdrikos21.meltemi.payments;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.github.pdrikos21.meltemi.inventory.HeldSeats;

/** Input of the payment form. The service checks the number by itself, because it must not reach an error report. */
public record PaymentRequest(@NotEmpty @Size(max = HeldSeats.MOST_AT_ONCE) List<@NotNull String> holdIds,
        @NotNull String cardNumber) {

    public PaymentRequest {
        cardNumber = cardNumber == null ? null : cardNumber.replace(" ", "");
    }

    /** Keeps the card number out of the logs. */
    @Override
    public String toString() {
        return "PaymentRequest[holdIds=" + holdIds + "]";
    }
}
