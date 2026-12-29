package io.github.pdrikos21.meltemi.accounts;

import org.springframework.data.mongodb.repository.MongoRepository;

interface UserRepository extends MongoRepository<UserAccount, String> {

    boolean existsByRole(Role role);
}
