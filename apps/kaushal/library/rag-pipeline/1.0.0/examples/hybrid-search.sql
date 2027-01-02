-- CREATE EXTENSION vector;
CREATE TABLE doc_chunk (
    id           text PRIMARY KEY,                -- 'handbook-v7#leave/3'
    tenant_id    uuid     NOT NULL,
    allowed      text[]   NOT NULL,               -- groups that may read the source
    heading_path text     NOT NULL,
    content      text     NOT NULL,
    content_hash text     NOT NULL,               -- skip embedding when unchanged
    embed_model  text     NOT NULL,
    embedding    vector(1024) NOT NULL,
    search       tsvector GENERATED ALWAYS AS (to_tsvector('english', heading_path || ' ' || content)) STORED
);
CREATE INDEX ON doc_chunk USING gin (search);
CREATE INDEX ON doc_chunk USING hnsw (embedding vector_cosine_ops);

-- :tenant, :groups, :question and :query_vector are bind parameters.
WITH by_keyword AS (
    SELECT id, row_number() OVER (ORDER BY ts_rank_cd(search, q) DESC) AS rank
    FROM doc_chunk, websearch_to_tsquery('english', :question) q
    WHERE tenant_id = :tenant AND allowed && :groups AND search @@ q
    ORDER BY rank LIMIT 50
), by_meaning AS (
    SELECT id, row_number() OVER (ORDER BY distance) AS rank
    FROM (SELECT id, embedding <=> :query_vector AS distance
          FROM doc_chunk
          WHERE tenant_id = :tenant AND allowed && :groups
          ORDER BY embedding <=> :query_vector LIMIT 50) nearest
)
SELECT c.id, c.heading_path, c.content,
       coalesce(1.0 / (60 + k.rank), 0) + coalesce(1.0 / (60 + m.rank), 0) AS score   -- reciprocal rank fusion
FROM by_keyword k FULL JOIN by_meaning m USING (id) JOIN doc_chunk c USING (id)
ORDER BY score DESC LIMIT 50;   -- then rerank and keep 5 to 10
