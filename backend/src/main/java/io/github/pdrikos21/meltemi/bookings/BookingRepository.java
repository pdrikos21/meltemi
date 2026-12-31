package io.github.pdrikos21.meltemi.bookings;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.repository.MongoRepository;

import io.github.pdrikos21.meltemi.flights.Airport;

interface BookingRepository extends MongoRepository<Booking, String> {

    Optional<Booking> findByCode(String code);

    Optional<Booking> findByBoardingToken(String boardingToken);

    Optional<Booking> findByCodeAndUserId(String code, String userId);

    /** The tickets of one payment, in the order in which people fly. */
    List<Booking> findByTripCodeOrderByDepartureAtAscIdAsc(String tripCode);

    List<Booking> findByFlightCodeAndStatus(String flightCode, BookingStatus status);

    boolean existsByHoldIdInAndUserId(List<String> holdIds, String userId);

    List<Booking> findByUserId(String userId, Sort sort);

    List<Booking> findByUserIdAndDestination(String userId, Airport destination, Sort sort);

    Optional<Booking> findFirstByUserIdOrderByPriceCentsDescBookedAtAscIdAsc(String userId);

    Optional<Booking> findFirstByUserIdOrderByPriceCentsAscBookedAtAscIdAsc(String userId);
}
