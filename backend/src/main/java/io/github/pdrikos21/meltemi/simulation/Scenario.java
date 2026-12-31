package io.github.pdrikos21.meltemi.simulation;

/** What somebody can start. The numbers are fixed, so nobody can ask for more than the server can take. */
enum Scenario {

    /** Two people press the last seat together. The winner confirms twice, cancels, and the other one gets the seat. */
    ONE_SEAT(2, 1),
    /** Enough seats for everybody, but everybody books at once. */
    THOUSAND_BOOKINGS(1_000, 5),
    /** A thousand people and one flight. */
    SOLD_OUT(1_000, 1),
    /** The bank stops answering, sometimes after it has already kept the money aside. */
    PAYMENT_OUTAGE(200, 1),
    /** Everybody who has a ticket cancels it at once, and presses the button twice. */
    AIRPORT_CLOSED(300, 2);

    private final int travellers;
    private final int flights;

    Scenario(int travellers, int flights) {
        this.travellers = travellers;
        this.flights = flights;
    }

    int travellers() {
        return travellers;
    }

    int flights() {
        return flights;
    }
}
