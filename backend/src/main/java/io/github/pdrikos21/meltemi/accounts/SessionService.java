package io.github.pdrikos21.meltemi.accounts;

import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;

/** Starts sessions and ends the ones that must not go on. */
@Service
class SessionService {

    private final FindByIndexNameSessionRepository<? extends Session> sessions;
    private final SecurityContextRepository contexts = new HttpSessionSecurityContextRepository();
    private final ChangeSessionIdAuthenticationStrategy newSessionId = new ChangeSessionIdAuthenticationStrategy();

    SessionService(FindByIndexNameSessionRepository<? extends Session> sessions) {
        this.sessions = sessions;
    }

    /** Remembers the person in the session, under a new id that nobody could know before the sign-in. */
    void start(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        newSessionId.onAuthentication(authentication, request, response);
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
    }

    /** After a password change every other device must sign in again. */
    void keepOnlyThisOne(UserAccount account, HttpServletRequest request, HttpServletResponse response) {
        endOthers(account.id(), request.getSession(false));
        SignedInUser user = SignedInUser.of(account);
        start(UsernamePasswordAuthenticationToken.authenticated(user, null, user.authorities()), request, response);
    }

    /** Signs the person out everywhere, also on this device. */
    void endAll(String accountId, HttpServletRequest request) {
        HttpSession current = request.getSession(false);
        endOthers(accountId, current);
        if (current != null) {
            current.invalidate();
        }
        SecurityContextHolder.clearContext();
    }

    private void endOthers(String accountId, HttpSession current) {
        for (String id : List.copyOf(sessions.findByPrincipalName(accountId).keySet())) {
            if (current == null || !id.equals(current.getId())) {
                sessions.deleteById(id);
            }
        }
    }
}
