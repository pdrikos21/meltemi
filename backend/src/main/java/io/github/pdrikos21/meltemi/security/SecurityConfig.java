package io.github.pdrikos21.meltemi.security;

import java.io.IOException;

import jakarta.servlet.http.HttpServletResponse;

import org.mongodb.spring.session.config.annotation.web.http.EnableMongoHttpSession;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.DefaultCookieSerializer;

/**
 * Decides who may call what.
 *
 * <p>Sessions live in MongoDB, so every API instance knows who is signed in.
 */
@Configuration
@EnableMongoHttpSession
class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        http
                // Protects the session cookie from forms on other sites; the web app sends the token back in a header
                .csrf(csrf -> csrf.spa())
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers(HttpMethod.GET, "/api/v1/status", "/actuator/health/**",
                                // Only numbers. Nginx does not forward it, so Prometheus reads it inside of Docker
                                "/actuator/prometheus",
                                "/api/v1/airports", "/api/v1/world",
                                // The same that everybody can read on the walls of an airport
                                "/api/v1/airports/*/departures", "/api/v1/airports/*/arrivals",
                                "/api/v1/flights/airborne", "/api/v1/flights/*/status",
                                // Whoever holds the ticket shows its long random token
                                "/api/v1/boarding/*").permitAll()
                        // A demonstration for everybody, see SimulationController
                        .requestMatchers("/api/v1/simulation").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login",
                                "/api/v1/accounts/reactivate").permitAll()
                        .requestMatchers("/error").permitAll()
                        // Also open to people who still have to change a temporary password
                        .requestMatchers("/api/v1/auth/**").authenticated()
                        .requestMatchers("/api/v1/accounts/me/**").hasRole("PASSENGER")
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/flights/*/holds").hasRole("PASSENGER")
                        .requestMatchers("/api/v1/holds/**", "/api/v1/payments/**", "/api/v1/bookings/**",
                                "/api/v1/notifications/**")
                        .hasRole("PASSENGER")
                        .anyRequest().hasAnyRole("PASSENGER", "ADMIN"))
                // Answers with a status instead of remembering the request and redirecting to a login page
                .requestCache(cache -> cache.disable())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, e) ->
                                writeError(response, HttpStatus.UNAUTHORIZED, "NOT_SIGNED_IN"))
                        .accessDeniedHandler((request, response, e) ->
                                writeError(response, HttpStatus.FORBIDDEN, "FORBIDDEN")))
                .logout(logout -> logout
                        .logoutUrl("/api/v1/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)));
        return http.build();
    }

    /** Own cookie name, because browsers share the cookies of localhost between all of its ports. */
    @Bean
    CookieSerializer sessionCookie() {
        DefaultCookieSerializer cookie = new DefaultCookieSerializer();
        cookie.setCookieName("MELTEMI_SESSION");
        cookie.setUseHttpOnlyCookie(true);
        cookie.setSameSite("Lax");
        return cookie;
    }

    private static void writeError(HttpServletResponse response, HttpStatus status, String code) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"code\":\"" + code + "\",\"fields\":[]}");
    }
}
