package io.github.pdrikos21.meltemi.payments;

import java.time.Instant;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A simulated payment for one or more holds. No money moves.
 *
 * @param refundedCents grows with every ticket that is cancelled, until it reaches the amount
 * @param cardLast4     the only digits of the card that we ever keep
 * @param holdEndsAt    when the first of the holds ends. After it nobody can use the payment any more
 */
@Document("payments")
public record Payment(@Id String id, String userId, List<String> holdIds, long amountCents, long refundedCents,
        String cardLast4, PaymentStatus status, Instant holdEndsAt) {
}
