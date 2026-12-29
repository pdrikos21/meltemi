package io.github.pdrikos21.meltemi.accounts;

import java.util.Locale;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record ReactivateRequest(@NotBlank @Size(max = 20) String passport, @NotBlank @Size(max = 40) String code) {

    /** Forgives spaces and capital letters, which people add when they copy a code by hand. */
    ReactivateRequest {
        passport = passport == null ? null : passport.trim().toUpperCase(Locale.ROOT);
        code = code == null ? null : code.replaceAll("\\s", "").toLowerCase(Locale.ROOT);
    }

    @Override
    public String toString() {
        return "ReactivateRequest[...]";
    }
}
