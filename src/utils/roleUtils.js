const { PermissionsBitField, Routes } = require('discord.js');
const { getSettings } = require('../database/settings');

function botCanManageRoles(guild) {
  const me = guild.members.me;
  return me && me.permissions.has(PermissionsBitField.Flags.ManageRoles);
}

function canBotManageRole(guild, role) {
  const me = guild.members.me;
  if (!me || !role) return false;
  return me.roles.highest.position > role.position;
}

async function placeRoleAboveMemberRole(guild, role) {
  const settings = getSettings(guild.id);
  if (!settings.member_role_id) throw new Error('No member role is set. Run /member-role first.');
  const memberRole = await guild.roles.fetch(settings.member_role_id).catch(() => null);
  if (!memberRole) throw new Error('The saved member role no longer exists. Run /member-role again.');
  if (!botCanManageRoles(guild)) throw new Error('I need Manage Roles permission.');
  if (!canBotManageRole(guild, role)) throw new Error('My highest role must be above the team role.');
  const targetPosition = Math.min(memberRole.position + 1, guild.members.me.roles.highest.position - 1);
  await role.setPosition(targetPosition, 'Place team role above base member role');
}

function parseHexColor(hex) {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) throw new Error('Use a valid hex color like #ff8800.');
  return parseInt(clean, 16);
}

function parseHexString(hex) {
  const clean = hex.trim();
  if (!/^#?[0-9A-Fa-f]{6}$/.test(clean)) throw new Error('Use a valid hex color like #ff8800.');
  return clean.startsWith('#') ? clean : `#${clean}`;
}

async function editRoleGradient(client, guildId, roleId, primaryHex, secondaryHex, holographic = false) {
  // Discord enhanced role colors may not be available in every discord.js release.
  // This raw REST request is isolated and fails safely if Discord rejects it.
  const primary = parseHexString(primaryHex);
  const secondary = parseHexString(secondaryHex);
  const body = holographic
    ? { colors: { primary_color: primary, secondary_color: secondary, tertiary_color: '#FFFFFF' } }
    : { colors: { primary_color: primary, secondary_color: secondary } };
  return client.rest.patch(Routes.guildRole(guildId, roleId), { body, reason: 'Team role gradient edit' });
}

module.exports = { botCanManageRoles, canBotManageRole, placeRoleAboveMemberRole, parseHexColor, parseHexString, editRoleGradient };
