package io.github.pdrikos21.meltemi.payments;

/** AUTHORIZED keeps the money aside, CAPTURED takes it, VOIDED gives it back untouched. */
public enum PaymentStatus {
    AUTHORIZED, CAPTURED, VOIDED
}
