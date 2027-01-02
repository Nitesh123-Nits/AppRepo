package io.github.nitesh123nits.viveka.controller;

import io.github.nitesh123nits.viveka.dto.DeleteAccountRequest;
import io.github.nitesh123nits.viveka.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AccountController {
    private final AuthService auth;

    public AccountController(AuthService auth) { this.auth = auth; }

    /** Removes the account and everything stored with it. Asks for the password again, since this cannot be undone. */
    @DeleteMapping("/api/account")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteAccountRequest request) { auth.deleteAccount(Long.parseLong(jwt.getSubject()), request.password()); }
}
