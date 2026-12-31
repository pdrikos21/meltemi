package io.github.pdrikos21.meltemi.bookings;

import java.util.Locale;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The person who flies. It can be somebody else than the owner of the account. */
public record Passenger(
        @NotBlank @Size(max = 100) String fullName,
        @NotNull @Pattern(regexp = "[A-Z]{2}[0-9]{7}") String passport) {

    public Passenger {
        fullName = fullName == null ? null : fullName.trim();
        passport = passport == null ? null : passport.trim().toUpperCase(Locale.ROOT);
    }

    /** Keeps the passport out of the logs. */
    @Override
    public String toString() {
        return "Passenger[fullName=" + fullName + "]";
    }
}
