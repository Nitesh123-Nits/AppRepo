package io.github.nitesh123nits.kaushal.config;

import io.github.nitesh123nits.kaushal.model.Role;
import io.github.nitesh123nits.kaushal.repository.UserRepository;
import io.github.nitesh123nits.kaushal.service.LibrarySeeder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/** Creates the first administrator and brings in new versions of the official library. Both can run again safely. */
@Component
class Startup implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(Startup.class);
    private final AppProperties properties;
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final LibrarySeeder seeder;

    Startup(AppProperties properties, UserRepository users, PasswordEncoder passwords, LibrarySeeder seeder) {
        this.properties = properties;
        this.users = users;
        this.passwords = passwords;
        this.seeder = seeder;
    }

    @Override
    public void run(ApplicationArguments args) {
        log.info("Official library: {} new versions", seeder.seed());
        AppProperties.Admin admin = properties.admin();
        if (!admin.isConfigured()) return;
        if (admin.password().length() < 10) throw new IllegalStateException("ADMIN_PASSWORD must have at least 10 characters");
        boolean created = users.insert("admin", admin.email().trim().toLowerCase(Locale.ROOT), passwords.encode(admin.password()), "Administrator", Role.ADMIN).isPresent();
        log.info(created ? "Administrator created" : "Administrator already exists; left unchanged");
    }
}
