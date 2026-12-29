package io.github.pdrikos21.meltemi.accounts;

import java.io.Serializable;
import java.util.List;

import org.springframework.security.core.AuthenticatedPrincipal;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

/** The part of an account that every session remembers. It is saved in MongoDB, so it stays small. */
public record SignedInUser(String id, Role role, boolean mustChangePassword)
        implements AuthenticatedPrincipal, Serializable {

    static SignedInUser of(UserAccount account) {
        return new SignedInUser(account.id(), account.role(), account.mustChangePassword());
    }

    /** Spring Session finds all the sessions of a person by this name. */
    @Override
    public String getName() {
        return id;
    }

    /** A temporary password gives no role at all, so the only thing left to do is to change it. */
    List<GrantedAuthority> authorities() {
        String authority = mustChangePassword ? "PASSWORD_CHANGE_REQUIRED" : "ROLE_" + role;
        return List.of(new SimpleGrantedAuthority(authority));
    }
}
