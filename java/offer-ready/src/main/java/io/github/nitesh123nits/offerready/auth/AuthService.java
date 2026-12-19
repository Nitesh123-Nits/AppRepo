package io.github.nitesh123nits.offerready.auth;

import io.github.nitesh123nits.offerready.common.ApiException;
import io.github.nitesh123nits.offerready.config.AppProperties;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwtEncoder;
    private final AppProperties props;
    // Hash checked when the email is unknown, so login takes the same time either way (no user enumeration by timing).
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder passwords, JwtEncoder jwtEncoder, AppProperties props) {
        this.users = users;
        this.passwords = passwords;
        this.jwtEncoder = jwtEncoder;
        this.props = props;
        this.dummyHash = passwords.encode(java.util.UUID.randomUUID().toString());
    }

    @Transactional
    public AuthDtos.TokenResponse register(AuthDtos.RegisterRequest req) {
        String email = normalise(req.email());
        if (users.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists");
        }
        try {
            UserAccount saved = users.saveAndFlush(new UserAccount(email, passwords.encode(req.password()), req.displayName().trim()));
            return issue(saved);
        } catch (DataIntegrityViolationException race) {       // two concurrent sign-ups: the unique constraint decides
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists");
        }
    }

    @Transactional(readOnly = true)
    public AuthDtos.TokenResponse login(AuthDtos.LoginRequest req) {
        UserAccount user = users.findByEmail(normalise(req.email())).orElse(null);
        boolean ok = passwords.matches(req.password(), user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !ok) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", "Email or password is incorrect");
        }
        return issue(user);
    }

    @Transactional(readOnly = true)
    public AuthDtos.MeResponse me(long userId) {
        UserAccount u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        return new AuthDtos.MeResponse(u.getId(), u.getEmail(), u.getDisplayName());
    }

    private AuthDtos.TokenResponse issue(UserAccount user) {
        Instant now = Instant.now();
        Instant expires = now.plus(props.jwt().ttl());
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("offer-ready")
                .subject(String.valueOf(user.getId()))
                .issuedAt(now)
                .expiresAt(expires)
                .claim("email", user.getEmail())
                .build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthDtos.TokenResponse(token, "Bearer", props.jwt().ttl().toSeconds(), user.getEmail(), user.getDisplayName());
    }

    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
