package io.github.pdrikos21.meltemi.accounts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;

import io.github.pdrikos21.meltemi.TestcontainersConfiguration;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "meltemi.admin.email=Boss@Meltemi.example",
        "meltemi.admin.password=only-for-this-test-1",
        "meltemi.demo.enabled=false" })
class AccountSetupTests {

    @Autowired
    private AccountSetup setup;

    @Autowired
    private UserRepository users;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void createsOneAdminWithAHashedTemporaryPassword() {
        // The application already ran the setup once when it started
        setup.createFirstAdmin();

        List<UserAccount> accounts = users.findAll();
        assertThat(accounts).hasSize(1);
        UserAccount admin = accounts.get(0);
        assertThat(admin.email()).isEqualTo("boss@meltemi.example");
        assertThat(admin.role()).isEqualTo(Role.ADMIN);
        assertThat(admin.mustChangePassword()).isTrue();
        assertThat(admin.passwordHash()).doesNotContain("only-for-this-test-1");
        assertThat(passwordEncoder.matches("only-for-this-test-1", admin.passwordHash())).isTrue();
        assertThat(admin.toString()).doesNotContain(admin.passwordHash());
    }

    @Test
    void theDatabaseRefusesASecondAccountWithTheSameEmail() {
        UserAccount copy = new UserAccount(null, "boss@meltemi.example", "somebody", "Somebody Else", "AB1234567", "hash", Role.PASSENGER,
                AccountStatus.ACTIVE, false, Instant.EPOCH, null);

        assertThatThrownBy(() -> users.insert(copy)).isInstanceOf(DuplicateKeyException.class);
    }
}
