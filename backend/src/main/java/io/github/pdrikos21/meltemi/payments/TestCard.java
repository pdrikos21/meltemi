package io.github.pdrikos21.meltemi.payments;

import java.util.Arrays;
import java.util.Optional;

/** The only cards that the simulator knows. Their numbers are public and belong to nobody. */
enum TestCard {

    ACCEPTED("4242424242424242", null),
    DECLINED("4000000000000002", "CARD_DECLINED"),
    EMPTY("4000000000009995", "INSUFFICIENT_FUNDS");

    private final String number;
    private final String refusal;

    TestCard(String number, String refusal) {
        this.number = number;
        this.refusal = refusal;
    }

    static Optional<TestCard> withNumber(String number) {
        return Arrays.stream(values()).filter(card -> card.number.equals(number)).findFirst();
    }

    /** Why the bank says no, or null when it says yes. */
    String refusal() {
        return refusal;
    }

    String lastFour() {
        return number.substring(number.length() - 4);
    }
}
