package io.github.pdrikos21.meltemi.accounts;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A person who can sign in.
 *
 * @param mustChangePassword true while the account still has the password that somebody else chose for it
 */
@Document("users")
public record UserAccount(
        @Id String id,
        String email,
        String fullName,
        String passwordHash,
        Role role,
        AccountStatus status,
        boolean mustChangePassword,
        Instant createdAt) {

    /** Leaves out the password hash and the personal details, so that they never end up in a log. */
    @Override
    public String toString() {
        return "UserAccount[id=" + id + ", role=" + role + ", status=" + status + "]";
    }
}
