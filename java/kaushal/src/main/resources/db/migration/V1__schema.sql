CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- People ------------------------------------------------------------------------------------------------------------
CREATE TABLE role (name TEXT PRIMARY KEY);
INSERT INTO role VALUES ('MEMBER'), ('MODERATOR'), ('ADMIN');

CREATE TABLE app_user (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username      TEXT        NOT NULL CHECK (username ~ '^[a-z0-9][a-z0-9-]{2,29}$'),
    email         TEXT        NOT NULL,
    password_hash TEXT        NOT NULL,
    display_name  TEXT        NOT NULL,
    bio           TEXT        NOT NULL DEFAULT '',
    website       TEXT        NOT NULL DEFAULT '',
    role          TEXT        NOT NULL DEFAULT 'MEMBER' REFERENCES role,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT app_user_username_unique UNIQUE (username),
    CONSTRAINT app_user_email_unique UNIQUE (email)
);

-- Taxonomy: rows, so new categories need no release -------------------------------------------------------------------
CREATE TABLE category (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    parent_id   BIGINT REFERENCES category ON DELETE RESTRICT,
    path        TEXT   NOT NULL UNIQUE,          -- 'backend' or 'backend/api'
    name        TEXT   NOT NULL,
    description TEXT   NOT NULL DEFAULT '',
    position    INT    NOT NULL DEFAULT 0
);
CREATE INDEX category_parent_idx ON category (parent_id);
CREATE TABLE technology (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug    TEXT   NOT NULL UNIQUE,
    name    TEXT   NOT NULL,
    kind    TEXT   NOT NULL,
    aliases TEXT[] NOT NULL DEFAULT '{}'
);
CREATE TABLE domain (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug        TEXT   NOT NULL UNIQUE,
    name        TEXT   NOT NULL,
    description TEXT   NOT NULL DEFAULT '',
    aliases     TEXT[] NOT NULL DEFAULT '{}'
);
CREATE TABLE tag (
    id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug TEXT   NOT NULL UNIQUE
);

-- Skills: metadata, versions and content are separate, so each can change on its own -----------------------------------
CREATE TABLE skill (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug             TEXT        NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 64),
    title            TEXT        NOT NULL,
    summary          TEXT        NOT NULL,
    description      TEXT        NOT NULL DEFAULT '',
    level            TEXT        NOT NULL CHECK (level IN ('beginner', 'intermediate', 'advanced')),
    trust            TEXT        NOT NULL CHECK (trust IN ('official', 'reviewed', 'community')),
    status           TEXT        NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('PUBLISHED', 'HIDDEN')),
    format           TEXT        NOT NULL DEFAULT 'standard' CHECK (format IN ('standard', 'domain-pack')),
    license          TEXT        NOT NULL DEFAULT 'MIT',
    owner_id         BIGINT      REFERENCES app_user ON DELETE SET NULL,   -- null: maintained with the repository
    security_focused BOOLEAN     NOT NULL DEFAULT false,
    editors_pick     BOOLEAN     NOT NULL DEFAULT false,
    current_version  BIGINT,
    search           TSVECTOR    NOT NULL DEFAULT ''::tsvector,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX skill_search_idx ON skill USING gin (search);
CREATE INDEX skill_title_trgm_idx ON skill USING gin (title gin_trgm_ops);
CREATE INDEX skill_owner_idx ON skill (owner_id);
CREATE INDEX skill_updated_idx ON skill (updated_at DESC, id DESC) WHERE status = 'PUBLISHED';

CREATE TABLE skill_version (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    skill_id     BIGINT      NOT NULL REFERENCES skill ON DELETE CASCADE,
    version      TEXT        NOT NULL,
    sort_key     INT[]       NOT NULL,            -- {1,10,0} sorts after {1,9,0}
    changelog    TEXT        NOT NULL,
    published_by BIGINT      REFERENCES app_user ON DELETE SET NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (skill_id, version)
);
ALTER TABLE skill ADD CONSTRAINT skill_current_version_fk FOREIGN KEY (current_version) REFERENCES skill_version DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE skill_file (
    version_id BIGINT NOT NULL REFERENCES skill_version ON DELETE CASCADE,
    path       TEXT   NOT NULL,
    content    TEXT   NOT NULL,
    PRIMARY KEY (version_id, path)
);

