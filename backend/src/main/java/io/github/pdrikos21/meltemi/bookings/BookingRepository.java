package io.github.pdrikos21.meltemi.bookings;

import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

interface BookingRepository extends MongoRepository<Booking, String> {

    Optional<Booking> findByCode(String code);

    Optional<Booking> findByCodeAndUserId(String code, String userId);

    boolean existsByHoldIdAndUserId(String holdId, String userId);
}
