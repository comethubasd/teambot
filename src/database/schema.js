const { db } = require('./db');

function addColumnIfMissing(tableName, columnName, columnSql) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some(column => column.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnSql}`);
  }
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      captain_id TEXT NOT NULL,
      vice_captain_id TEXT,
      division TEXT NOT NULL DEFAULT 'D3' CHECK (division IN ('D1', 'D2', 'D3')),
      role_id TEXT,
      created_at INTEGER NOT NULL,
      UNIQUE(guild_id, name COLLATE NOCASE)
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending_main', 'main')),
      joined_at INTEGER NOT NULL,
      main_at INTEGER,
      UNIQUE(user_id),
      FOREIGN KEY(team_id) REFERENCES teams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS team_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL,
      invited_user_id TEXT NOT NULL,
      invited_by_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      accepted INTEGER NOT NULL DEFAULT 0,
      declined INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(team_id) REFERENCES teams(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS guild_settings (
      guild_id TEXT PRIMARY KEY,
      member_role_id TEXT,
      log_channel_id TEXT,
      max_team_members INTEGER NOT NULL DEFAULT 18,
      d1_role_id TEXT,
      d2_role_id TEXT,
      d3_role_id TEXT,
      unranked_role_id TEXT,
      captain_role_id TEXT,
      vice_captain_role_id TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_teams_guild ON teams(guild_id);
    CREATE INDEX IF NOT EXISTS idx_invites_user ON team_invites(invited_user_id);
    CREATE INDEX IF NOT EXISTS idx_members_team ON team_members(team_id);
  `);

  // Migrations for older bot databases.
  addColumnIfMissing('teams', 'vice_captain_id', 'vice_captain_id TEXT');
  addColumnIfMissing('guild_settings', 'd1_role_id', 'd1_role_id TEXT');
  addColumnIfMissing('guild_settings', 'd2_role_id', 'd2_role_id TEXT');
  addColumnIfMissing('guild_settings', 'd3_role_id', 'd3_role_id TEXT');
  addColumnIfMissing('guild_settings', 'unranked_role_id', 'unranked_role_id TEXT');
  addColumnIfMissing('guild_settings', 'captain_role_id', 'captain_role_id TEXT');
  addColumnIfMissing('guild_settings', 'vice_captain_role_id', 'vice_captain_role_id TEXT');
}

module.exports = { initSchema };
