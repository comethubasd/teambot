const { getSettings } = require('../database/settings');
const { countMembers, addMember } = require('../database/members');
const { getUserTeam } = require('../database/teams');
const { markInviteAccepted, markInviteDeclined, getInviteById } = require('../database/invites');
const { logAction } = require('./logger');
const { syncMemberRolesByGuildId, addTeamRoleToUser } = require('./memberRoleSync');

async function acceptInviteById(interaction, inviteId) {
  const invite = getInviteById(inviteId);
  if (!invite || invite.accepted || invite.declined || invite.expires_at <= Date.now()) {
    return { ok: false, message: 'That invite is no longer valid.' };
  }
  if (invite.invited_user_id !== interaction.user.id) {
    return { ok: false, message: 'This invite is not for you.' };
  }
  if (getUserTeam(invite.guild_id, interaction.user.id)) {
    return { ok: false, message: 'You are already on a team.' };
  }
  const settings = getSettings(invite.guild_id);
  const count = countMembers(invite.team_id);
  if (count >= settings.max_team_members) {
    return { ok: false, message: 'That team is full.' };
  }

  const member = addMember(invite.team_id, interaction.user.id, 'pending_main');
  markInviteAccepted(invite.id);

  const guild = await interaction.client.guilds.fetch(invite.guild_id).catch(() => null);
  if (guild) {
    await addTeamRoleToUser(guild, interaction.user.id, invite.team_id).catch(() => null);
    await syncMemberRolesByGuildId(interaction.client, invite.guild_id, interaction.user.id).catch(() => null);
  }

  await logAction(interaction.client, invite.guild_id, 'Invite Accepted', `<@${interaction.user.id}> joined **${invite.team_name}** as recently joined.`);
  return { ok: true, invite, member };
}

async function declineInviteById(interaction, inviteId) {
  const invite = getInviteById(inviteId);
  if (!invite || invite.accepted || invite.declined) {
    return { ok: false, message: 'That invite is no longer valid.' };
  }
  if (invite.invited_user_id !== interaction.user.id) {
    return { ok: false, message: 'This invite is not for you.' };
  }
  markInviteDeclined(invite.id);
  await logAction(interaction.client, invite.guild_id, 'Invite Declined', `<@${interaction.user.id}> declined invite to **${invite.team_name}**.`);
  return { ok: true, invite };
}

function getTeamOrNull(guildId, teamName) {
  const { getTeamByName } = require('../database/teams');
  return getTeamByName(guildId, teamName);
}

module.exports = { acceptInviteById, declineInviteById, getTeamOrNull };
