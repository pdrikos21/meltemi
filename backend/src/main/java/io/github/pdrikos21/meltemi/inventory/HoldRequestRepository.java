package io.github.pdrikos21.meltemi.inventory;

import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

interface HoldRequestRepository extends MongoRepository<HoldRequest, String> {

    Optional<HoldRequest> findByRequestKey(String requestKey);
}
