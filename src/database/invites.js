const { db } = require('./db');

function createInvite(teamId, invitedUserId, invitedById) {
  const now = Date.now();
  const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
  const existing = getActiveInvite(teamId, invitedUserId);
  if (existing) return existing;
  const info = db.prepare(`
    INSERT INTO team_invites (team_id, invited_user_id, invited_by_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(teamId, invitedUserId, invitedById, expiresAt, now);
  return getInviteById(info.lastInsertRowid);
}

function getInviteById(inviteId) {
  return db.prepare(`
    SELECT ti.*, t.guild_id, t.name AS team_name, t.division, t.captain_id
    FROM team_invites ti
    JOIN teams t ON t.id = ti.team_id
    WHERE ti.id = ?
  `).get(inviteId);
}

function getActiveInvite(teamId, userId) {
  return db.prepare(`
    SELECT * FROM team_invites
    WHERE team_id = ? AND invited_user_id = ? AND accepted = 0 AND declined = 0 AND expires_at > ?
    ORDER BY created_at DESC LIMIT 1
  `).get(teamId, userId, Date.now());
}

function getActiveInviteByTeamName(guildId, teamName, userId) {
  return db.prepare(`
    SELECT ti.*, t.guild_id, t.name AS team_name, t.division, t.captain_id
    FROM team_invites ti
    JOIN teams t ON t.id = ti.team_id
    WHERE t.guild_id = ? AND t.name = ? COLLATE NOCASE AND ti.invited_user_id = ?
      AND ti.accepted = 0 AND ti.declined = 0 AND ti.expires_at > ?
    ORDER BY ti.created_at DESC LIMIT 1
  `).get(guildId, teamName, userId, Date.now());
}

function listUserInvites(guildId, userId) {
  return db.prepare(`
    SELECT ti.*, t.guild_id, t.name AS team_name, t.division, t.captain_id
    FROM team_invites ti
    JOIN teams t ON t.id = ti.team_id
    WHERE t.guild_id = ? AND ti.invited_user_id = ?
      AND ti.accepted = 0 AND ti.declined = 0 AND ti.expires_at > ?
    ORDER BY ti.created_at DESC
  `).all(guildId, userId, Date.now());
}

function markInviteAccepted(inviteId) {
  db.prepare('UPDATE team_invites SET accepted = 1 WHERE id = ?').run(inviteId);
}

function markInviteDeclined(inviteId) {
  db.prepare('UPDATE team_invites SET declined = 1 WHERE id = ?').run(inviteId);
}

function cancelInvite(teamId, invitedUserId) {
  db.prepare('UPDATE team_invites SET declined = 1 WHERE team_id = ? AND invited_user_id = ? AND accepted = 0').run(teamId, invitedUserId);
}

module.exports = { createInvite, getInviteById, getActiveInvite, getActiveInviteByTeamName, listUserInvites, markInviteAccepted, markInviteDeclined, cancelInvite };
