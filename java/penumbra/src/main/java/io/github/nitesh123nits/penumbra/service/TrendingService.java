package io.github.nitesh123nits.penumbra.service;

import io.github.nitesh123nits.penumbra.dto.TrendingTopic;

import java.util.List;

public interface TrendingService {
    void viewed(String slug, long userId);
    List<TrendingTopic> thisWeek();
}
