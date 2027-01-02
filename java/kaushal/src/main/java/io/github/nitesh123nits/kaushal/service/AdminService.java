package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.AdminDto;
import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.PageResponse;
import io.github.nitesh123nits.kaushal.dto.ProfileDto;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;
import io.github.nitesh123nits.kaushal.model.Role;

import java.util.List;

/** Every change writes an audit record in the same transaction. {@code actor} is the administrator's username. */
public interface AdminService {
    AdminDto.Analytics analytics();
    List<AdminDto.AuditEntry> audit(long before);
    PageResponse<SkillSummary> skills(SkillQuery query);
    void publish(String actor, long actorId, AdminDto.Publish request);
    void editSkill(String actor, String slug, AdminDto.EditSkill request);
    void saveCategory(String actor, AdminDto.EditCategory request);
    void deleteCategory(String actor, String path);
    void saveTechnology(String actor, AdminDto.EditTechnology request);
    void deleteTechnology(String actor, String slug);
    void saveDomain(String actor, AdminDto.EditDomain request);
    void deleteDomain(String actor, String slug);
    List<AdminDto.TagCount> tags();
    void renameTag(String actor, AdminDto.RenameTag request);
    void deleteTag(String actor, String slug);
    void saveCollection(String actor, CollectionDto request);
    void deleteCollection(String actor, String slug);
    List<ProfileDto.UserRow> users(String text);
    void changeRole(String actor, String username, Role role);
}
