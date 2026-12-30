package io.github.pdrikos21.meltemi.payments;

import jakarta.validation.constraints.NotNull;

/** Input of the payment form. The service checks the number by itself, because it must not reach an error report. */
record PaymentRequest(@NotNull String holdId, @NotNull String cardNumber) {

    PaymentRequest {
        cardNumber = cardNumber == null ? null : cardNumber.replace(" ", "");
    }

    /** Keeps the card number out of the logs. */
    @Override
    public String toString() {
        return "PaymentRequest[holdId=" + holdId + "]";
    }
}
