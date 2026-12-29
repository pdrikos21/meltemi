package io.github.pdrikos21.meltemi.accounts;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** The password again, because an open screen is not enough to close an account. */
record DeactivateRequest(@NotBlank @Size(max = 200) String password) {

    @Override
    public String toString() {
        return "DeactivateRequest[...]";
    }
}
