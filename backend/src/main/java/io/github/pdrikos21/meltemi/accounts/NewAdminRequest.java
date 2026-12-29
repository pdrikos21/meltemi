package io.github.pdrikos21.meltemi.accounts;

import java.util.Locale;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record NewAdminRequest(@NotBlank @Size(max = 100) String fullName, @NotBlank @Email @Size(max = 254) String email) {

    NewAdminRequest {
        fullName = fullName == null ? null : fullName.trim();
        email = email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
