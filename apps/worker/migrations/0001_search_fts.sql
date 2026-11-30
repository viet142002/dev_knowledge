CREATE VIRTUAL TABLE knowledge_fts USING fts5(knowledge_id UNINDEXED, title, summary, body);
