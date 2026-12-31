package io.github.pdrikos21.meltemi.payments;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.inventory.HeldSeat;
import io.github.pdrikos21.meltemi.inventory.HeldSeats;
import io.github.pdrikos21.meltemi.web.ApiException;

/** Plays the role of a bank. It keeps the money aside first, and the booking takes it. */
@Service
public class PaymentService {

    private final MongoTemplate mongo;
    private final HeldSeats heldSeats;
    private final Clock clock;

    PaymentService(MongoTemplate mongo, HeldSeats heldSeats, Clock clock) {
        this.mongo = mongo;
        this.heldSeats = heldSeats;
        this.clock = clock;
    }

    /** The amount comes from the flights and never from the browser. */
    public Payment authorize(String userId, PaymentRequest request) {
        TestCard card = TestCard.withNumber(request.cardNumber())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "TEST_CARD_REQUIRED", "cardNumber"));
        List<HeldSeat> held = heldSeats.findAll(userId, request.holdIds())
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "HOLD_ENDED"));
        if (card.refusal() != null) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, card.refusal(), "cardNumber");
        }
        long amount = held.stream().mapToLong(HeldSeat::priceCents).sum();
        Instant firstEnd = held.stream().map(HeldSeat::expiresAt).min(Comparator.naturalOrder()).orElseThrow();
        return mongo.insert(new Payment("test_" + UUID.randomUUID(), userId, request.holdIds(), amount, 0,
                card.lastFour(), PaymentStatus.AUTHORIZED, firstEnd));
    }

    /**
     * Takes the money for a trip. Call it inside the transaction of its bookings.
     *
     * @return empty when the payment was used before, or belongs to other holds or another person
     */
    public Optional<Payment> capture(String userId, List<String> holdIds, String paymentId) {
        Query unused = unused(userId, paymentId)
                .addCriteria(Criteria.where("holdIds").size(holdIds.size()).all(holdIds));
        return Optional.ofNullable(mongo.findAndModify(unused, new Update().set("status", PaymentStatus.CAPTURED),
                FindAndModifyOptions.options().returnNew(true), Payment.class));
    }

    /** Gives the money back when the booking came too late. A payment that a booking took stays as it is. */
    public void voidUnused(String userId, String paymentId) {
        mongo.updateFirst(unused(userId, paymentId), new Update().set("status", PaymentStatus.VOIDED), Payment.class);
    }

    /** Gives back the price of a cancelled ticket. Call it inside the transaction of the cancellation. */
    public void refund(String paymentId, long cents) {
        Query captured = Query.query(Criteria.where("id").is(paymentId).and("status").is(PaymentStatus.CAPTURED));
        Payment payment = mongo.findAndModify(captured, new Update().inc("refundedCents", cents),
                FindAndModifyOptions.options().returnNew(true), Payment.class);
        if (payment == null || payment.refundedCents() > payment.amountCents()) {
            // Stops the whole cancellation, because a seat must not become free without a refund
            throw new IllegalStateException("Payment " + paymentId + " cannot be refunded");
        }
        if (payment.refundedCents() == payment.amountCents()) {
            mongo.updateFirst(captured, new Update().set("status", PaymentStatus.REFUNDED), Payment.class);
        }
    }

    /** Covers people who paid and then closed the browser. */
    @Scheduled(fixedDelayString = "PT1M")
    void voidForgotten() {
        mongo.updateMulti(Query.query(Criteria.where("status").is(PaymentStatus.AUTHORIZED)
                .and("holdEndsAt").lte(clock.instant())), new Update().set("status", PaymentStatus.VOIDED),
                Payment.class);
    }

    private static Query unused(String userId, String paymentId) {
        return Query.query(Criteria.where("id").is(paymentId).and("userId").is(userId)
                .and("status").is(PaymentStatus.AUTHORIZED));
    }
}
