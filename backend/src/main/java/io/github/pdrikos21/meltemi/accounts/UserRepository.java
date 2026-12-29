package io.github.pdrikos21.meltemi.accounts;

import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

interface UserRepository extends MongoRepository<UserAccount, String> {

    boolean existsByRole(Role role);

    /** A username never contains @, so one text can match only one account. */
    Optional<UserAccount> findByEmailOrUsername(String email, String username);

    Optional<UserAccount> findByPassport(String passport);
}
