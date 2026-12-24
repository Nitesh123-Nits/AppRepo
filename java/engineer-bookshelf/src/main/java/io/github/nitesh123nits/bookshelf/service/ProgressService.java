package io.github.nitesh123nits.bookshelf.service;

import io.github.nitesh123nits.bookshelf.dto.ProgressItem;

import java.util.List;

public interface ProgressService {
    List<ProgressItem> progress(long userId);
    /** Merges a device's changes, newest per chapter wins, and returns the complete merged state. */
    List<ProgressItem> sync(long userId, List<ProgressItem> items);
}
