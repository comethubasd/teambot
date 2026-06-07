const { db } = require('./db');

function createTeam(guildId, name, captainId) {
  const now = Date.now();
  const tx = db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO teams (guild_id, name, captain_id, division, created_at)
      VALUES (?, ?, ?, 'D3', ?)
    `).run(guildId, name, captainId, now);
    db.prepare(`
      INSERT INTO team_members (team_id, user_id, status, joined_at, main_at)
      VALUES (?, ?, 'main', ?, NULL)
    `).run(info.lastInsertRowid, captainId, now);
    return getTeamById(info.lastInsertRowid);
  });
  return tx();
}

function getTeamById(teamId) {
  return db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
}

function getTeamByName(guildId, name) {
  return db.prepare('SELECT * FROM teams WHERE guild_id = ? AND name = ? COLLATE NOCASE').get(guildId, name);
}

function getTeamByCaptain(guildId, captainId) {
  return db.prepare('SELECT * FROM teams WHERE guild_id = ? AND captain_id = ?').get(guildId, captainId);
}

function getTeamByViceCaptain(guildId, viceCaptainId) {
  return db.prepare('SELECT * FROM teams WHERE guild_id = ? AND vice_captain_id = ?').get(guildId, viceCaptainId);
}

function getUserTeam(guildId, userId) {
  return db.prepare(`
    SELECT t.*, tm.status, tm.joined_at, tm.main_at
    FROM teams t
    JOIN team_members tm ON tm.team_id = t.id
    WHERE t.guild_id = ? AND tm.user_id = ?
  `).get(guildId, userId);
}

function listTeams(guildId, division = null) {
  if (division) return db.prepare('SELECT * FROM teams WHERE guild_id = ? AND division = ? ORDER BY name COLLATE NOCASE').all(guildId, division);
  return db.prepare('SELECT * FROM teams WHERE guild_id = ? ORDER BY division, name COLLATE NOCASE').all(guildId);
}

function updateTeamDivision(teamId, division) {
  db.prepare('UPDATE teams SET division = ? WHERE id = ?').run(division, teamId);
}

function updateTeamName(teamId, name) {
  db.prepare('UPDATE teams SET name = ? WHERE id = ?').run(name, teamId);
}

function updateTeamCaptain(teamId, userId) {
  db.prepare('UPDATE teams SET captain_id = ? WHERE id = ?').run(userId, teamId);
}

function updateTeamViceCaptain(teamId, userId) {
  db.prepare('UPDATE teams SET vice_captain_id = ? WHERE id = ?').run(userId, teamId);
}

function clearTeamViceCaptain(teamId) {
  db.prepare('UPDATE teams SET vice_captain_id = NULL WHERE id = ?').run(teamId);
}

function clearViceCaptainByUser(userId) {
  db.prepare('UPDATE teams SET vice_captain_id = NULL WHERE vice_captain_id = ?').run(userId);
}

function updateTeamRole(teamId, roleId) {
  db.prepare('UPDATE teams SET role_id = ? WHERE id = ?').run(roleId, teamId);
}

function deleteTeam(teamId) {
  db.prepare('DELETE FROM teams WHERE id = ?').run(teamId);
}

function largestTeamSize(guildId) {
  const row = db.prepare(`
    SELECT COALESCE(MAX(member_count), 0) AS max_count FROM (
      SELECT COUNT(tm.id) AS member_count
      FROM teams t
      LEFT JOIN team_members tm ON tm.team_id = t.id
      WHERE t.guild_id = ?
      GROUP BY t.id
    )
  `).get(guildId);
  return row.max_count || 0;
}

module.exports = {
  createTeam,
  getTeamById,
  getTeamByName,
  getTeamByCaptain,
  getTeamByViceCaptain,
  getUserTeam,
  listTeams,
  updateTeamDivision,
  updateTeamName,
  updateTeamCaptain,
  updateTeamViceCaptain,
  clearTeamViceCaptain,
  clearViceCaptainByUser,
  updateTeamRole,
  deleteTeam,
  largestTeamSize,
};
