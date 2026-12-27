CREATE TABLE app_user (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         TEXT        NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL,
    role          TEXT        NOT NULL DEFAULT 'READER' CHECK (role IN ('READER', 'EDITOR')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_library (
    user_id    BIGINT      PRIMARY KEY REFERENCES app_user (id) ON DELETE CASCADE,
    data       JSONB       NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE topic_view (
    slug    TEXT   NOT NULL,
    user_id BIGINT NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    day     DATE   NOT NULL,
    PRIMARY KEY (day, slug, user_id)
);

CREATE TABLE article (
    slug       TEXT        PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]{1,80}$'),
    title      TEXT        NOT NULL,
    source     TEXT        NOT NULL,
    status     TEXT        NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED')),
    version    INT         NOT NULL DEFAULT 1,
    updated_by BIGINT      REFERENCES app_user (id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
