package io.github.pdrikos21.meltemi.payments;

/** AUTHORIZED keeps the money aside, CAPTURED takes it, VOIDED lets it go untaken, REFUNDED gives it back. */
public enum PaymentStatus {
    AUTHORIZED, CAPTURED, VOIDED, REFUNDED
}
