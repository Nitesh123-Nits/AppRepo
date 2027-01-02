CREATE TABLE app_user (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         TEXT        NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL,
    role          TEXT        NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('MEMBER', 'EDITOR')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every stored row gets the next number. A device asks for "everything after N", so clocks do not matter.
CREATE SEQUENCE sync_seq;

CREATE TABLE attempt (
    user_id  BIGINT           NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    id       UUID             NOT NULL,
    item     TEXT             NOT NULL,
    kind     TEXT             NOT NULL,
    skill    TEXT             NOT NULL,
    sub      TEXT             NOT NULL,
    level    INT              NOT NULL CHECK (level BETWEEN 1 AND 4),
    score    DOUBLE PRECISION NOT NULL CHECK (score BETWEEN 0 AND 1),
    conf     INT              CHECK (conf BETWEEN 1 AND 3),
    ms       BIGINT           NOT NULL CHECK (ms >= 0),
    mode     TEXT,
    at       TIMESTAMPTZ      NOT NULL,
    seq      BIGINT           NOT NULL DEFAULT nextval('sync_seq'),
    PRIMARY KEY (user_id, id)
);
CREATE INDEX attempt_sync ON attempt (user_id, seq);

-- Written work. Deleting keeps an empty row, so that the other devices learn about it.
CREATE TABLE entry (
    user_id  BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    id       UUID        NOT NULL,
    type     TEXT        NOT NULL,
    item     TEXT,
    title    TEXT        NOT NULL,
    text     TEXT        NOT NULL,
    data     JSONB,
    at       TIMESTAMPTZ NOT NULL,
    updated  TIMESTAMPTZ NOT NULL,
    deleted  BOOLEAN     NOT NULL DEFAULT false,
    seq      BIGINT      NOT NULL DEFAULT nextval('sync_seq'),
    PRIMARY KEY (user_id, id)
);
CREATE INDEX entry_sync ON entry (user_id, seq);

-- Lessons read, assessments passed, daily plans and saved exercises.
CREATE TABLE learning (
    user_id    BIGINT      PRIMARY KEY REFERENCES app_user (id) ON DELETE CASCADE,
    data       JSONB       NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Extra exercises, delivered without a new release of the app.
CREATE TABLE content_pack (
    id         TEXT        PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,60}$'),
    title      TEXT        NOT NULL,
    content    JSONB       NOT NULL,
    published  BOOLEAN     NOT NULL DEFAULT false,
    version    INT         NOT NULL DEFAULT 1,
    updated_by BIGINT      REFERENCES app_user (id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Requests to the AI coach per person and hour. In the database, so the limit holds with several servers.
CREATE TABLE coach_usage (
    user_id BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    hour    TIMESTAMPTZ NOT NULL,
    used    INT         NOT NULL,
    PRIMARY KEY (user_id, hour)
);
