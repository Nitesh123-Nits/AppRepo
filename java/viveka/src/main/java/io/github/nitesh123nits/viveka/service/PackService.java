package io.github.nitesh123nits.viveka.service;

import io.github.nitesh123nits.viveka.dto.PackRequest;
import io.github.nitesh123nits.viveka.dto.PackResponse;
import io.github.nitesh123nits.viveka.dto.PackSummary;

import java.util.List;

public interface PackService {
    List<PackSummary> published();
    List<PackSummary> all();
    PackResponse published(String id);
    int save(String id, PackRequest request, long editorId);
    void delete(String id);
}
