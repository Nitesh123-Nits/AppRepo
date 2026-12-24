-- Content, seeded at startup from the generated files in apps/engineer-bookshelf/public/content.
CREATE TABLE book (
    id       text PRIMARY KEY,
    position int  NOT NULL UNIQUE DEFERRABLE INITIALLY DEFERRED,
    title    text NOT NULL,
    subtitle text NOT NULL,
    authors  text NOT NULL,
    edition  text NOT NULL,
    about    text NOT NULL,
    color    text NOT NULL,
    source   text NOT NULL
);

CREATE TABLE chapter (
    book_id   text    NOT NULL REFERENCES book (id) ON DELETE CASCADE,
    id        text    NOT NULL,
    position  int     NOT NULL,
    no        text    NOT NULL,
    title     text    NOT NULL,
    part      text    NOT NULL,
    minutes   int     NOT NULL,
    has_notes boolean NOT NULL,
    content   jsonb   NOT NULL,          -- the full notes, returned as they are
    concepts  text    NOT NULL,          -- concept names, for search ranking
    body      text    NOT NULL,          -- all prose, for search and snippets
    search    tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', title), 'A') ||
        setweight(to_tsvector('english', concepts), 'B') ||
        setweight(to_tsvector('english', body), 'C')) STORED,
    PRIMARY KEY (book_id, id)
);
CREATE INDEX idx_chapter_search ON chapter USING gin (search);

CREATE TABLE content_version (
    only_row  boolean PRIMARY KEY DEFAULT true CHECK (only_row),
    version   text        NOT NULL,
    loaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_user (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         text        NOT NULL UNIQUE,
    password_hash text        NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- One row per user and chapter. updated_at is the client's clock in ms and decides merges (last writer wins).
-- No foreign key to chapter on purpose: reloading content must never delete somebody's progress.
CREATE TABLE chapter_progress (
    user_id    bigint  NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    book_id    text    NOT NULL,
    chapter_id text    NOT NULL,
    completed  boolean NOT NULL,
    bookmarked boolean NOT NULL,
    updated_at bigint  NOT NULL,
    PRIMARY KEY (user_id, book_id, chapter_id)
);
