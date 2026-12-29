package io.github.pdrikos21.meltemi.accounts;

import java.util.Locale;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Input of the registration form. It has no role, so nobody can register as an administrator. */
record RegisterRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotNull @Pattern(regexp = "[a-z0-9._-]{3,30}") String username,
        @NotBlank @Size(max = 100) String fullName,
        @NotNull String password,
        @NotNull @Pattern(regexp = "[A-Z]{2}[0-9]{7}") String passport) {

    /** Uses one spelling for each value, so "Maria" and "maria" cannot become two accounts. */
    RegisterRequest {
        email = email == null ? null : email.trim().toLowerCase(Locale.ROOT);
        username = username == null ? null : username.trim().toLowerCase(Locale.ROOT);
        fullName = fullName == null ? null : fullName.trim();
        passport = passport == null ? null : passport.trim().toUpperCase(Locale.ROOT);
    }

    /** Keeps the password and the passport out of the logs. */
    @Override
    public String toString() {
        return "RegisterRequest[...]";
    }
}
