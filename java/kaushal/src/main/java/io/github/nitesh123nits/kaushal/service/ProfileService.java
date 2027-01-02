package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.ProfileDto;

public interface ProfileService {
    ProfileDto.PublicProfile publicProfile(String username);
    ProfileDto.Me me(long userId);
    ProfileDto.Me update(long userId, ProfileDto.Update request);
}
