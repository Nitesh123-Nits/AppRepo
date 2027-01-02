package io.github.nitesh123nits.kaushal.service.impl;

import io.github.nitesh123nits.kaushal.dto.ProfileDto;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.model.UserAccount;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.repository.UserRepository;
import io.github.nitesh123nits.kaushal.service.ProfileService;
import org.springframework.stereotype.Service;

@Service
public class ProfileServiceImpl implements ProfileService {
    private final UserRepository users;
    private final SkillRepository skills;

    public ProfileServiceImpl(UserRepository users, SkillRepository skills) {
        this.users = users;
        this.skills = skills;
    }

    @Override
    public ProfileDto.PublicProfile publicProfile(String username) {
        UserAccount u = users.findByUsername(username).orElseThrow(() -> ApiException.notFound("Contributor"));
        return new ProfileDto.PublicProfile(u.username(), u.displayName(), u.bio(), u.website(), u.createdAt().toLocalDate().toString(), skills.publishedBy(u.id()));
    }

    @Override
    public ProfileDto.Me me(long userId) {
        UserAccount u = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account"));
        return new ProfileDto.Me(u.username(), u.email(), u.displayName(), u.bio(), u.website(), u.role(), u.createdAt().toLocalDate().toString());
    }

    @Override
    public ProfileDto.Me update(long userId, ProfileDto.Update r) {
        users.updateProfile(userId, r.displayName().trim(), r.bio().trim(), r.website());
        return me(userId);
    }
}
