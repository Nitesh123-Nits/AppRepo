package io.github.nitesh123nits.kaushal.controller;

import io.github.nitesh123nits.kaushal.dto.AuthDto;
import io.github.nitesh123nits.kaushal.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService auth;

    public AuthController(AuthService auth) { this.auth = auth; }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AuthDto.Session register(@Valid @RequestBody AuthDto.Register request) { return auth.register(request); }

    @PostMapping("/login")
    AuthDto.Session login(@Valid @RequestBody AuthDto.Login request) { return auth.login(request); }
}
