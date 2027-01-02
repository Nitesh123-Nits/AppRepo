package io.github.nitesh123nits.kaushal.controller;

import io.github.nitesh123nits.kaushal.dto.AdminDto;
import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.PageResponse;
import io.github.nitesh123nits.kaushal.dto.ProfileDto;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;
import io.github.nitesh123nits.kaushal.service.AdminService;
import io.github.nitesh123nits.kaushal.service.FeedbackService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** For administrators only (see SecurityConfig). Names come as parameters where they can contain a slash. */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AdminService admin;
    private final FeedbackService feedback;

    public AdminController(AdminService admin, FeedbackService feedback) {
        this.admin = admin;
        this.feedback = feedback;
    }

    @GetMapping("/analytics")
    AdminDto.Analytics analytics() { return admin.analytics(); }

    @GetMapping("/audit")
    List<AdminDto.AuditEntry> audit(@RequestParam(defaultValue = "9223372036854775807") long before) { return admin.audit(before); }

    /** Includes hidden skills. */
    @GetMapping("/skills")
    PageResponse<SkillSummary> skills(@RequestParam(defaultValue = "") @Size(max = 200) String q, @RequestParam(defaultValue = "") String trust, @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return admin.skills(new SkillQuery(q, "", "", "", "", "", trust, null, "", "updated", page, 50));
    }

    @PostMapping("/skills")
    @ResponseStatus(HttpStatus.CREATED)
    void publish(Authentication who, @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AdminDto.Publish request) { admin.publish(who.getName(), MeController.id(jwt), request); }

    @PutMapping("/skills/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void edit(Authentication who, @PathVariable String slug, @Valid @RequestBody AdminDto.EditSkill request) { admin.editSkill(who.getName(), slug, request); }

    @DeleteMapping("/skills/{slug}/reviews/{username}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeReview(Authentication who, @PathVariable String slug, @PathVariable String username) { feedback.removeReview(who.getName(), slug, username); }

    @PutMapping("/categories")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveCategory(Authentication who, @Valid @RequestBody AdminDto.EditCategory request) { admin.saveCategory(who.getName(), request); }

    @DeleteMapping("/categories")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteCategory(Authentication who, @RequestParam String path) { admin.deleteCategory(who.getName(), path); }

    @PutMapping("/technologies")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveTechnology(Authentication who, @Valid @RequestBody AdminDto.EditTechnology request) { admin.saveTechnology(who.getName(), request); }

    @DeleteMapping("/technologies/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteTechnology(Authentication who, @PathVariable String slug) { admin.deleteTechnology(who.getName(), slug); }

    @PutMapping("/domains")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveDomain(Authentication who, @Valid @RequestBody AdminDto.EditDomain request) { admin.saveDomain(who.getName(), request); }

    @DeleteMapping("/domains/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteDomain(Authentication who, @PathVariable String slug) { admin.deleteDomain(who.getName(), slug); }

    @GetMapping("/tags")
    List<AdminDto.TagCount> tags() { return admin.tags(); }

    @PostMapping("/tags/rename")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void renameTag(Authentication who, @Valid @RequestBody AdminDto.RenameTag request) { admin.renameTag(who.getName(), request); }

    @DeleteMapping("/tags")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteTag(Authentication who, @RequestParam String slug) { admin.deleteTag(who.getName(), slug); }

    @PutMapping("/collections")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void saveCollection(Authentication who, @Valid @RequestBody CollectionDto request) { admin.saveCollection(who.getName(), request); }

    @DeleteMapping("/collections/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteCollection(Authentication who, @PathVariable String slug) { admin.deleteCollection(who.getName(), slug); }

    @GetMapping("/users")
    List<ProfileDto.UserRow> users(@RequestParam(defaultValue = "") @Size(max = 100) String q) { return admin.users(q); }

    @PutMapping("/users/{username}/role")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void role(Authentication who, @PathVariable String username, @Valid @RequestBody ProfileDto.ChangeRole request) { admin.changeRole(who.getName(), username, request.role()); }
}
