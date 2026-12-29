package io.github.pdrikos21.meltemi.accounts;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Only administrators reach /admin, see SecurityConfig. */
@RestController
@RequestMapping("/api/v1/admin/users")
class AdminUserController {

    private final AccountService accounts;

    AdminUserController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    NewAdmin create(@Valid @RequestBody NewAdminRequest body) {
        return new NewAdmin(body.email(), accounts.createAdmin(body));
    }
}
