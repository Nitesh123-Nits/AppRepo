package io.github.nitesh123nits.kaushal.dto;

import java.util.List;

public record SkillDetails(SkillSummary skill, List<VersionInfo> versions, List<SkillDraft.PackageFile> files) {
    public record VersionInfo(String version, String date, List<String> changes) {}
}
