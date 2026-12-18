-- Only small, first-page JPEG previews. Articles continue to store URLs.
CREATE TABLE IF NOT EXISTS news_previews (
  digest TEXT PRIMARY KEY CHECK(length(digest) = 64),
  jpeg BLOB NOT NULL CHECK(length(jpeg) BETWEEN 64 AND 65536),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
) WITHOUT ROWID;