CREATE TABLE skill_category   (skill_id BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE, category_id   BIGINT NOT NULL REFERENCES category   ON DELETE RESTRICT, PRIMARY KEY (skill_id, category_id));
CREATE TABLE skill_technology (skill_id BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE, technology_id BIGINT NOT NULL REFERENCES technology ON DELETE RESTRICT, PRIMARY KEY (skill_id, technology_id));
CREATE TABLE skill_domain     (skill_id BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE, domain_id     BIGINT NOT NULL REFERENCES domain     ON DELETE RESTRICT, PRIMARY KEY (skill_id, domain_id));
CREATE TABLE skill_tag        (skill_id BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE, tag_id        BIGINT NOT NULL REFERENCES tag        ON DELETE CASCADE,  PRIMARY KEY (skill_id, tag_id));
CREATE INDEX skill_category_idx ON skill_category (category_id);
CREATE INDEX skill_technology_idx ON skill_technology (technology_id);
CREATE INDEX skill_domain_idx ON skill_domain (domain_id);
CREATE INDEX skill_tag_idx ON skill_tag (tag_id);
CREATE TABLE skill_relation (
    skill_id   BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE,
    other_slug TEXT   NOT NULL,
    kind       TEXT   NOT NULL CHECK (kind IN ('RELATED', 'REQUIRES', 'CONFLICTS')),
    PRIMARY KEY (skill_id, kind, other_slug)
);

CREATE TABLE collection (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug         TEXT    NOT NULL UNIQUE,
    title        TEXT    NOT NULL,
    summary      TEXT    NOT NULL,
    editors_pick BOOLEAN NOT NULL DEFAULT false,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE collection_skill (
    collection_id BIGINT NOT NULL REFERENCES collection ON DELETE CASCADE,
    skill_id      BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE,
    position      INT    NOT NULL,
    PRIMARY KEY (collection_id, skill_id)
);

-- Contributions: unpublished content stays here and never touches the public tables ----------------------------------
CREATE TABLE submission (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id  BIGINT      NOT NULL REFERENCES app_user ON DELETE CASCADE,
    slug       TEXT        NOT NULL,
    version    TEXT        NOT NULL,
    title      TEXT        NOT NULL,
    draft      JSONB       NOT NULL,
    status     TEXT        NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
    revision   INT         NOT NULL DEFAULT 1,     -- a reviewer decides on the revision they read
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX submission_one_open_idx ON submission (slug) WHERE status IN ('PENDING', 'CHANGES_REQUESTED');
CREATE INDEX submission_author_idx ON submission (author_id, updated_at DESC);
CREATE INDEX submission_queue_idx ON submission (status, updated_at);
CREATE TABLE approval (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    submission_id BIGINT      NOT NULL REFERENCES submission ON DELETE CASCADE,
    reviewer_id   BIGINT      REFERENCES app_user ON DELETE SET NULL,
    revision      INT         NOT NULL,
    decision      TEXT        NOT NULL CHECK (decision IN ('APPROVED', 'CHANGES_REQUESTED', 'REJECTED')),
    note          TEXT        NOT NULL,
    decided_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX approval_submission_idx ON approval (submission_id);

-- Feedback ------------------------------------------------------------------------------------------------------------
CREATE TABLE review (
    skill_id   BIGINT      NOT NULL REFERENCES skill ON DELETE CASCADE,
    user_id    BIGINT      NOT NULL REFERENCES app_user ON DELETE CASCADE,
    rating     INT         NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body       TEXT        NOT NULL DEFAULT '',
    version    TEXT        NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (skill_id, user_id)
);
CREATE INDEX review_user_idx ON review (user_id);
CREATE TABLE report (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    skill_id    BIGINT      NOT NULL REFERENCES skill ON DELETE CASCADE,
    reporter_id BIGINT      REFERENCES app_user ON DELETE SET NULL,
    reason      TEXT        NOT NULL CHECK (reason IN ('OUTDATED', 'INCORRECT', 'INSECURE', 'LICENSE', 'SPAM', 'OTHER')),
    details     TEXT        NOT NULL,
    status      TEXT        NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
    resolution  TEXT        NOT NULL DEFAULT '',
    resolved_by BIGINT      REFERENCES app_user ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ
);
CREATE INDEX report_status_idx ON report (status, created_at);
-- One row per visitor, skill, version and day, so that repeated clicks do not inflate the count.
-- The visitor is a keyed hash that changes daily. No address is stored.
CREATE TABLE download (
    skill_id BIGINT NOT NULL REFERENCES skill ON DELETE CASCADE,
    version  TEXT   NOT NULL,
    day      DATE   NOT NULL,
    visitor  TEXT   NOT NULL,
    PRIMARY KEY (skill_id, version, day, visitor)
);
CREATE INDEX download_day_idx ON download (day, skill_id);

CREATE TABLE audit_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor       TEXT        NOT NULL,             -- the username at that time
    action      TEXT        NOT NULL,
    target      TEXT        NOT NULL,
    details     TEXT        NOT NULL DEFAULT ''
);
CREATE FUNCTION audit_log_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_log is append-only'; END $$;
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_append_only();
