package io.github.nitesh123nits.penumbra.config;

import io.github.nitesh123nits.penumbra.model.Role;
import io.github.nitesh123nits.penumbra.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/** Creates the first editor. An address that already has an account keeps its password and role. */
@Component
class EditorBootstrap implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(EditorBootstrap.class);
    private final AppProperties properties;
    private final UserRepository users;
    private final PasswordEncoder passwords;

    EditorBootstrap(AppProperties properties, UserRepository users, PasswordEncoder passwords) {
        this.properties = properties;
        this.users = users;
        this.passwords = passwords;
    }

    @Override
    public void run(ApplicationArguments args) {
        AppProperties.Editor editor = properties.editor();
        if (!editor.isConfigured()) return;
        if (editor.password().length() < 10) throw new IllegalStateException("EDITOR_PASSWORD must have at least 10 characters");
        boolean created = users.insert(editor.email().trim().toLowerCase(Locale.ROOT), passwords.encode(editor.password()), Role.EDITOR).isPresent();
        log.info(created ? "Editor account created" : "Editor address already has an account; left unchanged");
    }
}
