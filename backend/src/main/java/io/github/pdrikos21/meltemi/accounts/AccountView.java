package io.github.pdrikos21.meltemi.accounts;

/** What a signed-in person sees about the own account. Never the passport or the password hash. */
public record AccountView(String email, String username, String fullName, Role role, boolean mustChangePassword) {

    static AccountView of(UserAccount account) {
        return new AccountView(account.email(), account.username(), account.fullName(), account.role(),
                account.mustChangePassword());
    }
}
