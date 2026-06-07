const { PermissionsBitField } = require('discord.js');
const { getTeamByCaptain } = require('../database/teams');

function isAdmin(member) {
  return member.permissions.has(PermissionsBitField.Flags.Administrator);
}

function requireAdmin(interaction) {
  return isAdmin(interaction.member);
}

function getCaptainTeam(guildId, userId) {
  return getTeamByCaptain(guildId, userId);
}

function requireCaptainOrAdmin(interaction) {
  if (isAdmin(interaction.member)) return { ok: true, admin: true, team: null };
  const team = getCaptainTeam(interaction.guildId, interaction.user.id);
  if (!team) return { ok: false, admin: false, team: null };
  return { ok: true, admin: false, team };
}

module.exports = { isAdmin, requireAdmin, getCaptainTeam, requireCaptainOrAdmin };
