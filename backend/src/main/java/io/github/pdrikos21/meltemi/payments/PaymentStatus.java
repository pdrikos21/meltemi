package io.github.pdrikos21.meltemi.payments;

/** AUTHORIZED keeps the money aside, CAPTURED takes it, VOIDED lets it go untaken, REFUNDED gave all of it back. */
public enum PaymentStatus {
    AUTHORIZED, CAPTURED, VOIDED, REFUNDED
}
