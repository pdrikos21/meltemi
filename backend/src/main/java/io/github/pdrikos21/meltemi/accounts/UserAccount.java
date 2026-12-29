package io.github.pdrikos21.meltemi.accounts;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A person who can sign in.
 *
 * @param username           null for administrators, who sign in with their email
 * @param passport           null for administrators
 * @param mustChangePassword true while the account still has the password that somebody else chose for it
 * @param reactivationHash   hash of the code that opens a deactivated account again, otherwise null
 */
@Document("users")
public record UserAccount(
        @Id String id,
        String email,
        String username,
        String fullName,
        String passport,
        String passwordHash,
        Role role,
        AccountStatus status,
        boolean mustChangePassword,
        Instant createdAt,
        String reactivationHash) {

    /** Leaves out the password hash and the personal details, so that they never end up in a log. */
    @Override
    public String toString() {
        return "UserAccount[id=" + id + ", role=" + role + ", status=" + status + "]";
    }
}
