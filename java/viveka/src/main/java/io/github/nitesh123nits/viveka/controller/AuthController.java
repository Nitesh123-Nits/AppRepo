package io.github.nitesh123nits.viveka.controller;

import io.github.nitesh123nits.viveka.dto.AuthRequest;
import io.github.nitesh123nits.viveka.dto.AuthResponse;
import io.github.nitesh123nits.viveka.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;

    public AuthController(AuthService auth) { this.auth = auth; }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AuthResponse register(@Valid @RequestBody AuthRequest request) { return auth.register(request); }

    @PostMapping("/login")
    AuthResponse login(@Valid @RequestBody AuthRequest request) { return auth.login(request); }
}
