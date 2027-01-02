package io.github.nitesh123nits.kaushal.config;

import io.github.nitesh123nits.kaushal.model.Role;
import io.github.nitesh123nits.kaushal.model.UserAccount;
import io.github.nitesh123nits.kaushal.repository.UserRepository;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Arrays;

/**
 * Reads the role from the database on each request, so that a removed role, a deleted account or a new password
 * takes effect at once and not when the token ends. The cost is one lookup by primary key.
 */
@Component
public class AccountAuthenticationConverter implements Converter<Jwt, AbstractAuthenticationToken> {
    private final UserRepository users;

    public AccountAuthenticationConverter(UserRepository users) { this.users = users; }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        UserAccount user = users.findById(Long.parseLong(jwt.getSubject()))
                .filter(u -> u.credentialsVersion().equals(jwt.getClaimAsString("cv")))
                .orElseThrow(() -> new InvalidBearerTokenException("Sign in again"));
        // A role includes the ones below it.
        var authorities = Arrays.stream(Role.values()).filter(r -> r.compareTo(user.role()) <= 0)
                .map(r -> new SimpleGrantedAuthority("ROLE_" + r.name())).toList();
        return new JwtAuthenticationToken(jwt, authorities, user.username());
    }
}
