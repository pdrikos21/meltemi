package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface FlightRepository extends MongoRepository<Flight, String> {

    boolean existsByCode(String code);

    Optional<Flight> findByCode(String code);

    long countByArchivedAtIsNullAndDepartureAtAfter(Instant moment);
}
