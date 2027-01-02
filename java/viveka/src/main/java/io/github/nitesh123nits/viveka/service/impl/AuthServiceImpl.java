package io.github.nitesh123nits.viveka.service.impl;

import io.github.nitesh123nits.viveka.config.AppProperties;
import io.github.nitesh123nits.viveka.dto.AuthRequest;
import io.github.nitesh123nits.viveka.dto.AuthResponse;
import io.github.nitesh123nits.viveka.exception.ApiException;
import io.github.nitesh123nits.viveka.model.Role;
import io.github.nitesh123nits.viveka.model.UserAccount;
import io.github.nitesh123nits.viveka.repository.UserRepository;
import io.github.nitesh123nits.viveka.service.AuthService;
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
    private final LoginGuard guard;
    /** Compared when the email is unknown, so that both cases take the same time and reveal nothing. */
    private final String dummyHash;

    public AuthServiceImpl(UserRepository users, PasswordEncoder passwords, JwtEncoder jwt, AppProperties properties, Clock clock, LoginGuard guard) {
        this.users = users;
        this.passwords = passwords;
        this.jwt = jwt;
        this.properties = properties;
        this.clock = clock;
        this.guard = guard;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @Override
    public AuthResponse register(AuthRequest request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_TOO_LONG", "Use a password of at most 72 bytes");
        return users.insert(normalise(request.email()), passwords.encode(request.password()), Role.MEMBER)
                .map(this::issueToken)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists"));
    }

    @Override
    public AuthResponse login(AuthRequest request) {
        String email = normalise(request.email());
        guard.check(email);
        UserAccount user = users.findByEmail(email).orElse(null);
        boolean matches = passwords.matches(request.password(), user == null ? dummyHash : user.passwordHash());
        if (user == null || !matches) {
            guard.failed(email);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", "Email or password is incorrect");
        }
        guard.succeeded(email);
        return issueToken(user);
    }

    @Override
    public void deleteAccount(long userId, String password) {
        UserAccount user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "ACCOUNT_GONE", "This account no longer exists"));
        guard.check(user.email());
        if (!passwords.matches(password, user.passwordHash())) {
            guard.failed(user.email());
            throw new ApiException(HttpStatus.FORBIDDEN, "BAD_PASSWORD", "The password is incorrect");
        }
        users.delete(userId);
    }

    private AuthResponse issueToken(UserAccount user) {
        Instant now = clock.instant();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("viveka").claim("role", user.role().name()).subject(Long.toString(user.id()))
                .issuedAt(now).expiresAt(now.plus(properties.jwt().ttl())).build();
        String token = jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthResponse(token, properties.jwt().ttl().toSeconds(), user.email(), user.role());
    }

    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
