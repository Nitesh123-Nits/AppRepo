package io.github.nitesh123nits.kaushal.controller;

import io.github.nitesh123nits.kaushal.config.AppProperties;
import io.github.nitesh123nits.kaushal.config.ClientAddress;
import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.FeedbackDto;
import io.github.nitesh123nits.kaushal.dto.PageResponse;
import io.github.nitesh123nits.kaushal.dto.ProfileDto;
import io.github.nitesh123nits.kaushal.dto.SkillDetails;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillStats;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;
import io.github.nitesh123nits.kaushal.dto.Taxonomy;
import io.github.nitesh123nits.kaushal.repository.TaxonomyRepository;
import io.github.nitesh123nits.kaushal.service.CatalogService;
import io.github.nitesh123nits.kaushal.service.FeedbackService;
import io.github.nitesh123nits.kaushal.service.ProfileService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
import java.util.Map;

/** Public reading and downloading, plus reviews and reports for members. */
@RestController
@RequestMapping("/api/v1")
public class CatalogController {
    private static final String ZIP = "application/zip";
    private static final String MARKDOWN = "text/markdown;charset=UTF-8";

    private final CatalogService catalog;
    private final FeedbackService feedback;
    private final ProfileService profiles;
    private final TaxonomyRepository taxonomy;
    private final boolean trustProxy;

    public CatalogController(CatalogService catalog, FeedbackService feedback, ProfileService profiles, TaxonomyRepository taxonomy, AppProperties properties) {
        this.catalog = catalog;
        this.feedback = feedback;
        this.profiles = profiles;
        this.taxonomy = taxonomy;
        this.trustProxy = properties.limits().trustProxy();
    }

    @GetMapping("/skills")
    PageResponse<SkillSummary> skills(@RequestParam(defaultValue = "") @Size(max = 200) String q, @RequestParam(defaultValue = "") String category, @RequestParam(defaultValue = "") String technology,
                                      @RequestParam(defaultValue = "") String domain, @RequestParam(defaultValue = "") String tag, @RequestParam(defaultValue = "") String level, @RequestParam(defaultValue = "") String trust,
                                      @RequestParam(required = false) Boolean securityFocused, @RequestParam(defaultValue = "") @Pattern(regexp = "|\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|1\\d|2[0-8])") String updatedSince,
                                      @RequestParam(defaultValue = "relevance") String sort, @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page, @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return catalog.search(new SkillQuery(q, category, technology, domain, tag, level, trust, securityFocused, updatedSince, sort, page, size));
    }

    @GetMapping("/skills/{slug}")
    SkillDetails skill(@PathVariable String slug, @RequestParam(required = false) String version) { return catalog.details(slug, version); }

    /** The plain SKILL.md, for agents and scripts. */
    @GetMapping(value = "/skills/{slug}/raw", produces = MARKDOWN)
    String raw(@PathVariable String slug, @RequestParam(required = false) String version) { return catalog.skillMarkdown(slug, version); }

    @GetMapping(value = "/skills/{slug}/package.zip", produces = ZIP)
    ResponseEntity<byte[]> zip(@PathVariable String slug, @RequestParam(required = false) String version, HttpServletRequest request) {
        byte[] body = catalog.zip(slug, version);
        String actual = version == null ? catalog.details(slug, null).skill().version() : version;
        feedback.downloaded(slug, actual, ClientAddress.of(request, trustProxy));
        return attachment(slug + "-" + actual + ".zip", body);
    }

    /** Several skills in one file: /api/v1/skills/bundle.zip?slugs=a,b,c */
    @GetMapping(value = "/skills/bundle.zip", produces = ZIP)
    ResponseEntity<byte[]> bundle(@RequestParam @Size(min = 1, max = 60) List<String> slugs) { return attachment("skills.zip", catalog.zipAll(slugs)); }

    @PostMapping("/skills/{slug}/downloads")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void downloaded(@PathVariable String slug, @Valid @RequestBody FeedbackDto.Download body, HttpServletRequest request) { feedback.downloaded(slug, body.version(), ClientAddress.of(request, trustProxy)); }

    @GetMapping("/skills/{slug}/reviews")
    List<FeedbackDto.Review> reviews(@PathVariable String slug) { return feedback.reviews(slug); }

    @PutMapping("/skills/{slug}/reviews")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void review(@AuthenticationPrincipal Jwt jwt, @PathVariable String slug, @Valid @RequestBody FeedbackDto.WriteReview review) { feedback.review(MeController.id(jwt), slug, review); }

    @DeleteMapping("/skills/{slug}/reviews")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteReview(Authentication who, @PathVariable String slug) { feedback.deleteReview(who.getName(), slug); }

    @PostMapping("/skills/{slug}/reports")
    @ResponseStatus(HttpStatus.CREATED)
    void report(@AuthenticationPrincipal Jwt jwt, @PathVariable String slug, @Valid @RequestBody FeedbackDto.WriteReport report) { feedback.report(MeController.id(jwt), slug, report); }

    @GetMapping("/collections")
    List<CollectionDto> collections() { return catalog.collections(); }

    @GetMapping(value = "/collections/{slug}/package.zip", produces = ZIP)
    ResponseEntity<byte[]> collection(@PathVariable String slug) { return attachment(slug + ".zip", catalog.collectionZip(slug)); }

    @GetMapping("/taxonomy")
    Taxonomy taxonomy() { return taxonomy.load(); }

    @GetMapping("/stats")
    Map<String, SkillStats> stats() { return feedback.stats(); }

    @GetMapping("/users/{username}")
    ProfileDto.PublicProfile user(@PathVariable String username) { return profiles.publicProfile(username); }

    private static ResponseEntity<byte[]> attachment(String name, byte[] body) {
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(name).build().toString()).body(body);
    }
}
