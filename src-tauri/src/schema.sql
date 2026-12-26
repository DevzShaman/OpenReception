BEGIN;
CREATE TABLE config(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL CHECK(json_valid(data)), recovery TEXT NOT NULL);
CREATE TABLE users(login TEXT PRIMARY KEY COLLATE NOCASE, name TEXT NOT NULL, hash TEXT NOT NULL, admin INTEGER DEFAULT 0, active INTEGER DEFAULT 1, rights TEXT DEFAULT '{}', failures INTEGER DEFAULT 0, locked INTEGER DEFAULT 0, shift TEXT DEFAULT '');
CREATE TABLE records(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), owner TEXT REFERENCES users(login), created TEXT DEFAULT (datetime('now','localtime')), updated TEXT DEFAULT (datetime('now','localtime')), deleted INTEGER DEFAULT 0);
CREATE INDEX registers ON records(kind,deleted,created);
CREATE INDEX contacts ON records(json_extract(data,'$.Phone'));
CREATE TABLE audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT,event TEXT,record INTEGER,created TEXT DEFAULT (datetime('now','localtime')));
PRAGMA user_version=1;
COMMIT;
