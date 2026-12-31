package io.github.pdrikos21.meltemi.bookings;

/** One line of the list that the gate works with. It has no passport, because nobody needs it there. */
record ExpectedPassenger(String seat, String passenger, boolean checkedIn, boolean boarded) {

    static ExpectedPassenger of(Booking booking) {
        return new ExpectedPassenger(booking.seat(), booking.passenger().fullName(), booking.checkedInAt() != null,
                booking.boardedAt() != null);
    }
}
