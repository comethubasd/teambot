const { db } = require('./db');

function ensureSettings(guildId) {
  db.prepare(`
    INSERT INTO guild_settings (guild_id, max_team_members)
    VALUES (?, 18)
    ON CONFLICT(guild_id) DO NOTHING
  `).run(guildId);
  return getSettings(guildId);
}

function getSettings(guildId) {
  return db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId) || ensureSettings(guildId);
}

function setMemberRole(guildId, roleId) {
  ensureSettings(guildId);
  db.prepare('UPDATE guild_settings SET member_role_id = ? WHERE guild_id = ?').run(roleId, guildId);
}

function setLogChannel(guildId, channelId) {
  ensureSettings(guildId);
  db.prepare('UPDATE guild_settings SET log_channel_id = ? WHERE guild_id = ?').run(channelId, guildId);
}

function setMaxMembers(guildId, count) {
  ensureSettings(guildId);
  db.prepare('UPDATE guild_settings SET max_team_members = ? WHERE guild_id = ?').run(count, guildId);
}

function setDivisionRole(guildId, division, roleId) {
  ensureSettings(guildId);
  const column = `${division.toLowerCase()}_role_id`;
  db.prepare(`UPDATE guild_settings SET ${column} = ? WHERE guild_id = ?`).run(roleId, guildId);
}

function setUnrankedRole(guildId, roleId) {
  ensureSettings(guildId);
  db.prepare('UPDATE guild_settings SET unranked_role_id = ? WHERE guild_id = ?').run(roleId, guildId);
}

function setCaptainRole(guildId, roleId) {
  ensureSettings(guildId);
  db.prepare('UPDATE guild_settings SET captain_role_id = ? WHERE guild_id = ?').run(roleId, guildId);
}

function setViceCaptainRole(guildId, roleId) {
  ensureSettings(guildId);
  db.prepare('UPDATE guild_settings SET vice_captain_role_id = ? WHERE guild_id = ?').run(roleId, guildId);
}

module.exports = {
  ensureSettings,
  getSettings,
  setMemberRole,
  setLogChannel,
  setMaxMembers,
  setDivisionRole,
  setUnrankedRole,
  setCaptainRole,
  setViceCaptainRole,
};
