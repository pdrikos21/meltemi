package io.github.pdrikos21.meltemi.payments;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.accounts.SignedInUser;

/** The payment simulator. It is the only part of the API that ever sees a card number. */
@RestController
@RequestMapping("/api/v1/payments")
class PaymentController {

    private final PaymentService payments;

    PaymentController(PaymentService payments) {
        this.payments = payments;
    }

    record PaymentView(String paymentId, String cardLast4, long amountCents) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    PaymentView pay(@AuthenticationPrincipal SignedInUser user, @Valid @RequestBody PaymentRequest body) {
        Payment payment = payments.authorize(user.id(), body);
        return new PaymentView(payment.id(), payment.cardLast4(), payment.amountCents());
    }
}
