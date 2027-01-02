package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.AuthDto;

public interface AuthService {
    AuthDto.Session register(AuthDto.Register request);
    AuthDto.Session login(AuthDto.Login request);
    /** Ends every older session and returns a new one. */
    AuthDto.Session changePassword(long userId, AuthDto.ChangePassword request);
    void deleteAccount(long userId, String password);
}
