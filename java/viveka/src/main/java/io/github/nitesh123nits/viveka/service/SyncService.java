package io.github.nitesh123nits.viveka.service;

import io.github.nitesh123nits.viveka.dto.SyncRequest;
import io.github.nitesh123nits.viveka.dto.SyncResponse;

public interface SyncService {
    /** Stores what the device sends and returns what it has not seen yet. Repeating a request changes nothing. */
    SyncResponse sync(long userId, SyncRequest request);
}
