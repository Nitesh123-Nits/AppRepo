package io.github.nitesh123nits.bookshelf.service;

import io.github.nitesh123nits.bookshelf.dto.AuthRequest;
import io.github.nitesh123nits.bookshelf.dto.AuthResponse;

public interface AuthService {
    AuthResponse register(AuthRequest request);
    AuthResponse login(AuthRequest request);
}
