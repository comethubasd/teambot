const { db } = require('./db');

function addMember(teamId, userId, status = 'pending_main') {
  const now = Date.now();
  const mainAt = status === 'pending_main' ? now + 3 * 24 * 60 * 60 * 1000 : null;
  db.prepare(`
    INSERT INTO team_members (team_id, user_id, status, joined_at, main_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(teamId, userId, status, now, mainAt);
  return getMember(userId);
}

function getMember(userId) {
  return db.prepare('SELECT * FROM team_members WHERE user_id = ?').get(userId);
}

function getTeamMember(teamId, userId) {
  return db.prepare('SELECT * FROM team_members WHERE team_id = ? AND user_id = ?').get(teamId, userId);
}

function listMembers(teamId) {
  return db.prepare('SELECT * FROM team_members WHERE team_id = ? ORDER BY status, joined_at').all(teamId);
}

function countMembers(teamId) {
  return db.prepare('SELECT COUNT(*) AS count FROM team_members WHERE team_id = ?').get(teamId).count;
}

function removeMember(userId) {
  db.prepare('UPDATE teams SET vice_captain_id = NULL WHERE vice_captain_id = ?').run(userId);
  db.prepare('DELETE FROM team_members WHERE user_id = ?').run(userId);
}

function promoteMember(userId) {
  db.prepare("UPDATE team_members SET status = 'main', main_at = NULL WHERE user_id = ?").run(userId);
}

function getPendingPromotions() {
  return db.prepare(`
    SELECT tm.*, t.guild_id, t.name AS team_name, t.captain_id
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE tm.status = 'pending_main' AND tm.main_at IS NOT NULL AND tm.main_at <= ?
  `).all(Date.now());
}

module.exports = { addMember, getMember, getTeamMember, listMembers, countMembers, removeMember, promoteMember, getPendingPromotions };
