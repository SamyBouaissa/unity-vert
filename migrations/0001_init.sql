-- Textes modifiables (clé -> valeur). Une clé absente = texte par défaut de src/content.js
CREATE TABLE content (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Ancienne valeur de chaque clé modifiée, regroupée par sauvegarde, pour le bouton Annuler
CREATE TABLE content_history (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  save_id   INTEGER NOT NULL,
  key       TEXT NOT NULL,
  old_value TEXT
);
CREATE INDEX idx_history_save ON content_history (save_id);

-- Photos. src = image statique d'origine (public/img/...) ; sinon l'image est stockée ici (data + thumb)
CREATE TABLE photos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  gallery    TEXT NOT NULL DEFAULT 'realisations',
  position   INTEGER NOT NULL,
  caption    TEXT NOT NULL DEFAULT '',
  src        TEXT,
  mime       TEXT,
  data       BLOB,
  thumb      BLOB,
  width      INTEGER,
  height     INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX idx_photos_gallery ON photos (gallery, position);

-- Anti force brute sur la connexion admin
CREATE TABLE login_attempts (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX idx_login_ip ON login_attempts (ip, ts);
