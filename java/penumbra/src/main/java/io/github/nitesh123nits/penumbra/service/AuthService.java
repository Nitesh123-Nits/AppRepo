package io.github.nitesh123nits.penumbra.service;

import io.github.nitesh123nits.penumbra.dto.AuthRequest;
import io.github.nitesh123nits.penumbra.dto.AuthResponse;

public interface AuthService {
    AuthResponse register(AuthRequest request);
    AuthResponse login(AuthRequest request);
}
