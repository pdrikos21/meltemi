package io.github.pdrikos21.meltemi.accounts;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** @param login email or username */
record LoginRequest(@NotBlank @Size(max = 254) String login, @NotBlank @Size(max = 200) String password) {

    @Override
    public String toString() {
        return "LoginRequest[...]";
    }
}
