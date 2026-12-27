package io.github.nitesh123nits.penumbra.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.penumbra.exception.ApiException;
import io.github.nitesh123nits.penumbra.repository.LibraryRepository;
import io.github.nitesh123nits.penumbra.service.LibraryService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class LibraryServiceImpl implements LibraryService {
    static final int MAX_CHARS = 400_000;
    private final LibraryRepository libraries;
    private final ObjectMapper json;

    public LibraryServiceImpl(LibraryRepository libraries, ObjectMapper json) {
        this.libraries = libraries;
        this.json = json;
    }

    @Override
    public JsonNode load(long userId) { return libraries.find(userId).map(this::parse).orElse(null); }

    @Override
    public void save(long userId, JsonNode library) {
        if (!library.isObject()) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_LIBRARY", "The library must be a JSON object");
        String text = library.toString();
        if (text.length() > MAX_CHARS) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "LIBRARY_TOO_LARGE", "This library is too large to sync");
        libraries.save(userId, text);
    }

    private JsonNode parse(String text) {
        try {
            return json.readTree(text);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored library is not valid JSON", e);
        }
    }
}
