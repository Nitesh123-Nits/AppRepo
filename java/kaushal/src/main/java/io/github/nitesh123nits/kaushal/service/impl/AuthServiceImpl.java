package io.github.nitesh123nits.kaushal.service.impl;

import io.github.nitesh123nits.kaushal.config.AppProperties;
import io.github.nitesh123nits.kaushal.dto.AuthDto;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.model.Role;
import io.github.nitesh123nits.kaushal.model.UserAccount;
import io.github.nitesh123nits.kaushal.repository.UserRepository;
import io.github.nitesh123nits.kaushal.service.AuthService;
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
import java.util.Set;
import java.util.UUID;

@Service
public class AuthServiceImpl implements AuthService {
    /** Names that could be mistaken for the platform itself. */
    private static final Set<String> RESERVED = Set.of("kaushal", "admin", "administrator", "moderator", "official", "support", "system", "security", "staff", "root");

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
    public AuthDto.Session register(AuthDto.Register request) {
        if (RESERVED.contains(request.username())) throw new ApiException(HttpStatus.CONFLICT, "NAME_TAKEN", "This username is reserved");
        String name = request.displayName() == null || request.displayName().isBlank() ? request.username() : request.displayName().trim();
        return users.insert(request.username(), normalise(request.email()), hash(request.password()), name, Role.MEMBER).map(this::issueToken)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "ACCOUNT_EXISTS", "This email or username already has an account"));
    }

    @Override
    public AuthDto.Session login(AuthDto.Login request) {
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
    public AuthDto.Session changePassword(long userId, AuthDto.ChangePassword request) {
        UserAccount user = confirmed(userId, request.current());
        users.updatePassword(user.id(), hash(request.next()));
        return issueToken(users.findById(userId).orElseThrow());
    }

    @Override
    public void deleteAccount(long userId, String password) { users.delete(confirmed(userId, password).id()); }

    private UserAccount confirmed(long userId, String password) {
        UserAccount user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account"));
        guard.check(user.email());
        if (!passwords.matches(password, user.passwordHash())) {
            guard.failed(user.email());
            throw new ApiException(HttpStatus.FORBIDDEN, "BAD_PASSWORD", "The password is incorrect");
        }
        return user;
    }

    private String hash(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_TOO_LONG", "Use a password of at most 72 bytes");
        return passwords.encode(password);
    }

    private AuthDto.Session issueToken(UserAccount user) {
        Instant now = clock.instant();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer("kaushal").subject(Long.toString(user.id())).claim("cv", user.credentialsVersion())
                .issuedAt(now).expiresAt(now.plus(properties.jwt().ttl())).build();
        String token = jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthDto.Session(token, properties.jwt().ttl().toSeconds(), user.username(), user.displayName(), user.role());
    }

    private static String normalise(String email) { return email.trim().toLowerCase(Locale.ROOT); }
}
