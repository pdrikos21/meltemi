package io.github.pdrikos21.meltemi.payments;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A simulated payment for one hold. No money moves.
 *
 * @param cardLast4  the only digits of the card that we ever keep
 * @param holdEndsAt after this moment nobody can use the payment any more
 */
@Document("payments")
public record Payment(@Id String id, String userId, String holdId, long amountCents, String cardLast4,
        PaymentStatus status, Instant holdEndsAt) {
}
