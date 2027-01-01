-- Physical model, SQLite (expo-sqlite). Schema version 1.
-- On every connection: PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;
-- "key" = name normalised by the app: lower case, no accents, single spaces,
-- so "Été", "été" and "ete" are the same category.
-- French terms used in docs/: see docs/04-modele-donnees.md.

CREATE TABLE artist (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  key   TEXT NOT NULL UNIQUE CHECK (length(key) > 0)
) STRICT;

CREATE TABLE genre (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  key   TEXT NOT NULL UNIQUE CHECK (length(key) > 0)
) STRICT;

CREATE TABLE album (
  id         INTEGER PRIMARY KEY,
  title      TEXT NOT NULL,
  key        TEXT NOT NULL CHECK (length(key) > 0),
  artist_id  INTEGER REFERENCES artist(id) ON DELETE SET NULL
) STRICT;

-- Two artists can have an album with the same title.
CREATE UNIQUE INDEX ux_album ON album (key, ifnull(artist_id, 0));
CREATE INDEX ix_album_artist ON album (artist_id);

CREATE TABLE track (
  id            INTEGER PRIMARY KEY,
  title         TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  artist_id     INTEGER REFERENCES artist(id) ON DELETE SET NULL,
  album_id      INTEGER REFERENCES album(id)  ON DELETE SET NULL,
  genre_id      INTEGER REFERENCES genre(id)  ON DELETE SET NULL,
  track_number  INTEGER CHECK (track_number > 0),
  duration_ms   INTEGER NOT NULL CHECK (duration_ms >= 0),
  format        TEXT    NOT NULL CHECK (format IN ('mp3', 'm4a', 'flac', 'wav')),
  size_bytes    INTEGER NOT NULL CHECK (size_bytes > 0),
  file_path     TEXT    NOT NULL UNIQUE,  -- relative to the app's document folder
  artwork_path  TEXT,                     -- relative, optional
  content_hash  TEXT    NOT NULL UNIQUE,  -- MD5 of the content, detects duplicates
  source        TEXT    NOT NULL CHECK (source IN ('import', 'archive')),
  source_id     TEXT,                     -- catalogue: album identifier + '/' + file name
  license_url   TEXT,
  search_text   TEXT    NOT NULL,         -- normalised title, artist, album (separator char(31))
  added_at      INTEGER NOT NULL,         -- milliseconds since 1970
  missing       INTEGER NOT NULL DEFAULT 0 CHECK (missing IN (0, 1)),  -- file not found
  CHECK ((source = 'archive') = (source_id IS NOT NULL)),
  UNIQUE (source, source_id)
) STRICT;

CREATE INDEX ix_track_search ON track (search_text);
CREATE INDEX ix_track_artist ON track (artist_id);
CREATE INDEX ix_track_album  ON track (album_id, track_number);
CREATE INDEX ix_track_genre  ON track (genre_id);
CREATE INDEX ix_track_added  ON track (added_at DESC);

CREATE TABLE category (
  id          INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  key         TEXT    NOT NULL UNIQUE CHECK (length(key) > 0),
  color       TEXT    NOT NULL CHECK (color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
  created_at  INTEGER NOT NULL
) STRICT;

CREATE TABLE track_category (
  category_id  INTEGER NOT NULL REFERENCES category(id) ON DELETE CASCADE,
  track_id     INTEGER NOT NULL REFERENCES track(id)    ON DELETE CASCADE,
  added_at     INTEGER NOT NULL,
  PRIMARY KEY (category_id, track_id)
) STRICT, WITHOUT ROWID;

CREATE INDEX ix_track_category_track ON track_category (track_id);

CREATE TABLE setting (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
) STRICT, WITHOUT ROWID;

INSERT INTO setting (key, value) VALUES ('max_file_bytes', '100000000');

PRAGMA user_version = 1;
