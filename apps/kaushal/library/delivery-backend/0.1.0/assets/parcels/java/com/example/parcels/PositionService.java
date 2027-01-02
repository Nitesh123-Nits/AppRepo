package com.example.parcels;

import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Keeps the newest position of each courier. Losing one is fine; going backwards is not. */
public class PositionService {

    private final JdbcClient jdbc;

    public PositionService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** @return false when we already have a newer one */
    @Transactional
    public boolean report(UUID courierId, double latitude, double longitude, Instant recordedAt) {
        return jdbc.sql("""
                        INSERT INTO courier_position AS current (courier_id, latitude, longitude, recorded_at)
                        VALUES (:courier, :lat, :lon, :at)
                        ON CONFLICT (courier_id) DO UPDATE
                        SET latitude = excluded.latitude, longitude = excluded.longitude, recorded_at = excluded.recorded_at
                        WHERE excluded.recorded_at > current.recorded_at""")
                .param("courier", courierId).param("lat", latitude).param("lon", longitude)
                .param("at", ParcelService.utc(recordedAt)).update() == 1;
    }
}
