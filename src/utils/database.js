/**
 * SQLite database for per-guild configuration
 * Stores the music text channel and voice channel that each guild has bound.
 */
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'zusic.db');

let db;

function initDatabase() {
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS guild_config (
      guild_id        TEXT PRIMARY KEY,
      text_channel_id TEXT,
      voice_channel_id TEXT,
      dj_role_id      TEXT,
      volume          INTEGER DEFAULT 80,
      created_at      TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at      TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id   TEXT NOT NULL,
      user_id    TEXT NOT NULL,
      name       TEXT NOT NULL,
      tracks     TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  return db;
}

function getDb() {
  if (!db) initDatabase();
  return db;
}

// --- Guild Config Operations ---
function getGuildConfig(guildId) {
  return getDb().prepare('SELECT * FROM guild_config WHERE guild_id = ?').get(guildId);
}

function upsertGuildConfig(guildId, fields) {
  const existing = getGuildConfig(guildId);
  const merged = {
    guild_id: guildId,
    text_channel_id: fields.text_channel_id ?? existing?.text_channel_id ?? null,
    voice_channel_id: fields.voice_channel_id ?? existing?.voice_channel_id ?? null,
    dj_role_id: fields.dj_role_id ?? existing?.dj_role_id ?? null,
    volume: fields.volume ?? existing?.volume ?? 80,
    updated_at: new Date().toISOString(),
  };
  getDb().prepare(`
    INSERT INTO guild_config (guild_id, text_channel_id, voice_channel_id, dj_role_id, volume, updated_at)
    VALUES (@guild_id, @text_channel_id, @voice_channel_id, @dj_role_id, @volume, @updated_at)
    ON CONFLICT(guild_id) DO UPDATE SET
      text_channel_id = excluded.text_channel_id,
      voice_channel_id = excluded.voice_channel_id,
      dj_role_id = excluded.dj_role_id,
      volume = excluded.volume,
      updated_at = excluded.updated_at
  `).run(merged);
  return getGuildConfig(guildId);
}

function deleteGuildConfig(guildId) {
  getDb().prepare('DELETE FROM guild_config WHERE guild_id = ?').run(guildId);
}

module.exports = {
  initDatabase,
  getDb,
  getGuildConfig,
  upsertGuildConfig,
  deleteGuildConfig,
};
