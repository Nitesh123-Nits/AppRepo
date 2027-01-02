package io.github.nitesh123nits.viveka.service;

import io.github.nitesh123nits.viveka.dto.AuthRequest;
import io.github.nitesh123nits.viveka.dto.AuthResponse;

public interface AuthService {
    AuthResponse register(AuthRequest request);
    AuthResponse login(AuthRequest request);
    void deleteAccount(long userId, String password);
}
