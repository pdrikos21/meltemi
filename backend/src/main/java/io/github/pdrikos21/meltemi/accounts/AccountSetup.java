package io.github.pdrikos21.meltemi.accounts;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Prepares the users collection and the first administrator every time the application starts. */
@Component
class AccountSetup implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AccountSetup.class);

    private final MongoTemplate mongo;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final String adminEmail;
    private final String adminPassword;

    AccountSetup(MongoTemplate mongo, UserRepository users, PasswordEncoder passwordEncoder, Clock clock,
            @Value("${meltemi.admin.email}") String adminEmail,
            @Value("${meltemi.admin.password}") String adminPassword) {
        this.mongo = mongo;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        // The database itself refuses a second account with the same email, even for simultaneous requests
        mongo.indexOps(UserAccount.class)
                .createIndex(new Index().on("email", Sort.Direction.ASC).unique().named("email_unique"));
        createFirstAdmin();
    }

    void createFirstAdmin() {
        if (users.existsByRole(Role.ADMIN)) {
            return;
        }
        if (adminPassword.isBlank()) {
            log.warn("There is no administrator yet. Set MELTEMI_ADMIN_PASSWORD and start again to create one.");
            return;
        }
        UserAccount admin = new UserAccount(null, adminEmail.trim().toLowerCase(Locale.ROOT), "Meltemi Admin",
                passwordEncoder.encode(adminPassword), Role.ADMIN, AccountStatus.ACTIVE, true, Instant.now(clock));
        try {
            users.insert(admin);
            log.info("Created the first administrator");
        } catch (DuplicateKeyException e) {
            log.info("The email of the first administrator is already in use, so nothing was created");
        }
    }
}
