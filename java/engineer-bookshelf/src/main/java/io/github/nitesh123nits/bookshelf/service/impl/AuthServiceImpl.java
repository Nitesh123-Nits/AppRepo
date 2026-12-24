package io.github.nitesh123nits.bookshelf.service.impl;

import io.github.nitesh123nits.bookshelf.config.AppProperties;
import io.github.nitesh123nits.bookshelf.dto.AuthRequest;
import io.github.nitesh123nits.bookshelf.dto.AuthResponse;
import io.github.nitesh123nits.bookshelf.exception.ApiException;
import io.github.nitesh123nits.bookshelf.model.UserAccount;
import io.github.nitesh123nits.bookshelf.repository.UserRepository;
import io.github.nitesh123nits.bookshelf.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthServiceImpl implements AuthService {
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwt;
    private final AppProperties properties;
    private final Clock clock;
    /** Compared when the email is unknown, so that both cases take the same time and reveal nothing. */
    private final String dummyHash;

    public AuthServiceImpl(UserRepository users, PasswordEncoder passwords, JwtEncoder jwt, AppProperties properties, Clock clock) {
        this.users = users;
        this.passwords = passwords;
        this.jwt = jwt;
        this.properties = properties;
        this.clock = clock;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @Override
    public AuthResponse register(AuthRequest request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_TOO_LONG", "Use a password of at most 72 bytes");
        return users.insert(normalise(request.email()), passwords.encode(request.password()))
                .map(this::issueToken)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists"));
    }

    @Override
    public AuthResponse login(AuthRequest request) {
        UserAccount user = users.findByEmail(normalise(request.email())).orElse(null);
        boolean matches = passwords.matches(request.password(), user == null ? dummyHash : user.passwordHash());
        if (user == null || !matches)
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", "Email or password is incorrect");
        return issueToken(user);
    }

    private AuthResponse issueToken(UserAccount user) {
        Instant now = clock.instant();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("engineer-bookshelf").subject(Long.toString(user.id()))
                .issuedAt(now).expiresAt(now.plus(properties.jwt().ttl())).build();
        String token = jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthResponse(token, "Bearer", properties.jwt().ttl().toSeconds(), user.email());
    }

    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
